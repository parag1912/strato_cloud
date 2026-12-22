package main

import (
	"encoding/json"
	"flag"
	"log"
	"net/http"
	"os"
	"sort"
	"strconv"
	"strings"
	"time"
)

const (
	stalePasswordDays = 365
	staleAccessDays   = 90

	dateLayout = "2006-01-02"
)

type User struct {
	ID                  int
	Name                string
	CreateDate          time.Time
	PasswordChangedDate time.Time
	LastAccessDate      time.Time
	MFAEnabled          bool
}

type UserView struct {
	ID                      int    `json:"id"`
	Name                    string `json:"name"`
	CreateDate              string `json:"createDate"`
	PasswordChangedDate     string `json:"passwordChangedDate"`
	DaysSincePasswordChange int    `json:"daysSincePasswordChange"`
	LastAccessDate          string `json:"lastAccessDate"`
	DaysSinceLastAccess     int    `json:"daysSinceLastAccess"`
	MFAEnabled              bool   `json:"mfaEnabled"`
	PasswordStale           bool   `json:"passwordStale"`
	AccessStale             bool   `json:"accessStale"`
}

type UsersResponse struct {
	GeneratedAt       string     `json:"generatedAt"`
	Count             int        `json:"count"`
	StalePasswordDays int        `json:"stalePasswordDays"`
	StaleAccessDays   int        `json:"staleAccessDays"`
	Users             []UserView `json:"users"`
}

func seedUsers() []User {
	return []User{
		{1, "Foo Bar1", date("2020-10-01"), date("2021-10-01"), date("2025-01-04"), true},
		{2, "Foo1 Bar1", date("2019-09-20"), date("2019-09-23"), date("2025-02-08"), false},
		{3, "Foo2 Bar2", date("2022-02-03"), date("2022-02-03"), date("2025-02-12"), false},
		{4, "Foo3 Bar3", date("2023-03-07"), date("2023-03-09"), date("2022-01-03"), true},
		{5, "Foo Bar4", date("2018-04-08"), date("2020-04-12"), date("2022-10-04"), false},
		{6, "Human1", date("2018-04-08"), date("2024-06-02"), date("2025-01-03"), true},
		{7, "Human2", date("2018-04-08"), date("2022-08-22"), date("2025-05-03"), false},
		{8, "Human3", date("2025-04-08"), date("2024-06-02"), date("2025-05-23"), true},
	}
}

func date(s string) time.Time {
	t, err := time.Parse(dateLayout, s)
	if err != nil {
		panic("invalid seed date " + s + ": " + err.Error())
	}
	return t
}

func daysBetween(from, to time.Time) int {
	f := time.Date(from.Year(), from.Month(), from.Day(), 0, 0, 0, 0, time.UTC)
	t := time.Date(to.Year(), to.Month(), to.Day(), 0, 0, 0, 0, time.UTC)
	return int(t.Sub(f).Hours() / 24)
}

func computeUser(u User, now time.Time) UserView {
	sincePassword := daysBetween(u.PasswordChangedDate, now)
	sinceAccess := daysBetween(u.LastAccessDate, now)

	return UserView{
		ID:                      u.ID,
		Name:                    u.Name,
		CreateDate:              u.CreateDate.Format(dateLayout),
		PasswordChangedDate:     u.PasswordChangedDate.Format(dateLayout),
		DaysSincePasswordChange: sincePassword,
		LastAccessDate:          u.LastAccessDate.Format(dateLayout),
		DaysSinceLastAccess:     sinceAccess,
		MFAEnabled:              u.MFAEnabled,
		PasswordStale:           sincePassword > stalePasswordDays,
		AccessStale:             sinceAccess >= staleAccessDays,
	}
}

func usersHandler(users []User, now func() time.Time) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		if r.Method != http.MethodGet {
			w.Header().Set("Allow", http.MethodGet)
			writeError(w, http.StatusMethodNotAllowed, "only GET is supported")
			return
		}

		q := r.URL.Query()

		var mfaWanted *bool
		if raw := q.Get("mfa"); raw != "" {
			parsed, err := strconv.ParseBool(raw)
			if err != nil {
				writeError(w, http.StatusBadRequest, "mfa must be true or false")
				return
			}
			mfaWanted = &parsed
		}
		stale := q.Get("stale")
		if stale != "" && stale != "password" && stale != "access" {
			writeError(w, http.StatusBadRequest, "stale must be password or access")
			return
		}

		search := strings.ToLower(strings.TrimSpace(q.Get("q")))

		at := now()
		views := make([]UserView, 0, len(users))
		for _, u := range users {
			if mfaWanted != nil && u.MFAEnabled != *mfaWanted {
				continue
			}
			if search != "" && !strings.Contains(strings.ToLower(u.Name), search) {
				continue
			}

			view := computeUser(u, at)
			if stale == "password" && !view.PasswordStale {
				continue
			}
			if stale == "access" && !view.AccessStale {
				continue
			}

			views = append(views, view)
		}

		sort.SliceStable(views, func(i, j int) bool {
			if views[i].DaysSinceLastAccess != views[j].DaysSinceLastAccess {
				return views[i].DaysSinceLastAccess > views[j].DaysSinceLastAccess
			}
			return views[i].DaysSincePasswordChange > views[j].DaysSincePasswordChange
		})

		writeJSON(w, http.StatusOK, UsersResponse{
			GeneratedAt:       at.UTC().Format(time.RFC3339),
			Count:             len(views),
			StalePasswordDays: stalePasswordDays,
			StaleAccessDays:   staleAccessDays,
			Users:             views,
		})
	}
}

func healthHandler(w http.ResponseWriter, r *http.Request) {
	writeJSON(w, http.StatusOK, map[string]string{"status": "ok"})
}

func writeJSON(w http.ResponseWriter, status int, payload any) {
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	w.WriteHeader(status)
	if err := json.NewEncoder(w).Encode(payload); err != nil {
		log.Printf("write response: %v", err)
	}
}

func writeError(w http.ResponseWriter, status int, message string) {
	writeJSON(w, status, map[string]string{"error": message})
}

func withCORS(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Access-Control-Allow-Origin", "*")
		w.Header().Set("Access-Control-Allow-Methods", "GET, OPTIONS")
		w.Header().Set("Access-Control-Allow-Headers", "Content-Type")
		if r.Method == http.MethodOptions {
			w.WriteHeader(http.StatusNoContent)
			return
		}
		next.ServeHTTP(w, r)
	})
}

func newRouter(users []User, now func() time.Time) http.Handler {
	mux := http.NewServeMux()
	mux.HandleFunc("/api/users", usersHandler(users, now))
	mux.HandleFunc("/api/health", healthHandler)
	return withCORS(mux)
}

func main() {
	defaultPort := os.Getenv("PORT")
	if defaultPort == "" {
		defaultPort = "8080"
	}
	port := flag.String("port", defaultPort, "port to listen on")
	flag.Parse()

	srv := &http.Server{
		Addr:              ":" + *port,
		Handler:           newRouter(seedUsers(), time.Now),
		ReadHeaderTimeout: 10 * time.Second,
	}

	log.Printf("API listening on http://localhost:%s/api/users", *port)
	if err := srv.ListenAndServe(); err != nil && err != http.ErrServerClosed {
		log.Fatalf("server stopped: %v", err)
	}
}

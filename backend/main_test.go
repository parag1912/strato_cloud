package main

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"testing"
	"time"
)

var referenceDate = time.Date(2025, time.May, 18, 0, 0, 0, 0, time.UTC)

func fixedClock(t time.Time) func() time.Time {
	return func() time.Time { return t }
}

func TestDaysBetween(t *testing.T) {
	tests := []struct {
		name string
		from string
		to   string
		want int
	}{
		{"same day", "2025-05-18", "2025-05-18", 0},
		{"one day", "2025-05-17", "2025-05-18", 1},
		{"across a leap day", "2024-02-28", "2024-03-01", 2},
		{"non leap year", "2023-02-28", "2023-03-01", 1},
		{"full year", "2024-05-18", "2025-05-18", 365},
		{"future date is negative", "2025-05-20", "2025-05-18", -2},
	}

	for _, tc := range tests {
		t.Run(tc.name, func(t *testing.T) {
			got := daysBetween(date(tc.from), date(tc.to))
			if got != tc.want {
				t.Errorf("daysBetween(%s, %s) = %d, want %d", tc.from, tc.to, got, tc.want)
			}
		})
	}
}

func TestDaysBetweenIgnoresTimeOfDay(t *testing.T) {
	from := time.Date(2025, time.May, 1, 23, 59, 0, 0, time.UTC)
	to := time.Date(2025, time.May, 18, 0, 1, 0, 0, time.UTC)

	if got := daysBetween(from, to); got != 17 {
		t.Errorf("daysBetween() = %d, want 17", got)
	}
}

func TestComputeUserMatchesSampleTable(t *testing.T) {
	wantPasswordDays := map[string]int{
		"Foo Bar1":  1325,
		"Foo1 Bar1": 2064,
		"Foo2 Bar2": 1200,
		"Foo3 Bar3": 801,
		"Foo Bar4":  1862,
		"Human1":    350,
		"Human2":    1000,
		"Human3":    350,
	}
	wantAccessDays := map[string]int{
		"Foo Bar1":  134,
		"Foo1 Bar1": 99,
		"Foo2 Bar2": 95,
	}

	for _, u := range seedUsers() {
		got := computeUser(u, referenceDate)

		if want := wantPasswordDays[u.Name]; got.DaysSincePasswordChange != want {
			t.Errorf("%s: DaysSincePasswordChange = %d, want %d", u.Name, got.DaysSincePasswordChange, want)
		}
		if want, ok := wantAccessDays[u.Name]; ok && got.DaysSinceLastAccess != want {
			t.Errorf("%s: DaysSinceLastAccess = %d, want %d", u.Name, got.DaysSinceLastAccess, want)
		}
	}
}

func TestComputeUserFormatsDatesAndCopiesFacts(t *testing.T) {
	u := User{
		ID:                  42,
		Name:                "Ada Lovelace",
		CreateDate:          date("2020-01-02"),
		PasswordChangedDate: date("2024-03-04"),
		LastAccessDate:      date("2025-05-06"),
		MFAEnabled:          true,
	}

	got := computeUser(u, referenceDate)

	if got.ID != 42 || got.Name != "Ada Lovelace" || !got.MFAEnabled {
		t.Errorf("stored facts were not copied through: %+v", got)
	}
	if got.CreateDate != "2020-01-02" || got.PasswordChangedDate != "2024-03-04" || got.LastAccessDate != "2025-05-06" {
		t.Errorf("dates not formatted as YYYY-MM-DD: %+v", got)
	}
}

func TestStaleFlagBoundaries(t *testing.T) {
	now := referenceDate

	tests := []struct {
		name              string
		passwordAgeDays   int
		accessAgeDays     int
		wantPasswordStale bool
		wantAccessStale   bool
	}{
		{"fresh on both counts", 10, 10, false, false},
		{"password exactly one year old", 365, 1, false, false},
		{"password over a year old", 366, 1, true, false},
		{"access one day short of 90", 1, 89, false, false},
		{"access exactly 90 days", 1, 90, false, true},
		{"both stale", 400, 200, true, true},
	}

	for _, tc := range tests {
		t.Run(tc.name, func(t *testing.T) {
			u := User{
				PasswordChangedDate: now.AddDate(0, 0, -tc.passwordAgeDays),
				LastAccessDate:      now.AddDate(0, 0, -tc.accessAgeDays),
			}

			got := computeUser(u, now)

			if got.PasswordStale != tc.wantPasswordStale {
				t.Errorf("PasswordStale = %v, want %v (age %d days)", got.PasswordStale, tc.wantPasswordStale, tc.passwordAgeDays)
			}
			if got.AccessStale != tc.wantAccessStale {
				t.Errorf("AccessStale = %v, want %v (age %d days)", got.AccessStale, tc.wantAccessStale, tc.accessAgeDays)
			}
		})
	}
}

func getUsers(t *testing.T, target string) (*httptest.ResponseRecorder, UsersResponse) {
	t.Helper()

	req := httptest.NewRequest(http.MethodGet, target, nil)
	rec := httptest.NewRecorder()
	newRouter(seedUsers(), fixedClock(referenceDate)).ServeHTTP(rec, req)

	var body UsersResponse
	if rec.Code == http.StatusOK {
		if err := json.Unmarshal(rec.Body.Bytes(), &body); err != nil {
			t.Fatalf("decode response: %v (body %q)", err, rec.Body.String())
		}
	}
	return rec, body
}

func TestUsersHandlerReturnsEveryUser(t *testing.T) {
	rec, body := getUsers(t, "/api/users")

	if rec.Code != http.StatusOK {
		t.Fatalf("status = %d, want 200", rec.Code)
	}
	if ct := rec.Header().Get("Content-Type"); ct != "application/json; charset=utf-8" {
		t.Errorf("Content-Type = %q", ct)
	}
	if body.Count != 8 || len(body.Users) != 8 {
		t.Fatalf("count = %d, len(users) = %d, want 8", body.Count, len(body.Users))
	}
	if body.StalePasswordDays != stalePasswordDays || body.StaleAccessDays != staleAccessDays {
		t.Errorf("thresholds not reported: %+v", body)
	}
	if body.GeneratedAt != referenceDate.Format(time.RFC3339) {
		t.Errorf("generatedAt = %q, want %q", body.GeneratedAt, referenceDate.Format(time.RFC3339))
	}
}

func TestUsersHandlerSortsDormantAccountsFirst(t *testing.T) {
	_, body := getUsers(t, "/api/users")

	if body.Users[0].Name != "Foo3 Bar3" {
		t.Errorf("first user = %q, want the longest-dormant account Foo3 Bar3", body.Users[0].Name)
	}
	for i := 1; i < len(body.Users); i++ {
		if body.Users[i-1].DaysSinceLastAccess < body.Users[i].DaysSinceLastAccess {
			t.Fatalf("users not ordered by days since access: %d before %d",
				body.Users[i-1].DaysSinceLastAccess, body.Users[i].DaysSinceLastAccess)
		}
	}
}

func TestUsersHandlerFiltersByMFA(t *testing.T) {
	for _, tc := range []struct {
		query     string
		wantCount int
		wantMFA   bool
	}{
		{"mfa=true", 4, true},
		{"mfa=false", 4, false},
	} {
		t.Run(tc.query, func(t *testing.T) {
			_, body := getUsers(t, "/api/users?"+tc.query)

			if body.Count != tc.wantCount {
				t.Fatalf("count = %d, want %d", body.Count, tc.wantCount)
			}
			for _, u := range body.Users {
				if u.MFAEnabled != tc.wantMFA {
					t.Errorf("%s: MFAEnabled = %v, want %v", u.Name, u.MFAEnabled, tc.wantMFA)
				}
			}
		})
	}
}

func TestUsersHandlerFiltersByStaleness(t *testing.T) {
	t.Run("stale=password", func(t *testing.T) {
		_, body := getUsers(t, "/api/users?stale=password")

		if body.Count != 6 {
			t.Fatalf("count = %d, want 6", body.Count)
		}
		for _, u := range body.Users {
			if !u.PasswordStale {
				t.Errorf("%s has a fresh password but was returned", u.Name)
			}
		}
	})

	t.Run("stale=access", func(t *testing.T) {
		_, body := getUsers(t, "/api/users?stale=access")

		if body.Count != 6 {
			t.Fatalf("count = %d, want 6", body.Count)
		}
		for _, u := range body.Users {
			if !u.AccessStale {
				t.Errorf("%s is not dormant but was returned", u.Name)
			}
		}
	})

	t.Run("combined with mfa", func(t *testing.T) {
		_, body := getUsers(t, "/api/users?stale=access&mfa=false")

		for _, u := range body.Users {
			if !u.AccessStale || u.MFAEnabled {
				t.Errorf("%s does not satisfy both filters: %+v", u.Name, u)
			}
		}
	})
}

func TestUsersHandlerRejectsBadStaleValue(t *testing.T) {
	rec, _ := getUsers(t, "/api/users?stale=yesterday")

	if rec.Code != http.StatusBadRequest {
		t.Errorf("status = %d, want 400", rec.Code)
	}
}

func TestUsersHandlerFiltersByName(t *testing.T) {
	_, body := getUsers(t, "/api/users?q=HUMAN")

	if body.Count != 3 {
		t.Fatalf("count = %d, want 3", body.Count)
	}
}

func TestUsersHandlerRejectsBadMFAValue(t *testing.T) {
	rec, _ := getUsers(t, "/api/users?mfa=maybe")

	if rec.Code != http.StatusBadRequest {
		t.Errorf("status = %d, want 400", rec.Code)
	}
}

func TestUsersHandlerRejectsNonGET(t *testing.T) {
	req := httptest.NewRequest(http.MethodPost, "/api/users", nil)
	rec := httptest.NewRecorder()
	newRouter(seedUsers(), fixedClock(referenceDate)).ServeHTTP(rec, req)

	if rec.Code != http.StatusMethodNotAllowed {
		t.Errorf("status = %d, want 405", rec.Code)
	}
	if allow := rec.Header().Get("Allow"); allow != http.MethodGet {
		t.Errorf("Allow = %q, want GET", allow)
	}
}

func TestCORSPreflight(t *testing.T) {
	req := httptest.NewRequest(http.MethodOptions, "/api/users", nil)
	rec := httptest.NewRecorder()
	newRouter(seedUsers(), fixedClock(referenceDate)).ServeHTTP(rec, req)

	if rec.Code != http.StatusNoContent {
		t.Errorf("status = %d, want 204", rec.Code)
	}
	if origin := rec.Header().Get("Access-Control-Allow-Origin"); origin != "*" {
		t.Errorf("Access-Control-Allow-Origin = %q", origin)
	}
}

func TestHealthEndpoint(t *testing.T) {
	req := httptest.NewRequest(http.MethodGet, "/api/health", nil)
	rec := httptest.NewRecorder()
	newRouter(seedUsers(), fixedClock(referenceDate)).ServeHTTP(rec, req)

	if rec.Code != http.StatusOK {
		t.Errorf("status = %d, want 200", rec.Code)
	}
}

"""MakerHub 3D - Comprehensive backend API tests."""
import os
import pytest
import requests

BASE_URL = os.environ.get("EXPO_PUBLIC_BACKEND_URL", "https://filament-forge-2.preview.emergentagent.com").rstrip("/")
TOKEN = "test_session_makerhub_2026"
HEADERS = {"Authorization": f"Bearer {TOKEN}", "Content-Type": "application/json"}


@pytest.fixture(scope="module")
def session():
    s = requests.Session()
    s.headers.update(HEADERS)
    yield s


# ============ AUTH ============
class TestAuth:
    def test_root(self):
        r = requests.get(f"{BASE_URL}/api/")
        assert r.status_code == 200
        assert r.json().get("status") == "ok"

    def test_me_no_auth(self):
        r = requests.get(f"{BASE_URL}/api/auth/me")
        assert r.status_code == 401

    def test_me_invalid_token(self):
        r = requests.get(f"{BASE_URL}/api/auth/me", headers={"Authorization": "Bearer invalid"})
        assert r.status_code == 401

    def test_me_valid_token(self, session):
        r = session.get(f"{BASE_URL}/api/auth/me")
        assert r.status_code == 200, r.text
        body = r.json()
        assert body["user_id"] == "test-user-makerhub"
        assert body["email"] == "test@makerhub.app"


# ============ SETTINGS ============
class TestSettings:
    def test_get_default_settings(self, session):
        r = session.get(f"{BASE_URL}/api/settings")
        assert r.status_code == 200
        s = r.json()
        assert s["user_id"] == "test-user-makerhub"
        # defaults from backend
        assert s["currency"] in ["MXN", "USD"] or "currency" in s
        assert "hourly_rate" in s
        assert "profit_margin" in s

    def test_update_and_persist_settings(self, session):
        payload = {
            "business_name": "TEST_MakerLab",
            "currency": "USD",
            "currency_symbol": "$",
            "hourly_rate": 40.0,
            "profit_margin": 25.0,
            "energy_cost": 4.0,
            "accent_color": "#00FFCC",
        }
        r = session.put(f"{BASE_URL}/api/settings", json=payload)
        assert r.status_code == 200, r.text
        s = r.json()
        assert s["business_name"] == "TEST_MakerLab"
        assert s["hourly_rate"] == 40.0
        # GET to verify persistence
        r2 = session.get(f"{BASE_URL}/api/settings")
        assert r2.json()["business_name"] == "TEST_MakerLab"
        assert r2.json()["profit_margin"] == 25.0


# ============ FILAMENTS ============
class TestFilaments:
    fil_id = None

    def test_create_filament(self, session):
        payload = {
            "name": "TEST_PLA Negro",
            "material": "PLA",
            "color": "Negro",
            "color_hex": "#000000",
            "total_grams": 1000.0,
            "cost_per_kg": 250.0,
        }
        r = session.post(f"{BASE_URL}/api/filaments", json=payload)
        assert r.status_code == 200, r.text
        f = r.json()
        assert f["name"] == "TEST_PLA Negro"
        assert f["remaining_grams"] == 1000.0  # default to total
        TestFilaments.fil_id = f["id"]

    def test_list_filaments(self, session):
        r = session.get(f"{BASE_URL}/api/filaments")
        assert r.status_code == 200
        ids = [f["id"] for f in r.json()]
        assert TestFilaments.fil_id in ids

    def test_update_filament(self, session):
        r = session.put(
            f"{BASE_URL}/api/filaments/{TestFilaments.fil_id}",
            json={"remaining_grams": 800.0, "cost_per_kg": 300.0},
        )
        assert r.status_code == 200, r.text
        assert r.json()["remaining_grams"] == 800.0
        assert r.json()["cost_per_kg"] == 300.0


# ============ JOBS + PRICING + AUTO-DEDUCT ============
class TestJobs:
    job_id = None

    def test_create_job_with_pricing(self, session):
        # ensure settings hourly_rate=40, profit_margin=25, energy_cost=4
        # filament cost_per_kg=300
        # 100g, 2h, 0% failure, 0 extra
        # material = 0.1 * 300 = 30
        # time = 2*40 = 80
        # energy = 2*4 = 8
        # base = 118 * 1.0 = 118
        # total = 118 * 1.25 = 147.5
        payload = {
            "title": "TEST_Pieza A",
            "client_name": "Cliente 1",
            "filament_id": TestFilaments.fil_id,
            "filament_grams": 100.0,
            "print_hours": 2.0,
            "failure_rate": 0.0,
            "extra_cost": 0.0,
            "status": "pending",
        }
        r = session.post(f"{BASE_URL}/api/jobs", json=payload)
        assert r.status_code == 200, r.text
        j = r.json()
        assert j["title"] == "TEST_Pieza A"
        assert abs(j["total_price"] - 147.5) < 0.01, f"Expected ~147.5 got {j['total_price']}"
        TestJobs.job_id = j["id"]

    def test_get_job(self, session):
        r = session.get(f"{BASE_URL}/api/jobs/{TestJobs.job_id}")
        assert r.status_code == 200
        assert r.json()["id"] == TestJobs.job_id

    def test_list_jobs(self, session):
        r = session.get(f"{BASE_URL}/api/jobs")
        assert r.status_code == 200
        ids = [j["id"] for j in r.json()]
        assert TestJobs.job_id in ids

    def test_list_jobs_filter_status(self, session):
        r = session.get(f"{BASE_URL}/api/jobs?status=pending")
        assert r.status_code == 200
        for j in r.json():
            assert j["status"] == "pending"

    def test_update_job_recomputes_total(self, session):
        # custom_price overrides formula
        r = session.put(
            f"{BASE_URL}/api/jobs/{TestJobs.job_id}",
            json={"custom_price": 200.0},
        )
        assert r.status_code == 200, r.text
        assert r.json()["total_price"] == 200.0

    def test_complete_job_deducts_filament(self, session):
        # before
        r0 = session.get(f"{BASE_URL}/api/filaments")
        before = next(f for f in r0.json() if f["id"] == TestFilaments.fil_id)["remaining_grams"]
        # complete the job (100g)
        r = session.put(
            f"{BASE_URL}/api/jobs/{TestJobs.job_id}",
            json={"status": "completed"},
        )
        assert r.status_code == 200, r.text
        assert r.json()["status"] == "completed"
        r1 = session.get(f"{BASE_URL}/api/filaments")
        after = next(f for f in r1.json() if f["id"] == TestFilaments.fil_id)["remaining_grams"]
        assert abs((before - after) - 100.0) < 0.01, f"Expected 100g deducted, got {before - after}"

    def test_complete_again_does_not_double_deduct(self, session):
        r0 = session.get(f"{BASE_URL}/api/filaments")
        before = next(f for f in r0.json() if f["id"] == TestFilaments.fil_id)["remaining_grams"]
        r = session.put(
            f"{BASE_URL}/api/jobs/{TestJobs.job_id}",
            json={"status": "completed", "notes": "again"},
        )
        assert r.status_code == 200
        r1 = session.get(f"{BASE_URL}/api/filaments")
        after = next(f for f in r1.json() if f["id"] == TestFilaments.fil_id)["remaining_grams"]
        assert abs(before - after) < 0.01


# ============ RECEIPT ============
class TestReceipt:
    def test_receipt_format(self, session):
        r = session.get(f"{BASE_URL}/api/jobs/{TestJobs.job_id}/receipt")
        assert r.status_code == 200, r.text
        body = r.json()
        assert "text" in body
        assert "TEST_MakerLab" in body["text"]
        assert "TOTAL" in body["text"]
        assert "TEST_Pieza A" in body["text"]
        assert body["total"] == 200.0


# ============ DASHBOARD ============
class TestDashboard:
    def test_summary(self, session):
        r = session.get(f"{BASE_URL}/api/dashboard/summary")
        assert r.status_code == 200
        d = r.json()
        assert "counts" in d
        assert "revenue" in d
        assert "recent_jobs" in d
        assert "low_filaments" in d
        assert d["counts"]["completed"] >= 1
        assert d["revenue"] >= 200.0


# ============ CLEANUP ============
class TestCleanup:
    def test_delete_job(self, session):
        r = session.delete(f"{BASE_URL}/api/jobs/{TestJobs.job_id}")
        assert r.status_code == 200
        # verify
        r2 = session.get(f"{BASE_URL}/api/jobs/{TestJobs.job_id}")
        assert r2.status_code == 404

    def test_delete_filament(self, session):
        r = session.delete(f"{BASE_URL}/api/filaments/{TestFilaments.fil_id}")
        assert r.status_code == 200

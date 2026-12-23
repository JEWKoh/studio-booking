"""F-CONC-01, F-CONC-02: parallel requests against a real server (features/resilience.feature, T-CONC-001..005).

Each test starts its own server process (python manage.py runserver, threaded, its own file database copied from a migrated and
seeded template). A fresh server has empty throttle counters, so a test stays under the 10/min limit of booking_create by
sending fewer than 10 requests, and no limit is changed. The requests go over real HTTP from parallel threads.
"""
import json
import os
import shutil
import socket
import sqlite3
import subprocess
import sys
import time
import uuid
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import pytest
import requests

BACKEND = Path(__file__).resolve().parents[1]
BOOKINGS = "/api/v1/bookings/"
PARALLEL = 8
WHEEL = "wheel-throwing-basics"


def server_env(db_path, lock_timeout=20):
    env = dict(os.environ)
    env.update(
        {
            "DJANGO_SETTINGS_MODULE": "live_settings",
            "PYTHONPATH": os.pathsep.join([str(BACKEND / "tests"), str(BACKEND)]),
            "LIVE_TEST_DB": str(db_path),
            "LIVE_TEST_LOCK_TIMEOUT": str(lock_timeout),
            "DJANGO_DEBUG": "0",
            "DJANGO_LOCAL_HTTP": "1",  # plain HTTP on this machine only (settings.py LOCAL_HTTP)
            "DJANGO_ALLOWED_HOSTS": "127.0.0.1,localhost",
            "DJANGO_SECRET_KEY": uuid.uuid4().hex + uuid.uuid4().hex,
            "DJANGO_ADMIN_PASSWORD": uuid.uuid4().hex + uuid.uuid4().hex,
        }
    )
    return env


def manage(env, *args):
    subprocess.run([sys.executable, "manage.py", *args], cwd=BACKEND, env=env, check=True, capture_output=True, timeout=120)


@pytest.fixture(scope="module")
def template_db(tmp_path_factory):
    path = tmp_path_factory.mktemp("live") / "template.sqlite3"
    env = server_env(path)
    manage(env, "migrate", "--noinput")
    manage(env, "seed")
    return path


class LiveServer:
    def __init__(self, db_path, lock_timeout):
        sock = socket.socket()
        sock.bind(("127.0.0.1", 0))
        self.port = sock.getsockname()[1]
        sock.close()
        self.db_path = db_path
        self.url = f"http://127.0.0.1:{self.port}"
        self.process = subprocess.Popen(
            [sys.executable, "manage.py", "runserver", f"127.0.0.1:{self.port}", "--noreload"],
            cwd=BACKEND, env=server_env(db_path, lock_timeout), stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
        )
        deadline = time.monotonic() + 30
        while time.monotonic() < deadline:
            try:
                if requests.get(self.url + "/api/v1/health/", timeout=2).status_code == 200:
                    return
            except requests.RequestException:
                time.sleep(0.2)
        self.stop()
        raise RuntimeError("the live server did not start")

    def stop(self):
        self.process.terminate()
        try:
            self.process.wait(timeout=10)
        except subprocess.TimeoutExpired:
            self.process.kill()

    def connect(self):
        return sqlite3.connect(self.db_path, timeout=20)

    def post(self, body, key):
        return requests.post(self.url + BOOKINGS, json=body, headers={"Idempotency-Key": key}, timeout=60)


@pytest.fixture
def start_server(template_db, tmp_path):
    started = []

    def start(lock_timeout=20):
        db_path = tmp_path / f"live-{len(started)}.sqlite3"
        shutil.copy(template_db, db_path)
        server = LiveServer(db_path, lock_timeout)
        started.append(server)
        return server

    yield start
    for server in started:
        server.stop()


def one_seat_body(session_id, **fields):
    return {"session": session_id, "participants": 1, "name": "Mei Tan", "email": "mei.tan@example.com", **fields}


def prepare_session(server, capacity):
    """A far-future wheel session with no bookings and the given capacity."""
    with server.connect() as db:
        class_id = db.execute("SELECT id FROM booking_classtype WHERE slug = ?", (WHEEL,)).fetchone()[0]
        db.execute("DELETE FROM booking_booking")
        db.execute("UPDATE booking_session SET capacity = ? WHERE id = (SELECT id FROM booking_session WHERE class_type_id = ? AND starts_at > datetime('now', '+1 day') ORDER BY starts_at LIMIT 1)", (capacity, class_id))
        row = db.execute("SELECT id FROM booking_session WHERE class_type_id = ? AND capacity = ? ORDER BY starts_at LIMIT 1", (class_id, capacity)).fetchone()
    return row[0]


def prepare_code(server, uses_left):
    with server.connect() as db:
        db.execute("UPDATE booking_discountcode SET max_total_uses = 5, used_count = ? WHERE code = 'SAMPLE10'", (5 - uses_left,))
    return "SAMPLE10"


def fire(server, bodies_and_keys):
    """All requests start together from parallel threads."""
    with ThreadPoolExecutor(max_workers=len(bodies_and_keys)) as pool:
        return list(pool.map(lambda pair: server.post(*pair), bodies_and_keys))


def booking_count(server):
    with server.connect() as db:
        return db.execute("SELECT COUNT(*) FROM booking_booking").fetchone()[0]


def confirmed_seats(server, session_id):
    with server.connect() as db:
        return db.execute("SELECT COALESCE(SUM(participants), 0) FROM booking_booking WHERE session_id = ? AND status = 'confirmed'", (session_id,)).fetchone()[0]


def discounted_count(server, code):
    with server.connect() as db:
        return db.execute("SELECT COUNT(*) FROM booking_booking WHERE discount_code = ?", (code,)).fetchone()[0]


def test_T_CONC_001_parallel_requests_never_exceed_the_capacity_on_a_real_server(start_server):
    server = start_server()
    session_id = prepare_session(server, 4)
    responses = fire(server, [(one_seat_body(session_id), str(uuid.uuid4())) for _ in range(PARALLEL)])
    codes = sorted(r.status_code for r in responses)
    assert codes == [201] * 4 + [409] * 4
    assert {r.json()["code"] for r in responses if r.status_code == 409} == {"E_SESSION_FULL"}
    assert confirmed_seats(server, session_id) == 4


def test_T_CONC_002_the_same_key_in_parallel_books_once(start_server):
    server = start_server()
    session_id = prepare_session(server, 6)
    key = str(uuid.uuid4())
    responses = fire(server, [(one_seat_body(session_id), key) for _ in range(PARALLEL)])
    assert sorted(r.status_code for r in responses) == [200] * (PARALLEL - 1) + [201]
    assert len({r.json()["reference"] for r in responses}) == 1
    assert booking_count(server) == 1


def test_T_CONC_003_a_lock_timeout_is_not_a_booking(start_server):
    server = start_server(lock_timeout=1)
    session_id = prepare_session(server, 6)
    holder = sqlite3.connect(server.db_path, timeout=20, isolation_level=None)
    holder.execute("BEGIN EXCLUSIVE")
    try:
        response = server.post(one_seat_body(session_id), str(uuid.uuid4()))
    finally:
        holder.execute("ROLLBACK")
        holder.close()
    assert response.status_code == 503 and response.json()["code"] == "E_BUSY" and response.headers["Retry-After"] == "1"
    assert booking_count(server) == 0


def test_T_CONC_004_the_last_use_of_a_code_is_taken_once(start_server):
    server = start_server()
    session_id = prepare_session(server, 6)
    code = prepare_code(server, 1)
    responses = fire(server, [(one_seat_body(session_id, discount_code=code), str(uuid.uuid4())) for _ in range(6)])
    assert sorted(r.status_code for r in responses) == [201] + [400] * 5
    assert {r.json()["code"] for r in responses if r.status_code == 400} == {"E_DISCOUNT_INVALID"}
    assert discounted_count(server, code) == 1


def test_T_CONC_005_the_used_count_is_exact(start_server):
    server = start_server()
    session_id = prepare_session(server, 6)
    code = prepare_code(server, 1)
    fire(server, [(one_seat_body(session_id, discount_code=code), str(uuid.uuid4())) for _ in range(6)])
    used, maximum = server.connect().execute("SELECT used_count, max_total_uses FROM booking_discountcode WHERE code = ?", (code,)).fetchone()
    assert used == maximum == 5

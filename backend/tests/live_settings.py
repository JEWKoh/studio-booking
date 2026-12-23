"""Settings for the real-server tests of batch 7.3 (F-CONC-01, F-CONC-02): the production settings with one file database and a short lock timeout.

Only the database file and its lock timeout change. Throttle rates, security settings and the transaction mode are the production ones.
"""
import os
from pathlib import Path

from studio.settings import *  # noqa: F401,F403
from studio.settings import DATABASES

DATABASES["default"]["NAME"] = Path(os.environ["LIVE_TEST_DB"])
DATABASES["default"]["OPTIONS"] = {**DATABASES["default"]["OPTIONS"], "timeout": int(os.environ.get("LIVE_TEST_LOCK_TIMEOUT", "20"))}

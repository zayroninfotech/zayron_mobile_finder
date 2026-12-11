"""Cross-platform helper for a project-local PostgreSQL cluster (no Docker required)."""

from __future__ import annotations

import argparse
import os
import shutil
import subprocess
import sys
import tempfile
import time
from pathlib import Path

SERVER_DIR = Path(__file__).resolve().parents[1]
DATA_DIR = SERVER_DIR / ".pgdata"
LOG_FILE = SERVER_DIR / "postgres.log"
DEFAULT_HOST = "127.0.0.1"
DEFAULT_PORT = os.environ.get("ZAYROFINDER_PG_PORT", "5433")
DEFAULT_USER = os.environ.get("ZAYROFINDER_PG_USER", "zayro_user")
DEFAULT_PASS = os.environ.get("ZAYROFINDER_PG_PASS", "zayro_pass")
DEFAULT_DB = os.environ.get("ZAYROFINDER_PG_DB", "zayrofinder_dev")


def find_pg_bin(tool_name: str) -> str:
    """Locate a PostgreSQL CLI binary on PATH or standard OS install directories."""
    exe = f"{tool_name}.exe" if os.name == "nt" else tool_name
    found = shutil.which(tool_name) or shutil.which(exe)
    if found:
        return found

    search_roots = []
    if os.name == "nt":
        search_roots.append(Path(r"C:\Program Files\PostgreSQL"))
        search_roots.append(Path(r"C:\Program Files (x86)\PostgreSQL"))
    elif sys.platform == "darwin":
        search_roots.extend(
            [
                Path("/opt/homebrew/opt"),
                Path("/usr/local/opt"),
                Path("/Library/PostgreSQL"),
            ]
        )
    else:
        search_roots.append(Path("/usr/lib/postgresql"))

    candidates: list[Path] = []
    for root in search_roots:
        if root.exists():
            candidates.extend(sorted(root.glob(f"**/{exe}"), reverse=True))
    if candidates:
        return str(candidates[0])

    raise FileNotFoundError(
        f"Could not find PostgreSQL '{exe}'. Install PostgreSQL 17 and ensure its bin directory is on PATH."
    )


def pg_env() -> dict[str, str]:
    env = os.environ.copy()
    env["PGPASSWORD"] = DEFAULT_PASS
    return env


def is_ready() -> bool:
    pg_isready = find_pg_bin("pg_isready")
    result = subprocess.run(
        [pg_isready, "-h", DEFAULT_HOST, "-p", DEFAULT_PORT, "-U", DEFAULT_USER, "-d", "postgres"],
        capture_output=True,
        text=True,
    )
    return result.returncode == 0


def init_cluster() -> None:
    if (DATA_DIR / "PG_VERSION").exists():
        return
    DATA_DIR.mkdir(parents=True, exist_ok=True)
    initdb = find_pg_bin("initdb")
    with tempfile.NamedTemporaryFile("w", delete=False, encoding="utf-8") as pw:
        pw.write(DEFAULT_PASS)
        pw_path = Path(pw.name)
    try:
        subprocess.run(
            [
                initdb,
                "-D",
                str(DATA_DIR),
                "-U",
                DEFAULT_USER,
                f"--pwfile={pw_path}",
                "-A",
                "scram-sha-256",
                "-E",
                "UTF8",
                "--locale=C",
            ],
            check=True,
        )
    finally:
        pw_path.unlink(missing_ok=True)


def ensure_database() -> None:
    psql = find_pg_bin("psql")
    check = subprocess.run(
        [
            psql,
            "-h",
            DEFAULT_HOST,
            "-p",
            DEFAULT_PORT,
            "-U",
            DEFAULT_USER,
            "-d",
            "postgres",
            "-tAc",
            f"SELECT 1 FROM pg_database WHERE datname = '{DEFAULT_DB}';",
        ],
        env=pg_env(),
        capture_output=True,
        text=True,
        check=True,
    )
    if check.stdout.strip() != "1":
        createdb = find_pg_bin("createdb")
        subprocess.run(
            [
                createdb,
                "-h",
                DEFAULT_HOST,
                "-p",
                DEFAULT_PORT,
                "-U",
                DEFAULT_USER,
                DEFAULT_DB,
            ],
            env=pg_env(),
            check=True,
        )


def start_cluster() -> None:
    init_cluster()
    pg_ctl = find_pg_bin("pg_ctl")
    if is_ready():
        ensure_database()
        print(
            f"PostgreSQL already running on {DEFAULT_HOST}:{DEFAULT_PORT} "
            f"(db={DEFAULT_DB}, user={DEFAULT_USER})"
        )
        return

    subprocess.run(
        [
            pg_ctl,
            "-D",
            str(DATA_DIR),
            "-l",
            str(LOG_FILE),
            "-o",
            f"-p {DEFAULT_PORT} -h {DEFAULT_HOST}",
            "start",
        ],
        check=True,
    )
    for _ in range(30):
        if is_ready():
            ensure_database()
            print(
                f"PostgreSQL started on {DEFAULT_HOST}:{DEFAULT_PORT} "
                f"(db={DEFAULT_DB}, user={DEFAULT_USER})"
            )
            return
        time.sleep(0.5)
    raise RuntimeError(f"PostgreSQL failed to become ready. Check {LOG_FILE}")


def stop_cluster() -> None:
    if not (DATA_DIR / "PG_VERSION").exists():
        print("PostgreSQL cluster not initialized.")
        return
    if not (DATA_DIR / "postmaster.pid").exists():
        print("PostgreSQL is not running.")
        return
    pg_ctl = find_pg_bin("pg_ctl")
    subprocess.run([pg_ctl, "-D", str(DATA_DIR), "stop", "-m", "fast"], check=True)
    print("PostgreSQL stopped.")


def status_cluster() -> None:
    if is_ready():
        print(
            f"RUNNING: {DEFAULT_HOST}:{DEFAULT_PORT} "
            f"(db={DEFAULT_DB}, user={DEFAULT_USER})"
        )
    else:
        print(f"STOPPED: {DEFAULT_HOST}:{DEFAULT_PORT}")


def serve_cluster() -> None:
    """Run PostgreSQL in the foreground (useful for a dedicated terminal or daemon runner)."""
    init_cluster()
    if is_ready():
        ensure_database()
        print(
            f"PostgreSQL already running on {DEFAULT_HOST}:{DEFAULT_PORT} "
            f"(db={DEFAULT_DB}, user={DEFAULT_USER})"
        )
        return

    pid_file = DATA_DIR / "postmaster.pid"
    if pid_file.exists():
        pid_file.unlink(missing_ok=True)

    postgres_bin = find_pg_bin("postgres")
    proc = subprocess.Popen(
        [postgres_bin, "-D", str(DATA_DIR), "-p", DEFAULT_PORT, "-h", DEFAULT_HOST]
    )
    try:
        for _ in range(30):
            if proc.poll() is not None:
                raise RuntimeError(f"PostgreSQL exited early with code {proc.returncode}")
            if is_ready():
                ensure_database()
                print(
                    f"PostgreSQL serving on {DEFAULT_HOST}:{DEFAULT_PORT} "
                    f"(db={DEFAULT_DB}, user={DEFAULT_USER})"
                )
                sys.stdout.flush()
                break
            time.sleep(0.5)
        else:
            raise RuntimeError("PostgreSQL did not become ready in time.")
        proc.wait()
    finally:
        if proc.poll() is None:
            proc.terminate()


def main() -> None:
    parser = argparse.ArgumentParser(description="Manage local ZayroFinder PostgreSQL cluster.")
    parser.add_argument("action", choices=["start", "stop", "status", "serve"])
    args = parser.parse_args()
    if args.action == "start":
        start_cluster()
    elif args.action == "stop":
        stop_cluster()
    elif args.action == "status":
        status_cluster()
    elif args.action == "serve":
        serve_cluster()


if __name__ == "__main__":
    main()

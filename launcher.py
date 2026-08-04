from __future__ import annotations

import os
import shutil
import signal
import socket
import subprocess
import sys
import threading
import time
import urllib.request
import webbrowser
from pathlib import Path

ROOT = Path(__file__).resolve().parent
FRONTEND_URL = "http://127.0.0.1:5174"
BACKEND_URL = "http://127.0.0.1:8001/health"
processes: list[subprocess.Popen[str]] = []


def port_available(port: int) -> bool:
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as sock:
        return sock.connect_ex(("127.0.0.1", port)) != 0


def find_backend_python() -> str:
    """Locate a Python interpreter that can import uvicorn (the backend dep)."""
    candidates = [
        sys.executable,
        r"D:/miniconda3/python.exe",
        r"D:/Python/Python312/python.exe",
        r"C:/Users/14481/AppData/Local/Programs/Python/Python312/python.exe",
        r"C:/Users/14481/AppData/Local/Programs/Python/Python311/python.exe",
        "python",
        "python3",
    ]
    seen: set[str] = set()
    for c in candidates:
        if not c or c in seen:
            continue
        seen.add(c)
        try:
            if subprocess.run([c, "-c", "import uvicorn"], capture_output=True, timeout=10).returncode == 0:
                return c
        except Exception:
            continue
    return sys.executable


def wait_for(url: str, timeout: float = 30) -> bool:
    deadline = time.time() + timeout
    while time.time() < deadline:
        try:
            with urllib.request.urlopen(url, timeout=1):
                return True
        except Exception:
            time.sleep(0.35)
    return False


def shutdown(*_: object) -> None:
    for process in reversed(processes):
        if process.poll() is None:
            if os.name == "nt":
                subprocess.run(["taskkill", "/PID", str(process.pid), "/T", "/F"], capture_output=True)
            else:
                process.terminate()
    deadline = time.time() + 4
    for process in reversed(processes):
        if process.poll() is None:
            try:
                process.wait(max(0.1, deadline - time.time()))
            except subprocess.TimeoutExpired:
                process.kill()


def main() -> int:
    npm = shutil.which("npm.cmd") or shutil.which("npm")
    if not (ROOT / "dist" / "index.html").exists():
        if not npm:
            print("[ERROR] Frontend build is missing and Node.js/npm was not found.")
            return 1
        if not (ROOT / "node_modules").exists():
            print("[SETUP] Installing frontend dependencies...")
            if subprocess.call([npm, "install"], cwd=ROOT) != 0: return 1
        print("[SETUP] Building frontend website...")
        if subprocess.call([npm, "run", "build"], cwd=ROOT) != 0: return 1
    if not port_available(8001) or not port_available(5174):
        print("[ERROR] Port 8001 / 5174 中有被占用的。")
        return 1

    env = os.environ.copy()
    env["PYTHONUNBUFFERED"] = "1"
    backend_python = find_backend_python()
    print(f"[INFO] Backend Python: {backend_python}")
    backend = subprocess.Popen(
        [backend_python, "-m", "uvicorn", "app.main_v2:app", "--host", "127.0.0.1", "--port", "8001"],
        cwd=ROOT / "backend",
        env=env,
        text=True,
    )
    frontend = subprocess.Popen([sys.executable, "web_server.py"], cwd=ROOT, env=env, text=True)
    processes.extend([backend, frontend])

    def open_site() -> None:
        if wait_for(BACKEND_URL) and wait_for(FRONTEND_URL):
            print(f"\n[READY] Agent Atlas is running at {FRONTEND_URL}")
            print("[INFO] Close this window or press Ctrl+C to stop all services.\n")
            if os.environ.get("AGENT_ATLAS_NO_BROWSER") != "1":
                webbrowser.open(FRONTEND_URL)
        else:
            print("[ERROR] Services did not become ready in time.")

    threading.Thread(target=open_site, daemon=True).start()
    signal.signal(signal.SIGINT, shutdown)
    signal.signal(signal.SIGTERM, shutdown)
    try:
        while all(process.poll() is None for process in processes):
            time.sleep(0.5)
    finally:
        shutdown()
    return next((process.returncode or 1 for process in processes if process.returncode), 0)


if __name__ == "__main__":
    raise SystemExit(main())

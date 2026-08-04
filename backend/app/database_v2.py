from __future__ import annotations
import json, os, sqlite3, tempfile
from contextlib import contextmanager
from pathlib import Path

DATA_DIR = Path(os.getenv("AGENT_ATLAS_DATA_DIR", Path(tempfile.gettempdir()) / "agent-atlas"))
DATA_DIR.mkdir(parents=True, exist_ok=True)
DB_PATH = DATA_DIR / "agent_bootcamp.db"
SCHEMA = """
PRAGMA foreign_keys=ON;
CREATE TABLE IF NOT EXISTS users(id INTEGER PRIMARY KEY AUTOINCREMENT,email TEXT UNIQUE NOT NULL,display_name TEXT NOT NULL,password_hash TEXT NOT NULL,project_domain TEXT NOT NULL DEFAULT '行业信息助手',created_at TEXT DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS bootcamp_days(day INTEGER PRIMARY KEY,title TEXT,subtitle TEXT,description TEXT,duration TEXT,source TEXT,deliverable TEXT,lessons_json TEXT,steps_json TEXT,checklist_json TEXT,prompt_text TEXT);
CREATE TABLE IF NOT EXISTS task_submissions(id INTEGER PRIMARY KEY AUTOINCREMENT,user_id INTEGER NOT NULL,day INTEGER NOT NULL,repo_url TEXT DEFAULT '',implementation TEXT NOT NULL,test_result TEXT NOT NULL,demo_url TEXT DEFAULT '',status TEXT DEFAULT 'submitted',score INTEGER DEFAULT 0,created_at TEXT DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS submission_reviews(id INTEGER PRIMARY KEY AUTOINCREMENT,submission_id INTEGER UNIQUE NOT NULL,review_json TEXT,model_mode TEXT,blocker INTEGER DEFAULT 0,created_at TEXT DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS evidence_atoms(id INTEGER PRIMARY KEY AUTOINCREMENT,user_id INTEGER NOT NULL,submission_id INTEGER NOT NULL,source_day INTEGER NOT NULL,category TEXT,value TEXT,status TEXT DEFAULT 'user_stated',confidence REAL DEFAULT .6,resume_value TEXT DEFAULT 'medium',follow_up TEXT DEFAULT '',confirmed INTEGER DEFAULT 0);
CREATE TABLE IF NOT EXISTS progress_records(user_id INTEGER NOT NULL,day INTEGER NOT NULL,status TEXT DEFAULT 'locked',score INTEGER DEFAULT 0,updated_at TEXT DEFAULT CURRENT_TIMESTAMP,PRIMARY KEY(user_id,day));
CREATE TABLE IF NOT EXISTS resume_profiles(id INTEGER PRIMARY KEY AUTOINCREMENT,user_id INTEGER UNIQUE NOT NULL,target_role TEXT NOT NULL,experience TEXT DEFAULT '1-3 年',city TEXT DEFAULT '');
CREATE TABLE IF NOT EXISTS resume_versions(id INTEGER PRIMARY KEY AUTOINCREMENT,user_id INTEGER NOT NULL,version INTEGER NOT NULL,content_json TEXT NOT NULL,confirmed INTEGER DEFAULT 0,created_at TEXT DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS resume_reviews(id INTEGER PRIMARY KEY AUTOINCREMENT,resume_version_id INTEGER NOT NULL,total_score INTEGER,blocker INTEGER DEFAULT 0,report_json TEXT,created_at TEXT DEFAULT CURRENT_TIMESTAMP);
"""
@contextmanager
def db():
    connection=sqlite3.connect(DB_PATH); connection.row_factory=sqlite3.Row
    try: yield connection; connection.commit()
    finally: connection.close()
def init_db(days):
    with db() as c:
        c.executescript(SCHEMA)
        c.execute("UPDATE users SET project_domain='行业信息助手' WHERE project_domain!='行业信息助手'")
        for x in days:
            c.execute("INSERT OR REPLACE INTO bootcamp_days VALUES(?,?,?,?,?,?,?,?,?,?,?)",(x['day'],x['title'],x['subtitle'],x['description'],x['duration'],x['source'],x['deliverable'],json.dumps(x['lessons'],ensure_ascii=False),json.dumps(x['steps'],ensure_ascii=False),json.dumps(x['checklist'],ensure_ascii=False),x['prompt']))
def as_dict(row): return dict(row) if row else None

"""SQLAlchemy schema for the first persisted version of Agent Atlas.

The demo UI currently uses seed data, but keeping the domain schema explicit makes
the transition to PostgreSQL additive instead of coupling the UI to mock objects.
"""
from datetime import datetime
from sqlalchemy import Boolean, DateTime, ForeignKey, Integer, String, Text, create_engine
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column, relationship, sessionmaker

class Base(DeclarativeBase):
    pass

class User(Base):
    __tablename__ = "users"
    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    email: Mapped[str] = mapped_column(String(255), unique=True, index=True)
    display_name: Mapped[str] = mapped_column(String(120))
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)

class CourseModule(Base):
    __tablename__ = "course_modules"
    id: Mapped[str] = mapped_column(String(40), primary_key=True)
    week: Mapped[str] = mapped_column(String(30))
    title: Mapped[str] = mapped_column(String(160))
    description: Mapped[str] = mapped_column(Text)
    sort_order: Mapped[int] = mapped_column(Integer, default=0)

class CourseTask(Base):
    __tablename__ = "course_tasks"
    id: Mapped[str] = mapped_column(String(40), primary_key=True)
    module_id: Mapped[str] = mapped_column(ForeignKey("course_modules.id"), index=True)
    title: Mapped[str] = mapped_column(String(160))
    instructions: Mapped[str] = mapped_column(Text)

class TaskSubmission(Base):
    __tablename__ = "task_submissions"
    id: Mapped[str] = mapped_column(String(60), primary_key=True)
    task_id: Mapped[str] = mapped_column(ForeignKey("course_tasks.id"), index=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"), index=True)
    repo_url: Mapped[str] = mapped_column(String(500), default="")
    implementation: Mapped[str] = mapped_column(Text)
    status: Mapped[str] = mapped_column(String(30), default="queued")
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)

class EvidenceAtom(Base):
    __tablename__ = "evidence_atoms"
    id: Mapped[str] = mapped_column(String(60), primary_key=True)
    submission_id: Mapped[str] = mapped_column(ForeignKey("task_submissions.id"), index=True)
    category: Mapped[str] = mapped_column(String(30))
    value: Mapped[str] = mapped_column(Text)
    status: Mapped[str] = mapped_column(String(30), default="user_stated")
    confirmed: Mapped[bool] = mapped_column(Boolean, default=False)
    source: Mapped[str] = mapped_column(String(255), default="")

class ResumeProfile(Base):
    __tablename__ = "resume_profiles"
    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"), unique=True)
    target_role: Mapped[str] = mapped_column(String(160))
    industry: Mapped[str] = mapped_column(String(120), default="")
    experience: Mapped[str] = mapped_column(String(60), default="")

class ResumeVersion(Base):
    __tablename__ = "resume_versions"
    id: Mapped[str] = mapped_column(String(60), primary_key=True)
    profile_id: Mapped[int] = mapped_column(ForeignKey("resume_profiles.id"), index=True)
    version: Mapped[int] = mapped_column(Integer, default=1)
    content_json: Mapped[str] = mapped_column(Text)
    confirmed: Mapped[bool] = mapped_column(Boolean, default=False)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)

class ResumeReview(Base):
    __tablename__ = "resume_reviews"
    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    resume_version_id: Mapped[str] = mapped_column(ForeignKey("resume_versions.id"), index=True)
    total_score: Mapped[int] = mapped_column(Integer, default=0)
    blocker: Mapped[bool] = mapped_column(Boolean, default=False)
    report_json: Mapped[str] = mapped_column(Text)

class ProgressRecord(Base):
    __tablename__ = "progress_records"
    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"), index=True)
    module_id: Mapped[str] = mapped_column(ForeignKey("course_modules.id"), index=True)
    progress: Mapped[int] = mapped_column(Integer, default=0)
    completed: Mapped[bool] = mapped_column(Boolean, default=False)

DATABASE_URL = "sqlite:///./agent_atlas.db"
engine = create_engine(DATABASE_URL, connect_args={"check_same_thread": False})
SessionLocal = sessionmaker(bind=engine, autoflush=False, autocommit=False)

def init_db() -> None:
    Base.metadata.create_all(bind=engine)

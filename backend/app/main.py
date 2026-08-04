from pathlib import Path
from fastapi import FastAPI, HTTPException
from fastapi.responses import FileResponse
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field
from .prompts import COACH_PROMPT, EVIDENCE_PROMPT, DRAFT_PROMPT, REVIEW_PROMPT, EDIT_PROMPT

app = FastAPI(title="Agent Atlas API", version="0.1.0")
app.add_middleware(CORSMiddleware, allow_origins=["http://localhost:5174"], allow_credentials=True, allow_methods=["*"], allow_headers=["*"])

MODULES = [
    {"id": "rag", "week": "WEEK 01", "title": "RAG 与向量数据库", "progress": 100, "status": "已完成", "deliverable": "可检索的行业知识库"},
    {"id": "agent", "week": "WEEK 02", "title": "Agent 与工具调用", "progress": 78, "status": "进行中", "deliverable": "多工具研究助手"},
    {"id": "graph", "week": "WEEK 03", "title": "LangGraph 工作流", "progress": 42, "status": "进行中", "deliverable": "可观测的任务图"},
    {"id": "memory", "week": "WEEK 04", "title": "多 Agent 与长期记忆", "progress": 0, "status": "未开始", "deliverable": "具备记忆的研究系统"},
    {"id": "train", "week": "WEEK 05", "title": "训练与评测", "progress": 0, "status": "未开始", "deliverable": "可复现的 Agent 评测集"},
    {"id": "capstone", "week": "CAPSTONE", "title": "行业信息助手", "progress": 0, "status": "未开始", "deliverable": "可演示的端到端 Agent 产品"},
]

class Submission(BaseModel):
    repo_url: str = ""
    implementation: str = Field(min_length=1)
    evidence_links: list[str] = []

class DraftRequest(BaseModel):
    target_role: str
    evidence_ids: list[str] = []

@app.get("/health")
def health():
    return {"status": "ok", "service": "agent-atlas"}

@app.get("/api/course/modules")
def list_modules():
    return {"items": MODULES}

@app.get("/api/course/modules/{module_id}")
def get_module(module_id: str):
    return next((item for item in MODULES if item["id"] == module_id), {"detail": "module not found"})

@app.post("/api/tasks/{task_id}/submissions")
def create_submission(task_id: str, submission: Submission):
    return {"id": f"submission-{task_id}-demo", "task_id": task_id, "status": "queued", "submission": submission.model_dump()}

@app.get("/api/submissions/{submission_id}/review")
def submission_review(submission_id: str):
    return {"id": submission_id, "status": "ready", "evidence_count": 3, "issues": ["补充测试样本范围", "确认个人负责边界"]}

@app.post("/api/evidence/extract")
def extract_evidence(submission: Submission):
    return {"prompt_contract": "evidence-extraction-v1", "status": "queued", "source_length": len(submission.implementation), "system_prompt": EVIDENCE_PROMPT}

@app.post("/api/resumes/draft")
def create_draft(request: DraftRequest):
    return {"id": "resume-v03-demo", "status": "drafted", "target_role": request.target_role, "evidence_ids": request.evidence_ids, "system_prompt": DRAFT_PROMPT}

@app.post("/api/resumes/{resume_id}/review")
def review_resume(resume_id: str):
    return {"id": resume_id, "score": 72, "blocker": False, "dimensions": [], "system_prompt": REVIEW_PROMPT}

@app.post("/api/resumes/{resume_id}/revise")
def revise_resume(resume_id: str):
    return {"id": resume_id, "status": "needs_confirmation", "system_prompt": EDIT_PROMPT}

@app.get("/api/resumes/{resume_id}/export")
def export_resume(resume_id: str, format: str = "pdf"):
    if format not in {"pdf", "docx"}:
        return {"detail": "format must be pdf or docx"}
    export_dir = Path(__file__).resolve().parents[2] / "exports"
    export_dir.mkdir(exist_ok=True)
    output = export_dir / f"{resume_id}.{format}"
    if format == "pdf":
        try:
            from reportlab.lib.pagesizes import A4
            from reportlab.pdfgen.canvas import Canvas
        except ImportError as exc:
            raise HTTPException(status_code=503, detail="PDF export dependencies are not installed") from exc
        canvas = Canvas(str(output), pagesize=A4)
        canvas.setTitle("Agent Atlas Resume")
        canvas.setFont("Helvetica-Bold", 18)
        canvas.drawString(54, 790, "Lin | Agent Application Developer")
        canvas.setFont("Helvetica", 10)
        canvas.drawString(54, 765, "Evidence-driven resume export placeholder - replace with approved version content.")
        canvas.save()
    else:
        try:
            from docx import Document
        except ImportError as exc:
            raise HTTPException(status_code=503, detail="DOCX export dependencies are not installed") from exc
        document = Document()
        document.add_heading("Lin | Agent Application Developer", level=1)
        document.add_paragraph("Evidence-driven resume export placeholder - replace with approved version content.")
        document.save(str(output))
    return FileResponse(output, filename=output.name)

@app.get("/api/dashboard")
def dashboard():
    return {"practice_progress": 38, "evidence_count": 12, "resume_score": 72, "streak_days": 9}

@app.get("/api/prompts")
def prompt_contracts():
    return {"coach": COACH_PROMPT, "evidence": EVIDENCE_PROMPT, "draft": DRAFT_PROMPT, "review": REVIEW_PROMPT, "edit": EDIT_PROMPT}

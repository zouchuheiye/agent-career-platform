from __future__ import annotations
import base64, hashlib, hmac, json, os, secrets, traceback
from pathlib import Path
from typing import Any
import httpx
from fastapi import Cookie, Depends, FastAPI, HTTPException, Response
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from pydantic import BaseModel, Field, field_validator
from .database_v2 import DATA_DIR, as_dict, db, init_db
from .prompts_v2 import DAILY_REVIEW_PROMPT, DRAFT_PROMPT, OPTIMIZE_PROMPT, PROMPTS, REVIEW_PROMPT

app=FastAPI(title="Agent 7-Day Bootcamp API",version="1.0.0")
app.add_middleware(CORSMiddleware,allow_origins=["http://127.0.0.1:5174","http://localhost:5174"],allow_credentials=True,allow_methods=["*"],allow_headers=["*"])
SECRET=os.getenv("SESSION_SECRET","agent-atlas-local-secret-change-me").encode()
PROJECT_NAME="行业信息助手"

DAYS=[{"day":day,"title":f"Day {day}","subtitle":"","description":"","duration":"","source":"","deliverable":"","lessons":[],"steps":[],"checklist":[],"prompt":""} for day in range(1,8)]
init_db(DAYS)

class Register(BaseModel):
    email:str; password:str=Field(min_length=6); display_name:str=Field(min_length=1,max_length=50)
    @field_validator("email")
    @classmethod
    def valid_email(cls,value):
        if "@" not in value: raise ValueError("邮箱格式不正确")
        return value
class Login(BaseModel): email:str; password:str
class SubmissionIn(BaseModel): repo_url:str=""; implementation:str=Field(min_length=20); test_result:str=Field(min_length=10); demo_url:str=""
class ResumeDraftIn(BaseModel): target_role:str="Agent 应用开发工程师"; experience:str="1-3 年"; city:str=""
class ResumeReviseIn(BaseModel): content:dict[str,Any]

def password_hash(password:str,salt:str|None=None):
    salt=salt or secrets.token_hex(16); digest=hashlib.pbkdf2_hmac("sha256",password.encode(),salt.encode(),120000).hex(); return f"{salt}${digest}"
def verify_password(password:str,stored:str):
    salt=stored.split("$",1)[0]; return hmac.compare_digest(password_hash(password,salt),stored)
def token_for(user_id:int):
    raw=str(user_id).encode(); sig=hmac.new(SECRET,raw,hashlib.sha256).digest(); return base64.urlsafe_b64encode(raw+b"."+sig).decode()
def token_user(token:str):
    try:
        data=base64.urlsafe_b64decode(token.encode()); raw,sig=data.split(b".",1)
        if not hmac.compare_digest(sig,hmac.new(SECRET,raw,hashlib.sha256).digest()): return None
        return int(raw)
    except Exception: return None
def current_user(atlas_session:str|None=Cookie(default=None)):
    uid=token_user(atlas_session or "")
    if not uid: raise HTTPException(401,"请先登录")
    with db() as c: user=as_dict(c.execute("SELECT id,email,display_name,project_domain FROM users WHERE id=?",(uid,)).fetchone())
    if not user: raise HTTPException(401,"登录已失效")
    return user
def day_payload(row):
    x=as_dict(row)
    for key in ("lessons","steps","checklist"): x[key]=json.loads(x.pop(f"{key}_json"))
    return x

def deterministic_review(day:int,data:SubmissionIn):
    dimensions={"完整性":18 if data.repo_url else 14,"技术正确性":12,"证据质量":17 if len(data.implementation)>80 else 13,"可测试性":18 if len(data.test_result)>40 else 14,"项目连续性":16}
    score=sum(dimensions.values()); threshold=70 if day==6 else 60
    fixes=[]
    if not data.repo_url: fixes.append("补充代码仓库链接")
    if len(data.test_result)<40: fixes.append("补充测试样本、条件与结果")
    return {"total_score":score,"dimensions":dimensions,"blockers":[],"priority_fixes":fixes[:3],"unlock":score>=threshold,"summary":"模型不可用，已完成确定性结构检查；技术结论等待人工或模型复核。","provisional":True}
MODEL_CFG_PATH = Path(__file__).resolve().parent / "model_config.json"
def load_model_cfg():
    try:
        return json.loads(MODEL_CFG_PATH.read_text(encoding="utf-8"))
    except Exception:
        return {"api_key": "", "base_url": "", "model": ""}
MODEL_CFG = load_model_cfg()
def save_model_cfg(cfg: dict):
    try: MODEL_CFG_PATH.write_text(json.dumps(cfg, ensure_ascii=False), encoding="utf-8")
    except Exception: pass

# 构建 HTTP 客户端：尊重真实上游代理，但绕过本地沙箱代理（如 127.0.0.1:xxxx），
# 否则沙箱代理会拦截对 api.deepseek.com 的出站请求，导致静默超时与降级。
def _make_http_client():
    override = os.getenv("OPENAI_PROXY")  # 用户显式指定的代理（优先级最高）
    if override:
        return httpx.Client(proxy=override, trust_env=False)
    proxy = os.getenv("HTTPS_PROXY") or os.getenv("HTTP_PROXY") or ""
    is_local_proxy = any(h in proxy for h in ("127.0.0.1", "localhost", "::1", "0.0.0.0"))
    # 本地沙箱代理 -> 不走代理（直连）；真实上游代理 -> 照常走代理
    return httpx.Client(trust_env=not is_local_proxy)

# 记录最近一次模型调用错误，便于前端/日志排查（不再静默降级）
LAST_MODEL_ERROR: str | None = None

def try_model(prompt:str,user_payload:dict):
    global LAST_MODEL_ERROR
    LAST_MODEL_ERROR = None
    key=os.getenv("OPENAI_API_KEY") or os.getenv("DASHSCOPE_API_KEY") or os.getenv("DEEPSEEK_API_KEY") or MODEL_CFG.get("api_key")
    if not key:
        LAST_MODEL_ERROR = "未配置任何 API Key（环境变量 OPENAI_API_KEY / DASHSCOPE_API_KEY / DEEPSEEK_API_KEY 或 model_config.json）"
        return None
    try:
        from openai import OpenAI
        # 官方文档：DeepSeek OpenAI 兼容 base_url 为 https://api.deepseek.com（不带 /v1）
        base_url=os.getenv("OPENAI_BASE_URL") or MODEL_CFG.get("base_url") or "https://api.deepseek.com"
        model=os.getenv("OPENAI_MODEL") or MODEL_CFG.get("model") or "deepseek-v4-flash"
        # 超时放宽到 90s：长简历 JSON（max_tokens=8192）在慢网络下可能超过 30s
        client=OpenAI(api_key=key,base_url=base_url,timeout=90,http_client=_make_http_client())
        content=""
        # DeepSeek JSON 模式偶发返回空 content，按文档建议重试一次
        for _ in range(2):
            resp=client.chat.completions.create(
                model=model,
                response_format={"type":"json_object"},
                max_tokens=8192,  # 文档要求合理设置，避免长简历 JSON 被截断
                messages=[{"role":"system","content":prompt},{"role":"user","content":json.dumps(user_payload,ensure_ascii=False)}])
            content=(resp.choices[0].message.content or "").strip()
            if content:
                break
        if not content:
            LAST_MODEL_ERROR = "模型返回了空内容（已重试一次）"
            return None
        return json.loads(content)
    except Exception as e:
        LAST_MODEL_ERROR = f"{type(e).__name__}: {e}"
        traceback.print_exc()
        return None

@app.get("/health")
def health(): return {"status":"ok","service":"agent-bootcamp"}

class ModelConfigIn(BaseModel):
    api_key: str = ""
    base_url: str = ""
    model: str = ""

@app.get("/api/config/model")
def get_model_cfg():
    return {
        "api_key_set": bool(os.getenv("OPENAI_API_KEY") or os.getenv("DASHSCOPE_API_KEY") or os.getenv("DEEPSEEK_API_KEY") or MODEL_CFG.get("api_key")),
        "base_url": os.getenv("OPENAI_BASE_URL") or MODEL_CFG.get("base_url") or "https://api.deepseek.com",
        "model": os.getenv("OPENAI_MODEL") or MODEL_CFG.get("model") or "deepseek-v4-flash",
        "last_error": LAST_MODEL_ERROR,
        "hint": "兼容 OpenAI 协议。默认使用 DeepSeek（模型 deepseek-v4-flash，Base URL 为 https://api.deepseek.com），填入 API Key 即可启用；也可切到阿里云百炼、OpenAI 或任意兼容服务。",
    }

@app.post("/api/config/model/test")
def test_model_cfg():
    """轻量连通性测试：用当前配置发起一次最小调用，返回成功或具体错误。"""
    result = try_model("返回严格 JSON：{\"ok\":true}", {"ping": 1})
    if result is not None:
        return {"ok": True, "detail": "模型调用成功"}
    return {"ok": False, "detail": LAST_MODEL_ERROR or "未知错误"}

@app.post("/api/config/model")
def set_model_cfg(data: ModelConfigIn):
    if data.api_key.strip():
        MODEL_CFG["api_key"] = data.api_key.strip()
    if data.base_url.strip():
        MODEL_CFG["base_url"] = data.base_url.strip()
    elif not MODEL_CFG.get("base_url"):
        MODEL_CFG["base_url"] = "https://api.deepseek.com"
    if data.model.strip():
        MODEL_CFG["model"] = data.model.strip()
    elif not MODEL_CFG.get("model"):
        MODEL_CFG["model"] = "deepseek-v4-flash"
    save_model_cfg(MODEL_CFG)
    return {"ok": True, "api_key_set": bool(MODEL_CFG.get("api_key"))}
@app.post("/api/auth/register")
def register(data:Register,response:Response):
    with db() as c:
        try: cur=c.execute("INSERT INTO users(email,display_name,password_hash,project_domain) VALUES(?,?,?,?)",(data.email.lower(),data.display_name,password_hash(data.password),PROJECT_NAME)); uid=cur.lastrowid
        except Exception: raise HTTPException(409,"邮箱已注册")
        for day in range(1,8): c.execute("INSERT INTO progress_records(user_id,day,status) VALUES(?,?,?)",(uid,day,"available" if day==1 else "locked"))
    response.set_cookie("atlas_session",token_for(uid),httponly=True,samesite="lax",max_age=604800)
    return {"id":uid,"email":data.email,"display_name":data.display_name,"project_domain":PROJECT_NAME}
@app.post("/api/auth/login")
def login(data:Login,response:Response):
    with db() as c: user=as_dict(c.execute("SELECT * FROM users WHERE email=?",(data.email.lower(),)).fetchone())
    if not user or not verify_password(data.password,user["password_hash"]): raise HTTPException(401,"邮箱或密码错误")
    response.set_cookie("atlas_session",token_for(user["id"]),httponly=True,samesite="lax",max_age=604800)
    return {k:user[k] for k in ("id","email","display_name","project_domain")}
@app.post("/api/auth/logout")
def logout(response:Response): response.delete_cookie("atlas_session"); return {"ok":True}
@app.get("/api/auth/me")
def me(user=Depends(current_user)): return user
@app.get("/api/bootcamp/days")
def list_days(user=Depends(current_user)):
    with db() as c:
        rows=c.execute("SELECT d.*,p.status,p.score FROM bootcamp_days d JOIN progress_records p ON p.day=d.day WHERE p.user_id=? ORDER BY d.day",(user["id"],)).fetchall()
    return {"items":[day_payload(x) for x in rows]}
@app.get("/api/bootcamp/days/{day}")
def get_day(day:int,user=Depends(current_user)):
    with db() as c: row=c.execute("SELECT d.*,p.status,p.score FROM bootcamp_days d JOIN progress_records p ON p.day=d.day WHERE p.user_id=? AND d.day=?",(user["id"],day)).fetchone()
    if not row: raise HTTPException(404,"课程不存在")
    return day_payload(row)
@app.get("/api/bootcamp/progress")
def progress(user=Depends(current_user)):
    with db() as c:
        items=[as_dict(x) for x in c.execute("SELECT day,status,score FROM progress_records WHERE user_id=? ORDER BY day",(user["id"],)).fetchall()]
        evidence=c.execute("SELECT COUNT(*) FROM evidence_atoms WHERE user_id=?",(user["id"],)).fetchone()[0]
    current=next((x["day"] for x in items if x["status"]=="available"),7)
    return {"items":items,"current_day":current,"completed":sum(x["status"]=="completed" for x in items),"evidence_count":evidence}
@app.post("/api/days/{day}/submissions")
def submit(day:int,data:SubmissionIn,user=Depends(current_user)):
    with db() as c:
        state=c.execute("SELECT status FROM progress_records WHERE user_id=? AND day=?",(user["id"],day)).fetchone()
        if not state or state[0]=="locked": raise HTTPException(403,"请先完成前一天课程")
        cur=c.execute("INSERT INTO task_submissions(user_id,day,repo_url,implementation,test_result,demo_url) VALUES(?,?,?,?,?,?)",(user["id"],day,data.repo_url,data.implementation,data.test_result,data.demo_url)); sid=cur.lastrowid
    return review_submission(sid,user)
@app.post("/api/submissions/{submission_id}/review")
def review_submission(submission_id:int,user=Depends(current_user)):
    with db() as c: sub=as_dict(c.execute("SELECT * FROM task_submissions WHERE id=? AND user_id=?",(submission_id,user["id"])).fetchone())
    if not sub: raise HTTPException(404,"提交不存在")
    data=SubmissionIn(repo_url=sub["repo_url"],implementation=sub["implementation"],test_result=sub["test_result"],demo_url=sub["demo_url"])
    review=try_model(DAILY_REVIEW_PROMPT,{"day":sub["day"],**data.model_dump()}) or deterministic_review(sub["day"],data)
    mode="fallback" if review.get("provisional") else "model"; score=int(review.get("total_score",0)); unlock=bool(review.get("unlock")) and not review.get("blockers")
    with db() as c:
        c.execute("INSERT OR REPLACE INTO submission_reviews(submission_id,review_json,model_mode,blocker) VALUES(?,?,?,?)",(submission_id,json.dumps(review,ensure_ascii=False),mode,int(bool(review.get("blockers")))))
        c.execute("UPDATE task_submissions SET score=?,status=? WHERE id=?",(score,"passed" if unlock else "needs_work",submission_id))
        if unlock:
            c.execute("UPDATE progress_records SET status='completed',score=?,updated_at=CURRENT_TIMESTAMP WHERE user_id=? AND day=?",(score,user["id"],sub["day"]))
            if sub["day"]<7: c.execute("UPDATE progress_records SET status='available' WHERE user_id=? AND day=? AND status='locked'",(user["id"],sub["day"]+1))
        c.execute("DELETE FROM evidence_atoms WHERE submission_id=?",(submission_id,))
        category_by_day={1:("user","task"),2:("mechanism","validation"),3:("decision","mechanism"),4:("constraint","mechanism"),5:("ownership","decision"),6:("result","validation"),7:("ownership","validation")}
        first_category,second_category=category_by_day.get(sub["day"],("ownership","validation"))
        atoms=[(first_category,data.implementation[:240],"high"),(second_category,data.test_result[:240],"high")]
        if data.repo_url: atoms.append(("mechanism",f"项目仓库：{data.repo_url}","medium"))
        for category,value,resume_value in atoms: c.execute("INSERT INTO evidence_atoms(user_id,submission_id,source_day,category,value,status,confidence,resume_value) VALUES(?,?,?,?,?,'user_stated',.65,?)",(user["id"],submission_id,sub["day"],category,value,resume_value))
    return {"submission_id":submission_id,"review":review,"model_mode":mode}
@app.get("/api/project/timeline")
def timeline(user=Depends(current_user)):
    with db() as c: rows=c.execute("SELECT s.day,s.id,s.score,s.status,s.repo_url,s.implementation,s.test_result,s.created_at FROM task_submissions s JOIN (SELECT day,MAX(id) id FROM task_submissions WHERE user_id=? GROUP BY day) x ON x.id=s.id ORDER BY s.day",(user["id"],)).fetchall()
    return {"items":[as_dict(x) for x in rows]}
@app.get("/api/evidence")
def evidence(user=Depends(current_user)):
    with db() as c: rows=c.execute("SELECT * FROM evidence_atoms WHERE user_id=? ORDER BY source_day,id",(user["id"],)).fetchall()
    return {"items":[as_dict(x) for x in rows]}
@app.post("/api/evidence/{evidence_id}/confirm")
def confirm_evidence(evidence_id:int,user=Depends(current_user)):
    with db() as c: cur=c.execute("UPDATE evidence_atoms SET confirmed=1 WHERE id=? AND user_id=?",(evidence_id,user["id"]))
    if not cur.rowcount: raise HTTPException(404,"证据不存在")
    return {"id":evidence_id,"confirmed":True}
@app.post("/api/resumes/draft")
def draft_resume(data:ResumeDraftIn,user=Depends(current_user)):
    with db() as c:
        completed=c.execute("SELECT COUNT(*) FROM progress_records WHERE user_id=? AND day BETWEEN 1 AND 6 AND status='completed'",(user["id"],)).fetchone()[0]
        if completed<6: raise HTTPException(403,"完成并通过 Day 1-6 后才能生成简历")
        ev=[as_dict(x) for x in c.execute("SELECT * FROM evidence_atoms WHERE user_id=? AND confirmed=1 AND status IN ('verified','user_stated')",(user["id"],)).fetchall()]
        if not ev: raise HTTPException(400,"请先确认至少一条项目证据")
        c.execute("INSERT OR REPLACE INTO resume_profiles(user_id,target_role,experience,city) VALUES(?,?,?,?)",(user["id"],data.target_role,data.experience,data.city))
    generated=try_model(DRAFT_PROMPT,{"target":data.model_dump(),"evidence":ev})
    if not generated:
        generated={"headline":data.target_role,"summary":"完成行业信息助手 Agent 从需求、检索、工具编排到评测交付的端到端开发。","project_bullets":[{"text":x["value"],"evidence_ids":[x["id"]]} for x in ev[:5]],"evidence_trace":[x["id"] for x in ev],"missing_facts":[],"risk_flags":[]}
    with db() as c:
        version=c.execute("SELECT COALESCE(MAX(version),0)+1 FROM resume_versions WHERE user_id=?",(user["id"],)).fetchone()[0]
        cur=c.execute("INSERT INTO resume_versions(user_id,version,content_json) VALUES(?,?,?)",(user["id"],version,json.dumps(generated,ensure_ascii=False)))
    return {"id":cur.lastrowid,"version":version,"content":generated}
@app.get("/api/resumes/latest")
def latest_resume(user=Depends(current_user)):
    with db() as c: row=c.execute("SELECT * FROM resume_versions WHERE user_id=? ORDER BY version DESC LIMIT 1",(user["id"],)).fetchone()
    if not row: return {"resume":None}
    x=as_dict(row); x["content"]=json.loads(x.pop("content_json")); return {"resume":x}
@app.post("/api/resumes/{resume_id}/review")
def review_resume(resume_id:int,user=Depends(current_user)):
    with db() as c: row=as_dict(c.execute("SELECT * FROM resume_versions WHERE id=? AND user_id=?",(resume_id,user["id"])).fetchone())
    if not row: raise HTTPException(404,"简历不存在")
    content=json.loads(row["content_json"]); report=try_model(REVIEW_PROMPT,content)
    names=["目标清晰度","岗位相关性","个人 ownership","技术深度","项目影响","指标可信度","结构质量","简洁度","前后一致性","面试可辩护性"]
    if not report: report={"dimensions":{name:{"score":7 if name not in ("项目影响","指标可信度") else 6,"deduction_reason":"仍需补充可验证结果","actionable_fix":"补充测试条件、样本和个人归因"} for name in names},"blocker":False}
    total=sum(int(x.get("score",0)) for x in report.get("dimensions",{}).values()); report["total_score"]=total
    with db() as c: c.execute("INSERT INTO resume_reviews(resume_version_id,total_score,blocker,report_json) VALUES(?,?,?,?)",(resume_id,total,int(bool(report.get("blocker"))),json.dumps(report,ensure_ascii=False)))
    return report
@app.post("/api/resumes/{resume_id}/revise")
def revise_resume(resume_id:int,data:ResumeReviseIn,user=Depends(current_user)):
    with db() as c:
        if not c.execute("SELECT 1 FROM resume_versions WHERE id=? AND user_id=?",(resume_id,user["id"])).fetchone(): raise HTTPException(404,"简历不存在")
        version=c.execute("SELECT COALESCE(MAX(version),0)+1 FROM resume_versions WHERE user_id=?",(user["id"],)).fetchone()[0]
        cur=c.execute("INSERT INTO resume_versions(user_id,version,content_json) VALUES(?,?,?)",(user["id"],version,json.dumps(data.content,ensure_ascii=False)))
    return {"id":cur.lastrowid,"version":version,"content":data.content}
@app.get("/api/resumes/{resume_id}/export")
def export_resume(resume_id:int,format:str="docx",user=Depends(current_user)):
    with db() as c:
        row=as_dict(c.execute("SELECT * FROM resume_versions WHERE id=? AND user_id=?",(resume_id,user["id"])).fetchone()); review=as_dict(c.execute("SELECT * FROM resume_reviews WHERE resume_version_id=? ORDER BY id DESC LIMIT 1",(resume_id,)).fetchone())
    if not row: raise HTTPException(404,"简历不存在")
    if review and review["blocker"]: raise HTTPException(409,"存在发布阻断项")
    content=json.loads(row["content_json"]); out=DATA_DIR/"exports"; out.mkdir(exist_ok=True)
    if format=="docx":
        try:
            from docx import Document
            path=out/f"resume-{resume_id}.docx"; d=Document(); d.add_heading(content.get("headline","技术简历"),0); d.add_paragraph(content.get("summary","")); d.add_heading("项目经历",1)
            for bullet in content.get("project_bullets",[]): d.add_paragraph(bullet.get("text",str(bullet)),style="List Bullet")
            d.save(path)
        except ImportError as exc: raise HTTPException(503,"缺少 DOCX 导出依赖") from exc
    elif format=="pdf":
        try:
            from reportlab.pdfgen.canvas import Canvas
            from reportlab.pdfbase import pdfmetrics
            from reportlab.pdfbase.cidfonts import UnicodeCIDFont
            pdfmetrics.registerFont(UnicodeCIDFont("STSong-Light"))
            path=out/f"resume-{resume_id}.pdf"; canvas=Canvas(str(path)); canvas.setFont("STSong-Light",16); canvas.drawString(50,800,content.get("headline","Agent Developer")); canvas.setFont("STSong-Light",10); y=775
            canvas.drawString(50,y,content.get("summary","")[:75]); y-=28
            for bullet in content.get("project_bullets",[]):
                text=bullet.get("text","")
                for start in range(0,len(text),70): canvas.drawString(55,y,("• " if start==0 else "  ")+text[start:start+70]); y-=17
            canvas.save()
        except ImportError as exc: raise HTTPException(503,"缺少 PDF 导出依赖") from exc
    else: raise HTTPException(400,"format 必须是 pdf 或 docx")
    return FileResponse(path,filename=path.name)

# ---------------- Public resume endpoints (no auth / no course gate) ----------------
class _PublicProject(BaseModel):
    title: str = ""
    description: str = ""
class PublicDraftIn(BaseModel):
    target_role: str = "AI 应用工程师"
    experience: str = ""
    city: str = ""
    projects: list[_PublicProject] = []
class PublicReviewIn(BaseModel):
    content: dict[str, Any]
class PublicExportIn(BaseModel):
    content: dict[str, Any]

class PublicOptimizeIn(BaseModel):
    resume_text: str = ""
    target_role: str = "AI 应用工程师"

_REVIEW_DIMS = ["目标清晰度","岗位相关性","个人 ownership","技术深度","项目影响","指标可信度","结构质量","简洁度","前后一致性","面试可辩护性"]

@app.post("/api/resume/public/draft")
def public_draft(data: PublicDraftIn):
    evidence = [{"title": p.title, "value": p.description, "source": "user_provided"} for p in data.projects if (p.title.strip() or p.description.strip())]
    generated = try_model(DRAFT_PROMPT, {"target": {"target_role": data.target_role, "experience": data.experience, "city": data.city}, "evidence": evidence})
    if not generated:
        return {"content": None, "model_mode": "fallback", "detail": LAST_MODEL_ERROR or "未配置模型 Key，已降级为本地骨架"}
    return {"content": generated, "model_mode": "live"}

@app.post("/api/resume/public/review")
def public_review(data: PublicReviewIn):
    report = try_model(REVIEW_PROMPT, data.content or {})
    if not report:
        report = {"dimensions": {n: {"score": 0, "deduction_reason": "模型不可用", "actionable_fix": "请用页面下方 40 分质量评分卡逐维度自评"} for n in _REVIEW_DIMS}, "blocker": False, "model_mode": "fallback"}
    else:
        report["model_mode"] = "live"
    report["total_score"] = sum(int(x.get("score", 0)) for x in report.get("dimensions", {}).values())
    return report

@app.post("/api/resume/public/export")
def public_export(format: str = "docx", data: PublicExportIn = None):
    content = (data.content if data and data.content else {}) or {}
    out = DATA_DIR / "exports"; out.mkdir(exist_ok=True)
    fname = f"resume-public.{format}"; path = out / fname
    if format == "docx":
        try:
            from docx import Document
            d = Document(); d.add_heading(content.get("headline", "技术简历"), 0); d.add_paragraph(content.get("summary", "")); d.add_heading("项目经历", 1)
            for bullet in content.get("project_bullets", []):
                text = bullet.get("text", str(bullet)) if isinstance(bullet, dict) else str(bullet)
                d.add_paragraph(text, style="List Bullet")
            if content.get("missing_facts"):
                d.add_heading("待补充事实", 1)
                for f in content["missing_facts"]: d.add_paragraph(str(f), style="List Bullet")
            if content.get("risk_flags"):
                d.add_heading("风险提示", 1)
                for r in content["risk_flags"]: d.add_paragraph(str(r), style="List Bullet")
            d.save(path)
        except ImportError as exc: raise HTTPException(503, "缺少 DOCX 导出依赖") from exc
    elif format == "pdf":
        try:
            from reportlab.pdfgen.canvas import Canvas
            from reportlab.pdfbase import pdfmetrics
            from reportlab.pdfbase.cidfonts import UnicodeCIDFont
            pdfmetrics.registerFont(UnicodeCIDFont("STSong-Light"))
            canvas = Canvas(str(path)); canvas.setFont("STSong-Light", 16); canvas.drawString(50, 800, content.get("headline", "技术简历")); canvas.setFont("STSong-Light", 10); y = 775
            summary = content.get("summary", "")
            for start in range(0, len(summary), 70): canvas.drawString(50, y, summary[start:start+70]); y -= 17
            y -= 14
            for bullet in content.get("project_bullets", []):
                text = bullet.get("text", str(bullet)) if isinstance(bullet, dict) else str(bullet)
                for start in range(0, len(text), 70):
                    canvas.drawString(55, y, ("• " if start == 0 else "  ") + text[start:start+70]); y -= 17
                    if y < 50: canvas.showPage(); y = 800
            canvas.save()
        except ImportError as exc: raise HTTPException(503, "缺少 PDF 导出依赖") from exc
    else:
        raise HTTPException(400, "format 必须是 pdf 或 docx")
    return FileResponse(path, filename=fname)

@app.post("/api/resume/public/optimize")
def public_optimize(data: PublicOptimizeIn):
    """经过 AI-resume-assistant（write-impactful-tech-resume）教练函数：优化已有简历，并给出修改点与审查意见。"""
    if not data.resume_text.strip():
        raise HTTPException(400, "请粘贴现有简历文本")
    result = try_model(OPTIMIZE_PROMPT, {"resume_text": data.resume_text, "target_role": data.target_role})
    if not result:
        return {
            "improved_resume": data.resume_text,
            "modifications": [],
            "review": {
                "dimensions": {n: {"score": 0, "actionable_fix": "模型不可用，请用页面下方 40 分质量评分卡逐维度自评"} for n in _REVIEW_DIMS},
                "blocker": False,
                "model_mode": "fallback",
            },
            "model_mode": "fallback",
            "detail": LAST_MODEL_ERROR or "模型不可用，已原样返回",
        }
    improved = result.get("improved_resume") or data.resume_text
    modifications = result.get("modifications") or []
    review = result.get("review") or {}
    review["model_mode"] = "live"
    review["total_score"] = sum(int(x.get("score", 0)) for x in review.get("dimensions", {}).values())
    if "blocker" not in review:
        review["blocker"] = False
    return {"improved_resume": improved, "modifications": modifications, "review": review, "model_mode": "live"}

@app.get("/api/prompts")
def prompts(user=Depends(current_user)): return PROMPTS

from fastapi import APIRouter, HTTPException, Depends, UploadFile, File
from pydantic import BaseModel
from typing import List, Optional
from core.llm import LLMClient
from core.sentiment import analyze_sentiment, supportive_hint
from core.db import get_db
from core.models import ChatMessage, Session, Note
from sqlalchemy.orm import Session
from core.transcribe import transcribe_file
import tempfile
import shutil
from core.config import settings
from core.rag import rag_index

router = APIRouter()
llm_client = LLMClient()

class Message(BaseModel):
    role: str
    content: str

class ChatRequest(BaseModel):
    messages: List[Message]
    context: Optional[str] = None
    session_id: Optional[str] = "default"

class ChatResponse(BaseModel):
    response: str

@router.post("/chat", response_model=ChatResponse)
async def chat(request: ChatRequest, db: Session = Depends(get_db)):
    try:
        last_user = next((m for m in reversed(request.messages) if m.role == "user"), None)
        ctx = request.context
        if not ctx and last_user:
            ctx = rag_index.build_context(last_user.content)
        response_text = llm_client.generate_response(request.messages, context=ctx)
        if last_user:
            score = analyze_sentiment(last_user.content)
            hint = supportive_hint(score)
            if hint:
                response_text = f"{hint}\n\n{response_text}"

        # Buddy follow-up question
        def follow_up(msg: str) -> str:
            m = msg.lower()
            if "error" in m or "traceback" in m:
                return "What is the exact error message and on which line does it occur?"
            if "function" in m or "method" in m:
                return "What inputs and outputs should the function handle, including edge cases?"
            if "time" in m or "complexity" in m:
                return "Can you estimate the time and space complexity of your approach?"
            return "What would be your next step to validate the solution (test case or print debug)?"

        if last_user:
            response_text = f"{response_text}\n\nFollow-up: {follow_up(last_user.content)}"

        # Persist messages
        for m in request.messages:
            db.add(ChatMessage(role=m.role, content=m.content, session_id=request.session_id or "default"))
        db.add(ChatMessage(role="assistant", content=response_text, session_id=request.session_id or "default"))
        db.commit()
        return ChatResponse(response=response_text)
    except ConnectionError as e:
        raise HTTPException(status_code=503, detail=str(e))
    except TimeoutError as e:
        raise HTTPException(status_code=504, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@router.get("/history")
async def get_history(limit: int = 50, session_id: Optional[str] = None, db: Session = Depends(get_db)):
    q = db.query(ChatMessage)
    if session_id:
        q = q.filter(ChatMessage.session_id == session_id)
    items = q.order_by(ChatMessage.id.desc()).limit(limit).all()
    return {"history": [{"role": i.role, "content": i.content, "created_at": i.created_at.isoformat() if i.created_at else None} for i in reversed(items)]}

@router.post("/transcribe")
async def transcribe(audio: UploadFile = File(...)):
    try:
        with tempfile.NamedTemporaryFile(delete=False, suffix=f"-{audio.filename}") as tmp:
            shutil.copyfileobj(audio.file, tmp)
            tmp_path = tmp.name
        text, prob = transcribe_file(tmp_path)
        return {"text": text, "confidence": prob}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

class SettingsRequest(BaseModel):
    skill_level: Optional[str] = None  # beginner | intermediate | advanced
    language_pref: Optional[str] = None  # auto | en | hi

@router.get("/settings")
async def get_settings():
    return {"skill_level": settings.SKILL_LEVEL, "language_pref": settings.LANGUAGE_PREF}

@router.post("/settings")
async def update_settings(req: SettingsRequest):
    if req.skill_level:
        settings.SKILL_LEVEL = req.skill_level
    if req.language_pref:
        settings.LANGUAGE_PREF = req.language_pref
    return {"skill_level": settings.SKILL_LEVEL, "language_pref": settings.LANGUAGE_PREF}

class IngestRequest(BaseModel):
    dir_path: str
    exts: Optional[List[str]] = None

@router.post("/rag/ingest")
async def rag_ingest(req: IngestRequest):
    if not req.dir_path or not req.dir_path.startswith("/"):
        raise HTTPException(status_code=400, detail="dir_path must be an absolute path")
    exts = tuple(req.exts) if req.exts else (".md", ".txt")
    rag_index.clear()
    count = rag_index.ingest_dir(req.dir_path, exts)
    return {"ingested": count}

@router.get("/rag/search")
async def rag_search(q: str, k: int = 3):
    return {"results": rag_index.search(q, k)}
class TerminalRunRequest(BaseModel):
    cmd: str
    args: Optional[List[str]] = []
    cwd: Optional[str] = None

@router.post("/terminal/run")
async def terminal_run(req: TerminalRunRequest):
    import subprocess, shlex, os
    ALLOWED = {"npm", "python3", "pip", "git", "ls", "pwd"}
    if req.cmd not in ALLOWED:
        raise HTTPException(status_code=400, detail="Command not allowed")
    cwd = req.cwd or os.getcwd()
    if not os.path.isabs(cwd) or not os.path.isdir(cwd):
        raise HTTPException(status_code=400, detail="Invalid cwd")
    cmdline = [req.cmd] + (req.args or [])
    try:
        proc = subprocess.run(cmdline, cwd=cwd, capture_output=True, text=True, timeout=30)
        return {"code": proc.returncode, "stdout": proc.stdout, "stderr": proc.stderr}
    except subprocess.TimeoutExpired:
        raise HTTPException(status_code=504, detail="Command timed out")
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

class FileReadRequest(BaseModel):
    path: str
    offset: Optional[int] = 0
    limit: Optional[int] = 10000

@router.post("/files/read")
async def files_read(req: FileReadRequest):
    import os
    if not os.path.isabs(req.path) or not os.path.isfile(req.path):
        raise HTTPException(status_code=400, detail="Invalid path")
    try:
        with open(req.path, "r", encoding="utf-8", errors="ignore") as fh:
            data = fh.read()
        start = max(0, req.offset or 0)
        end = start + max(0, req.limit or 10000)
        return {"content": data[start:end]}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@router.get("/files/list")
async def files_list(path: str):
    import os
    if not os.path.isabs(path) or not os.path.isdir(path):
        raise HTTPException(status_code=400, detail="Invalid path")
    try:
        items = os.listdir(path)
        return {"items": items}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

class SessionCreateRequest(BaseModel):
    name: str

@router.post("/sessions")
async def create_session(req: SessionCreateRequest, db: Session = Depends(get_db)):
    s = Session(name=req.name)
    db.add(s)
    db.commit()
    db.refresh(s)
    return {"id": s.id, "name": s.name}

@router.get("/sessions")
async def list_sessions(db: Session = Depends(get_db)):
    items = db.query(Session).order_by(Session.id.desc()).all()
    return {"sessions": [{"id": i.id, "name": i.name, "created_at": i.created_at.isoformat() if i.created_at else None} for i in items]}

class NoteRequest(BaseModel):
    title: str
    content: str

@router.post("/memory/notes")
async def add_note(req: NoteRequest, db: Session = Depends(get_db)):
    n = Note(title=req.title, content=req.content)
    db.add(n)
    db.commit()
    db.refresh(n)
    try:
        rag_index.add_text(req.title, req.content)
    except Exception:
        pass
    return {"id": n.id}

@router.get("/memory/notes")
async def list_notes(db: Session = Depends(get_db)):
    items = db.query(Note).order_by(Note.id.desc()).all()
    return {"notes": [{"id": i.id, "title": i.title, "content": i.content, "created_at": i.created_at.isoformat() if i.created_at else None} for i in items]}

@router.get("/backup/export")
async def backup_export(db: Session = Depends(get_db)):
    sessions = db.query(Session).all()
    notes = db.query(Note).all()
    messages = db.query(ChatMessage).all()
    return {
        "sessions": [{"id": s.id, "name": s.name, "created_at": s.created_at.isoformat() if s.created_at else None} for s in sessions],
        "notes": [{"id": n.id, "title": n.title, "content": n.content, "created_at": n.created_at.isoformat() if n.created_at else None} for n in notes],
        "messages": [{"id": m.id, "role": m.role, "content": m.content, "session_id": m.session_id, "created_at": m.created_at.isoformat() if m.created_at else None} for m in messages],
    }

class BackupImportRequest(BaseModel):
    sessions: Optional[List[Dict[str, str]]] = None
    notes: Optional[List[Dict[str, str]]] = None
    messages: Optional[List[Dict[str, str]]] = None

@router.post("/backup/import")
async def backup_import(req: BackupImportRequest, db: Session = Depends(get_db)):
    try:
        if req.sessions:
            for s in req.sessions:
                name = s.get("name")
                if not name:
                    continue
                exists = db.query(Session).filter(Session.name == name).first()
                if not exists:
                    db.add(Session(name=name))
        if req.notes:
            for n in req.notes:
                title = n.get("title")
                content = n.get("content")
                if title and content:
                    note = Note(title=title, content=content)
                    db.add(note)
                    try:
                        rag_index.add_text(title, content)
                    except Exception:
                        pass
        if req.messages:
            for m in req.messages:
                role = m.get("role")
                content = m.get("content")
                session_id = m.get("session_id") or "default"
                if role and content:
                    db.add(ChatMessage(role=role, content=content, session_id=session_id))
        db.commit()
        return {"status": "ok"}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

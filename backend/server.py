from fastapi import FastAPI, APIRouter, HTTPException, Header, Request
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
import uuid
import httpx
from pathlib import Path
from pydantic import BaseModel, Field
from typing import List, Optional, Literal
from datetime import datetime, timezone, timedelta


ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

app = FastAPI()
api_router = APIRouter(prefix="/api")


# ==================== MODELS ====================
class User(BaseModel):
    user_id: str
    email: str
    name: str
    picture: Optional[str] = None
    created_at: datetime


class SessionExchangeRequest(BaseModel):
    session_id: str


class Job(BaseModel):
    id: str = Field(default_factory=lambda: f"job_{uuid.uuid4().hex[:12]}")
    user_id: str
    title: str
    client_name: Optional[str] = ""
    description: Optional[str] = ""
    status: Literal["pending", "in_progress", "completed"] = "pending"
    filament_id: Optional[str] = None
    filament_grams: float = 0.0
    print_hours: float = 0.0
    failure_rate: float = 0.0
    extra_cost: float = 0.0
    custom_price: Optional[float] = None
    total_price: float = 0.0
    notes: Optional[str] = ""
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    updated_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))


class JobCreate(BaseModel):
    title: str
    client_name: Optional[str] = ""
    description: Optional[str] = ""
    status: Literal["pending", "in_progress", "completed"] = "pending"
    filament_id: Optional[str] = None
    filament_grams: float = 0.0
    print_hours: float = 0.0
    failure_rate: float = 0.0
    extra_cost: float = 0.0
    custom_price: Optional[float] = None
    notes: Optional[str] = ""


class JobUpdate(BaseModel):
    title: Optional[str] = None
    client_name: Optional[str] = None
    description: Optional[str] = None
    status: Optional[Literal["pending", "in_progress", "completed"]] = None
    filament_id: Optional[str] = None
    filament_grams: Optional[float] = None
    print_hours: Optional[float] = None
    failure_rate: Optional[float] = None
    extra_cost: Optional[float] = None
    custom_price: Optional[float] = None
    notes: Optional[str] = None


class Filament(BaseModel):
    id: str = Field(default_factory=lambda: f"fil_{uuid.uuid4().hex[:12]}")
    user_id: str
    name: str
    material: str  # PLA, PETG, ABS, TPU, etc.
    color: str
    color_hex: str = "#00FFCC"
    total_grams: float = 1000.0
    remaining_grams: float = 1000.0
    cost_per_kg: float = 0.0
    notes: Optional[str] = ""
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))


class FilamentCreate(BaseModel):
    name: str
    material: str
    color: str
    color_hex: str = "#00FFCC"
    total_grams: float = 1000.0
    remaining_grams: Optional[float] = None
    cost_per_kg: float = 0.0
    notes: Optional[str] = ""


class FilamentUpdate(BaseModel):
    name: Optional[str] = None
    material: Optional[str] = None
    color: Optional[str] = None
    color_hex: Optional[str] = None
    total_grams: Optional[float] = None
    remaining_grams: Optional[float] = None
    cost_per_kg: Optional[float] = None
    notes: Optional[str] = None


class Settings(BaseModel):
    user_id: str
    business_name: str = "Mi Negocio 3D"
    business_phone: str = ""
    business_email: str = ""
    business_address: str = ""
    logo_base64: Optional[str] = None
    currency: str = "MXN"
    currency_symbol: str = "$"
    hourly_rate: float = 30.0  # cost per hour of printing
    profit_margin: float = 30.0  # %
    energy_cost: float = 5.0  # per hour extra
    accent_color: str = "#00FFCC"
    secondary_accent: str = "#FF007F"
    whatsapp_number: str = ""
    receipt_footer: str = "¡Gracias por tu compra!"


class SettingsUpdate(BaseModel):
    business_name: Optional[str] = None
    business_phone: Optional[str] = None
    business_email: Optional[str] = None
    business_address: Optional[str] = None
    logo_base64: Optional[str] = None
    currency: Optional[str] = None
    currency_symbol: Optional[str] = None
    hourly_rate: Optional[float] = None
    profit_margin: Optional[float] = None
    energy_cost: Optional[float] = None
    accent_color: Optional[str] = None
    secondary_accent: Optional[str] = None
    whatsapp_number: Optional[str] = None
    receipt_footer: Optional[str] = None


# ==================== AUTH HELPERS ====================
async def get_current_user(authorization: Optional[str] = Header(None)) -> User:
    if not authorization:
        raise HTTPException(status_code=401, detail="No autorizado")
    if authorization.lower().startswith("bearer "):
        token = authorization[7:].strip()
    else:
        token = authorization.strip()
    if not token:
        raise HTTPException(status_code=401, detail="Token vacío")

    session = await db.user_sessions.find_one({"session_token": token}, {"_id": 0})
    if not session:
        raise HTTPException(status_code=401, detail="Sesión inválida")

    expires_at = session.get("expires_at")
    if isinstance(expires_at, str):
        expires_at = datetime.fromisoformat(expires_at)
    if expires_at and expires_at.tzinfo is None:
        expires_at = expires_at.replace(tzinfo=timezone.utc)
    if expires_at and expires_at < datetime.now(timezone.utc):
        raise HTTPException(status_code=401, detail="Sesión expirada")

    user_doc = await db.users.find_one({"user_id": session["user_id"]}, {"_id": 0})
    if not user_doc:
        raise HTTPException(status_code=401, detail="Usuario no encontrado")
    return User(**user_doc)


async def ensure_settings(user_id: str) -> Settings:
    doc = await db.settings.find_one({"user_id": user_id}, {"_id": 0})
    if not doc:
        s = Settings(user_id=user_id)
        await db.settings.insert_one(s.model_dump())
        return s
    return Settings(**doc)


# ==================== AUTH ROUTES ====================
@api_router.post("/auth/google/session")
async def exchange_session(payload: SessionExchangeRequest):
    """Exchange Emergent session_id for our session_token."""
    try:
        async with httpx.AsyncClient(timeout=15.0) as http:
            r = await http.get(
                "https://demobackend.emergentagent.com/auth/v1/env/oauth/session-data",
                headers={"X-Session-ID": payload.session_id},
            )
        if r.status_code != 200:
            raise HTTPException(status_code=401, detail="Session ID inválido")
        data = r.json()
    except HTTPException:
        raise
    except Exception as e:
        logger.exception("Auth exchange failed")
        raise HTTPException(status_code=500, detail=f"Error de autenticación: {e}")

    email = data["email"]
    name = data.get("name", email)
    picture = data.get("picture")
    session_token = data["session_token"]

    existing = await db.users.find_one({"email": email}, {"_id": 0})
    if existing:
        user_id = existing["user_id"]
        await db.users.update_one(
            {"user_id": user_id},
            {"$set": {"name": name, "picture": picture}},
        )
    else:
        user_id = f"user_{uuid.uuid4().hex[:12]}"
        await db.users.insert_one(
            {
                "user_id": user_id,
                "email": email,
                "name": name,
                "picture": picture,
                "created_at": datetime.now(timezone.utc),
            }
        )

    await db.user_sessions.insert_one(
        {
            "user_id": user_id,
            "session_token": session_token,
            "expires_at": datetime.now(timezone.utc) + timedelta(days=7),
            "created_at": datetime.now(timezone.utc),
        }
    )
    await ensure_settings(user_id)

    user_doc = await db.users.find_one({"user_id": user_id}, {"_id": 0})
    return {"session_token": session_token, "user": user_doc}


@api_router.get("/auth/me")
async def me(authorization: Optional[str] = Header(None)):
    user = await get_current_user(authorization)
    return user.model_dump()


@api_router.post("/auth/logout")
async def logout(authorization: Optional[str] = Header(None)):
    if authorization:
        token = authorization[7:].strip() if authorization.lower().startswith("bearer ") else authorization
        await db.user_sessions.delete_one({"session_token": token})
    return {"ok": True}


# ==================== JOBS ROUTES ====================
def _calc_total(job_data: dict, settings: Settings, filament: Optional[dict]) -> float:
    if job_data.get("custom_price") is not None and job_data.get("custom_price") > 0:
        return float(job_data["custom_price"])
    grams = float(job_data.get("filament_grams", 0))
    hours = float(job_data.get("print_hours", 0))
    failure = float(job_data.get("failure_rate", 0)) / 100.0
    extra = float(job_data.get("extra_cost", 0))
    cost_per_kg = float(filament["cost_per_kg"]) if filament else 0.0
    material_cost = (grams / 1000.0) * cost_per_kg
    time_cost = hours * settings.hourly_rate
    energy_cost = hours * settings.energy_cost
    base = material_cost + time_cost + energy_cost + extra
    base *= 1 + failure
    total = base * (1 + settings.profit_margin / 100.0)
    return round(total, 2)


@api_router.get("/jobs")
async def list_jobs(authorization: Optional[str] = Header(None), status: Optional[str] = None):
    user = await get_current_user(authorization)
    q: dict = {"user_id": user.user_id}
    if status:
        q["status"] = status
    docs = await db.jobs.find(q, {"_id": 0}).sort("created_at", -1).to_list(1000)
    return docs


@api_router.post("/jobs")
async def create_job(payload: JobCreate, authorization: Optional[str] = Header(None)):
    user = await get_current_user(authorization)
    settings = await ensure_settings(user.user_id)
    filament = None
    if payload.filament_id:
        filament = await db.filaments.find_one(
            {"id": payload.filament_id, "user_id": user.user_id}, {"_id": 0}
        )
    job = Job(user_id=user.user_id, **payload.model_dump())
    job.total_price = _calc_total(job.model_dump(), settings, filament)
    await db.jobs.insert_one(job.model_dump())
    return job.model_dump()


@api_router.get("/jobs/{job_id}")
async def get_job(job_id: str, authorization: Optional[str] = Header(None)):
    user = await get_current_user(authorization)
    doc = await db.jobs.find_one({"id": job_id, "user_id": user.user_id}, {"_id": 0})
    if not doc:
        raise HTTPException(status_code=404, detail="Trabajo no encontrado")
    return doc


@api_router.put("/jobs/{job_id}")
async def update_job(
    job_id: str, payload: JobUpdate, authorization: Optional[str] = Header(None)
):
    user = await get_current_user(authorization)
    existing = await db.jobs.find_one({"id": job_id, "user_id": user.user_id}, {"_id": 0})
    if not existing:
        raise HTTPException(status_code=404, detail="Trabajo no encontrado")
    settings = await ensure_settings(user.user_id)

    update_data = {k: v for k, v in payload.model_dump().items() if v is not None}
    merged = {**existing, **update_data}

    filament = None
    if merged.get("filament_id"):
        filament = await db.filaments.find_one(
            {"id": merged["filament_id"], "user_id": user.user_id}, {"_id": 0}
        )

    merged["total_price"] = _calc_total(merged, settings, filament)
    merged["updated_at"] = datetime.now(timezone.utc)

    # Auto-deduct filament when status changes to completed
    if (
        update_data.get("status") == "completed"
        and existing.get("status") != "completed"
        and merged.get("filament_id")
        and merged.get("filament_grams", 0) > 0
    ):
        await db.filaments.update_one(
            {"id": merged["filament_id"], "user_id": user.user_id},
            {"$inc": {"remaining_grams": -float(merged["filament_grams"])}},
        )

    await db.jobs.update_one(
        {"id": job_id, "user_id": user.user_id}, {"$set": merged}
    )
    fresh = await db.jobs.find_one({"id": job_id, "user_id": user.user_id}, {"_id": 0})
    return fresh


@api_router.delete("/jobs/{job_id}")
async def delete_job(job_id: str, authorization: Optional[str] = Header(None)):
    user = await get_current_user(authorization)
    res = await db.jobs.delete_one({"id": job_id, "user_id": user.user_id})
    if res.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Trabajo no encontrado")
    return {"ok": True}


# ==================== FILAMENTS ROUTES ====================
@api_router.get("/filaments")
async def list_filaments(authorization: Optional[str] = Header(None)):
    user = await get_current_user(authorization)
    docs = await db.filaments.find({"user_id": user.user_id}, {"_id": 0}).sort(
        "created_at", -1
    ).to_list(1000)
    return docs


@api_router.post("/filaments")
async def create_filament(
    payload: FilamentCreate, authorization: Optional[str] = Header(None)
):
    user = await get_current_user(authorization)
    data = payload.model_dump()
    if data.get("remaining_grams") is None:
        data["remaining_grams"] = data["total_grams"]
    f = Filament(user_id=user.user_id, **data)
    await db.filaments.insert_one(f.model_dump())
    return f.model_dump()


@api_router.put("/filaments/{filament_id}")
async def update_filament(
    filament_id: str,
    payload: FilamentUpdate,
    authorization: Optional[str] = Header(None),
):
    user = await get_current_user(authorization)
    existing = await db.filaments.find_one(
        {"id": filament_id, "user_id": user.user_id}, {"_id": 0}
    )
    if not existing:
        raise HTTPException(status_code=404, detail="Filamento no encontrado")
    update_data = {k: v for k, v in payload.model_dump().items() if v is not None}
    await db.filaments.update_one(
        {"id": filament_id, "user_id": user.user_id}, {"$set": update_data}
    )
    fresh = await db.filaments.find_one(
        {"id": filament_id, "user_id": user.user_id}, {"_id": 0}
    )
    return fresh


@api_router.delete("/filaments/{filament_id}")
async def delete_filament(filament_id: str, authorization: Optional[str] = Header(None)):
    user = await get_current_user(authorization)
    res = await db.filaments.delete_one({"id": filament_id, "user_id": user.user_id})
    if res.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Filamento no encontrado")
    return {"ok": True}


# ==================== SETTINGS ROUTES ====================
@api_router.get("/settings")
async def get_settings(authorization: Optional[str] = Header(None)):
    user = await get_current_user(authorization)
    s = await ensure_settings(user.user_id)
    return s.model_dump()


@api_router.put("/settings")
async def update_settings(
    payload: SettingsUpdate, authorization: Optional[str] = Header(None)
):
    user = await get_current_user(authorization)
    await ensure_settings(user.user_id)
    update_data = {k: v for k, v in payload.model_dump().items() if v is not None}
    await db.settings.update_one(
        {"user_id": user.user_id}, {"$set": update_data}
    )
    fresh = await db.settings.find_one({"user_id": user.user_id}, {"_id": 0})
    return fresh


# ==================== DASHBOARD ====================
@api_router.get("/dashboard/summary")
async def dashboard_summary(authorization: Optional[str] = Header(None)):
    user = await get_current_user(authorization)
    pipeline_jobs = await db.jobs.find(
        {"user_id": user.user_id},
        {"_id": 0, "id": 1, "status": 1, "total_price": 1, "created_at": 1,
         "title": 1, "client_name": 1, "filament_grams": 1, "print_hours": 1},
    ).to_list(2000)
    filaments = await db.filaments.find(
        {"user_id": user.user_id},
        {"_id": 0, "id": 1, "remaining_grams": 1, "total_grams": 1,
         "name": 1, "material": 1, "color": 1, "color_hex": 1},
    ).to_list(1000)

    pending = [j for j in pipeline_jobs if j["status"] == "pending"]
    in_progress = [j for j in pipeline_jobs if j["status"] == "in_progress"]
    completed = [j for j in pipeline_jobs if j["status"] == "completed"]
    revenue = sum(j.get("total_price", 0) for j in completed)
    pending_revenue = sum(j.get("total_price", 0) for j in pending + in_progress)
    filament_total = sum(f.get("remaining_grams", 0) for f in filaments)

    recent = sorted(pipeline_jobs, key=lambda x: x.get("created_at", ""), reverse=True)[:5]

    low_filaments = [
        f
        for f in filaments
        if f.get("total_grams", 0) > 0
        and (f.get("remaining_grams", 0) / f.get("total_grams", 1)) < 0.2
    ]

    return {
        "counts": {
            "pending": len(pending),
            "in_progress": len(in_progress),
            "completed": len(completed),
            "total_jobs": len(pipeline_jobs),
            "filament_spools": len(filaments),
        },
        "revenue": round(revenue, 2),
        "pending_revenue": round(pending_revenue, 2),
        "filament_remaining_grams": round(filament_total, 2),
        "recent_jobs": recent,
        "low_filaments": low_filaments,
    }


# ==================== RECEIPT ====================
@api_router.get("/jobs/{job_id}/receipt")
async def get_receipt(job_id: str, authorization: Optional[str] = Header(None)):
    user = await get_current_user(authorization)
    job = await db.jobs.find_one({"id": job_id, "user_id": user.user_id}, {"_id": 0})
    if not job:
        raise HTTPException(status_code=404, detail="Trabajo no encontrado")
    settings = await ensure_settings(user.user_id)
    filament = None
    if job.get("filament_id"):
        filament = await db.filaments.find_one(
            {"id": job["filament_id"], "user_id": user.user_id}, {"_id": 0}
        )

    sym = settings.currency_symbol
    lines = []
    lines.append(f"*🧾 RECIBO — {settings.business_name}*")
    lines.append("━━━━━━━━━━━━━━━━━━━━")
    if settings.business_phone:
        lines.append(f"📞 {settings.business_phone}")
    if settings.business_email:
        lines.append(f"✉️ {settings.business_email}")
    lines.append("")
    lines.append(f"*Trabajo:* {job['title']}")
    if job.get("client_name"):
        lines.append(f"*Cliente:* {job['client_name']}")
    if job.get("description"):
        lines.append(f"*Descripción:* {job['description']}")
    lines.append("")
    lines.append("*Detalle:*")
    if filament:
        lines.append(f"  • Material: {filament['material']} {filament['color']}")
    if job.get("filament_grams", 0):
        lines.append(f"  • Filamento usado: {job['filament_grams']} g")
    if job.get("print_hours", 0):
        lines.append(f"  • Tiempo de impresión: {job['print_hours']} h")
    if job.get("failure_rate", 0):
        lines.append(f"  • Tasa de fallo: {job['failure_rate']}%")
    if job.get("extra_cost", 0):
        lines.append(f"  • Cargos extra: {sym}{job['extra_cost']:.2f}")
    lines.append("")
    lines.append(f"*TOTAL:* {sym}{job.get('total_price', 0):.2f} {settings.currency}")
    lines.append("")
    fecha = datetime.now(timezone.utc).strftime("%d/%m/%Y")
    lines.append(f"📅 Fecha: {fecha}")
    lines.append(f"🆔 Folio: {job['id']}")
    if settings.receipt_footer:
        lines.append("")
        lines.append(f"_{settings.receipt_footer}_")

    receipt_text = "\n".join(lines)
    return {
        "text": receipt_text,
        "whatsapp_number": settings.whatsapp_number,
        "total": job.get("total_price", 0),
        "currency_symbol": sym,
    }


# ==================== ROOT ====================
@api_router.get("/")
async def root():
    return {"message": "MakerHub 3D API", "status": "ok"}


app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s - %(name)s - %(levelname)s - %(message)s",
)
logger = logging.getLogger(__name__)


@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()

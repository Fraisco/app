from fastapi import FastAPI, APIRouter, Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field, ConfigDict, EmailStr
from typing import List, Optional, Literal, Any, Dict
import uuid
from datetime import datetime, timezone, timedelta
from passlib.context import CryptContext
from jose import jwt, JWTError


ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / ".env")

# MongoDB connection (do not hardcode; use env)
mongo_url = os.environ["MONGO_URL"]
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ["DB_NAME"]]

# App
app = FastAPI()
api_router = APIRouter(prefix="/api")

# Security
pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")
security = HTTPBearer(auto_error=False)
JWT_SECRET = os.environ.get("JWT_SECRET", "dev-secret-change-me")
JWT_ALG = os.environ.get("JWT_ALG", "HS256")
JWT_EXPIRES_MIN = int(os.environ.get("JWT_EXPIRES_MIN", "60"))


def now_utc() -> datetime:
    return datetime.now(timezone.utc)


def gen_id() -> str:
    return str(uuid.uuid4())


def hash_password(password: str) -> str:
    return pwd_context.hash(password)


def verify_password(password: str, password_hash: str) -> bool:
    return pwd_context.verify(password, password_hash)


def create_access_token(subject: str) -> str:
    expire = now_utc() + timedelta(minutes=JWT_EXPIRES_MIN)
    payload = {"sub": subject, "exp": expire}
    return jwt.encode(payload, JWT_SECRET, algorithm=JWT_ALG)


async def ensure_indexes() -> None:
    # Unique email
    await db.users.create_index("email", unique=True)
    # Cards: unique per user
    await db.cards.create_index([("user_id", 1), ("card_number", 1)], unique=True)
    # Lookups
    await db.topups.create_index([("user_id", 1), ("created_at", -1)])
    await db.ledger_entries.create_index([("user_id", 1), ("card_id", 1), ("created_at", -1)])
    await db.pse_transactions.create_index([("user_id", 1), ("created_at", -1)])


# ----------------------------
# Models
# ----------------------------
class APIMessage(BaseModel):
    message: str


class UserPublic(BaseModel):
    model_config = ConfigDict(extra="ignore")

    id: str
    email: EmailStr
    full_name: str
    created_at: datetime


class UserInDB(UserPublic):
    password_hash: str


class RegisterIn(BaseModel):
    email: EmailStr
    password: str = Field(min_length=8, max_length=72)
    full_name: str = Field(min_length=2, max_length=80)
    accept_privacy: bool = True


class LoginIn(BaseModel):
    email: EmailStr
    password: str


class AuthTokenOut(BaseModel):
    access_token: str
    token_type: Literal["bearer"] = "bearer"


class CardCreateIn(BaseModel):
    card_number: str = Field(min_length=6, max_length=32)
    alias: Optional[str] = Field(default=None, max_length=40)


class CardOut(BaseModel):
    model_config = ConfigDict(extra="ignore")

    id: str
    user_id: str
    card_number: str
    alias: Optional[str] = None
    operator: Literal["MEGABUS"] = "MEGABUS"
    created_at: datetime


class BalanceOut(BaseModel):
    card_id: str
    balance_cop: int


TopupStatus = Literal[
    "INITIATED",
    "PAYMENT_APPROVED",
    "SENT_TO_OPERATOR",
    "APPLIED",
    "FAILED",
]


PSEStatus = Literal["CREATED", "APPROVED", "REJECTED"]


class TopupInitiateIn(BaseModel):
    card_id: str
    amount_cop: int = Field(ge=1000, le=200000)
    bank: str = Field(min_length=2, max_length=60)


class PSEMockApproveIn(BaseModel):
    pse_transaction_id: str
    approve: bool


class TopupActionOut(BaseModel):
    model_config = ConfigDict(extra="ignore")

    topup_id: str
    status: TopupStatus


class PSETransactionOut(BaseModel):
    model_config = ConfigDict(extra="ignore")

    id: str
    reference: str
    amount_cop: int
    bank: str
    status: PSEStatus
    created_at: datetime
    updated_at: datetime


class TopupOut(BaseModel):
    model_config = ConfigDict(extra="ignore")

    id: str
    user_id: str
    card_id: str
    amount_cop: int
    status: TopupStatus
    pse_transaction_id: Optional[str] = None
    operator_payload: Optional[Dict[str, Any]] = None
    created_at: datetime
    updated_at: datetime


class TopupInitiateOut(BaseModel):
    topup: TopupOut
    pse: PSETransactionOut


class TopupWithCardOut(TopupOut):
    card: Optional[CardOut] = None
    pse: Optional[PSETransactionOut] = None


# ----------------------------
# Auth helpers
# ----------------------------
async def get_user_by_email(email: str) -> Optional[dict]:
    return await db.users.find_one({"email": email}, {"_id": 0})


async def get_user_by_id(user_id: str) -> Optional[dict]:
    return await db.users.find_one({"id": user_id}, {"_id": 0})


async def require_user(credentials: HTTPAuthorizationCredentials = Depends(security)) -> dict:
    if not credentials or credentials.scheme.lower() != "bearer":
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="No autenticado")

    token = credentials.credentials
    try:
        payload = jwt.decode(token, JWT_SECRET, algorithms=[JWT_ALG])
        sub = payload.get("sub")
        if not sub:
            raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Token inválido")
    except JWTError:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Token inválido")

    user = await get_user_by_id(sub)
    if not user:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Usuario no existe")
    return user


# ----------------------------
# Health / root
# ----------------------------
@api_router.get("/", response_model=APIMessage)
async def root():
    return {"message": "MegaBus Recargas API (alpha)"}


# ----------------------------
# Auth routes
# ----------------------------
@api_router.post("/auth/register", response_model=UserPublic)
async def register(body: RegisterIn):
    if not body.accept_privacy:
        raise HTTPException(status_code=400, detail="Debes aceptar el aviso de privacidad")

    existing = await get_user_by_email(body.email)
    if existing:
        raise HTTPException(status_code=409, detail="Este email ya está registrado")

    user = {
        "id": gen_id(),
        "email": body.email,
        "full_name": body.full_name,
        "password_hash": hash_password(body.password),
        "created_at": now_utc().isoformat(),
    }
    await db.users.insert_one(user)

    user_out = {**user}
    user_out.pop("password_hash", None)
    user_out["created_at"] = datetime.fromisoformat(user_out["created_at"])
    return user_out


@api_router.post("/auth/login", response_model=AuthTokenOut)
async def login(body: LoginIn):
    user = await get_user_by_email(body.email)
    if not user or not verify_password(body.password, user.get("password_hash", "")):
        raise HTTPException(status_code=401, detail="Credenciales inválidas")

    token = create_access_token(user["id"])
    return {"access_token": token, "token_type": "bearer"}


@api_router.get("/auth/me", response_model=UserPublic)
async def me(user: dict = Depends(require_user)):
    user_out = {**user}
    user_out.pop("password_hash", None)
    if isinstance(user_out.get("created_at"), str):
        user_out["created_at"] = datetime.fromisoformat(user_out["created_at"])
    return user_out


# ----------------------------
# Cards
# ----------------------------
@api_router.post("/cards", response_model=CardOut)
async def create_card(body: CardCreateIn, user: dict = Depends(require_user)):
    card_number = body.card_number.strip().replace(" ", "")
    if not card_number.isdigit():
        raise HTTPException(status_code=400, detail="El número de tarjeta debe ser numérico")

    card = {
        "id": gen_id(),
        "user_id": user["id"],
        "card_number": card_number,
        "alias": body.alias.strip() if body.alias else None,
        "operator": "MEGABUS",
        "created_at": now_utc().isoformat(),
    }

    try:
        await db.cards.insert_one(card)
    except Exception:
        # likely duplicate
        raise HTTPException(status_code=409, detail="Esta tarjeta ya está vinculada a tu cuenta")

    card["created_at"] = datetime.fromisoformat(card["created_at"])
    return card


@api_router.get("/cards", response_model=List[CardOut])
async def list_cards(user: dict = Depends(require_user)):
    cards = await db.cards.find({"user_id": user["id"]}, {"_id": 0}).sort("created_at", -1).to_list(200)
    for c in cards:
        if isinstance(c.get("created_at"), str):
            c["created_at"] = datetime.fromisoformat(c["created_at"])
    return cards


# ----------------------------
# Balance & Ledger
# ----------------------------
async def get_balance_cop(user_id: str, card_id: str) -> int:
    last = await db.ledger_entries.find_one(
        {"user_id": user_id, "card_id": card_id},
        {"_id": 0},
        sort=[("created_at", -1)],
    )
    if not last:
        return 0
    return int(last.get("balance_after_cop", 0))


@api_router.get("/balance/{card_id}", response_model=BalanceOut)
async def balance(card_id: str, user: dict = Depends(require_user)):
    # Ensure card belongs to user
    card = await db.cards.find_one({"id": card_id, "user_id": user["id"]}, {"_id": 0})
    if not card:
        raise HTTPException(status_code=404, detail="Tarjeta no encontrada")

    bal = await get_balance_cop(user["id"], card_id)
    return {"card_id": card_id, "balance_cop": bal}


# ----------------------------
# PSE mock + Topups
# ----------------------------
def generate_pse_reference() -> str:
    return f"PSE-{uuid.uuid4().hex[:10].upper()}"


@api_router.post("/topups/initiate", response_model=TopupInitiateOut)
async def initiate_topup(body: TopupInitiateIn, user: dict = Depends(require_user)):
    card = await db.cards.find_one({"id": body.card_id, "user_id": user["id"]}, {"_id": 0})
    if not card:
        raise HTTPException(status_code=404, detail="Tarjeta no encontrada")

    ts = now_utc().isoformat()

    pse = {
        "id": gen_id(),
        "user_id": user["id"],
        "reference": generate_pse_reference(),
        "amount_cop": body.amount_cop,
        "status": "CREATED",
        "bank": body.bank,
        "created_at": ts,
        "updated_at": ts,
    }
    await db.pse_transactions.insert_one(pse)

    topup = {
        "id": gen_id(),
        "user_id": user["id"],
        "card_id": body.card_id,
        "amount_cop": body.amount_cop,
        "status": "INITIATED",
        "pse_transaction_id": pse["id"],
        "operator_payload": None,
        "created_at": ts,
        "updated_at": ts,
    }
    await db.topups.insert_one(topup)

    # Serialize for response
    pse_out = {**pse}
    pse_out["created_at"] = datetime.fromisoformat(pse_out["created_at"])
    pse_out["updated_at"] = datetime.fromisoformat(pse_out["updated_at"])

    topup_out = {**topup}
    topup_out["created_at"] = datetime.fromisoformat(topup_out["created_at"])
    topup_out["updated_at"] = datetime.fromisoformat(topup_out["updated_at"])

    return {"topup": topup_out, "pse": pse_out}


@api_router.post("/pse/mock/approve", response_model=TopupWithCardOut)
async def pse_mock_approve(body: PSEMockApproveIn, user: dict = Depends(require_user)):
    pse = await db.pse_transactions.find_one(
        {"id": body.pse_transaction_id, "user_id": user["id"]},
        {"_id": 0},
    )
    if not pse:
        raise HTTPException(status_code=404, detail="Transacción PSE no encontrada")

    new_status: PSEStatus = "APPROVED" if body.approve else "REJECTED"
    ts = now_utc().isoformat()

    await db.pse_transactions.update_one(
        {"id": pse["id"]},
        {"$set": {"status": new_status, "updated_at": ts}},
    )

    topup = await db.topups.find_one(
        {"pse_transaction_id": pse["id"], "user_id": user["id"]},
        {"_id": 0},
    )
    if not topup:
        raise HTTPException(status_code=404, detail="Recarga asociada no encontrada")

    if new_status == "APPROVED":
        topup_status: TopupStatus = "PAYMENT_APPROVED"
    else:
        topup_status = "FAILED"

    await db.topups.update_one(
        {"id": topup["id"]},
        {"$set": {"status": topup_status, "updated_at": ts}},
    )

    updated_topup = await db.topups.find_one({"id": topup["id"]}, {"_id": 0})
    card = await db.cards.find_one({"id": updated_topup["card_id"]}, {"_id": 0})
    updated_pse = await db.pse_transactions.find_one({"id": pse["id"]}, {"_id": 0})

    for doc in (updated_topup, card, updated_pse):
        if doc and isinstance(doc.get("created_at"), str):
            doc["created_at"] = datetime.fromisoformat(doc["created_at"])
        if doc and isinstance(doc.get("updated_at"), str):
            doc["updated_at"] = datetime.fromisoformat(doc["updated_at"])

    return {**updated_topup, "card": card, "pse": updated_pse}


@api_router.post("/topups/{topup_id}/send-to-operator", response_model=TopupWithCardOut)
async def send_to_operator(topup_id: str, user: dict = Depends(require_user)):
    topup = await db.topups.find_one({"id": topup_id, "user_id": user["id"]}, {"_id": 0})
    if not topup:
        raise HTTPException(status_code=404, detail="Recarga no encontrada")

    if topup["status"] not in ("PAYMENT_APPROVED", "SENT_TO_OPERATOR", "APPLIED"):
        raise HTTPException(status_code=400, detail="La recarga aún no tiene pago aprobado")

    if topup["status"] == "PAYMENT_APPROVED":
        ts = now_utc().isoformat()
        operator_payload = {
            "operator": "MEGABUS",
            "mock_operator_reference": f"MEGA-{uuid.uuid4().hex[:8].upper()}",
            "sent_at": ts,
        }
        await db.topups.update_one(
            {"id": topup_id},
            {"$set": {"status": "SENT_TO_OPERATOR", "operator_payload": operator_payload, "updated_at": ts}},
        )

    updated_topup = await db.topups.find_one({"id": topup_id}, {"_id": 0})
    card = await db.cards.find_one({"id": updated_topup["card_id"]}, {"_id": 0})
    pse = None
    if updated_topup.get("pse_transaction_id"):
        pse = await db.pse_transactions.find_one({"id": updated_topup["pse_transaction_id"]}, {"_id": 0})

    for doc in (updated_topup, card, pse):
        if doc and isinstance(doc.get("created_at"), str):
            doc["created_at"] = datetime.fromisoformat(doc["created_at"])
        if doc and isinstance(doc.get("updated_at"), str):
            doc["updated_at"] = datetime.fromisoformat(doc["updated_at"])

    return {**updated_topup, "card": card, "pse": pse}


@api_router.post("/topups/{topup_id}/mark-applied", response_model=TopupWithCardOut)
async def mark_applied(topup_id: str, user: dict = Depends(require_user)):
    topup = await db.topups.find_one({"id": topup_id, "user_id": user["id"]}, {"_id": 0})
    if not topup:
        raise HTTPException(status_code=404, detail="Recarga no encontrada")

    if topup["status"] == "FAILED":
        raise HTTPException(status_code=400, detail="No se puede aplicar una recarga fallida")

    if topup["status"] not in ("SENT_TO_OPERATOR", "APPLIED"):
        raise HTTPException(status_code=400, detail="Primero envía la recarga al operador (mock)")

    # Idempotent
    if topup["status"] != "APPLIED":
        ts = now_utc().isoformat()
        await db.topups.update_one(
            {"id": topup_id},
            {"$set": {"status": "APPLIED", "updated_at": ts}},
        )

        previous_balance = await get_balance_cop(user["id"], topup["card_id"])
        new_balance = previous_balance + int(topup["amount_cop"])

        ledger = {
            "id": gen_id(),
            "user_id": user["id"],
            "card_id": topup["card_id"],
            "type": "TOPUP",
            "amount_cop": int(topup["amount_cop"]),
            "balance_after_cop": new_balance,
            "topup_id": topup_id,
            "created_at": ts,
        }
        await db.ledger_entries.insert_one(ledger)

    updated_topup = await db.topups.find_one({"id": topup_id}, {"_id": 0})
    card = await db.cards.find_one({"id": updated_topup["card_id"]}, {"_id": 0})
    pse = None
    if updated_topup.get("pse_transaction_id"):
        pse = await db.pse_transactions.find_one({"id": updated_topup["pse_transaction_id"]}, {"_id": 0})

    for doc in (updated_topup, card, pse):
        if doc and isinstance(doc.get("created_at"), str):
            doc["created_at"] = datetime.fromisoformat(doc["created_at"])
        if doc and isinstance(doc.get("updated_at"), str):
            doc["updated_at"] = datetime.fromisoformat(doc["updated_at"])

    return {**updated_topup, "card": card, "pse": pse}


@api_router.get("/topups", response_model=List[TopupWithCardOut])
async def list_topups(user: dict = Depends(require_user)):
    topups = await db.topups.find({"user_id": user["id"]}, {"_id": 0}).sort("created_at", -1).to_list(300)

    card_ids = list({t["card_id"] for t in topups})
    cards = await db.cards.find({"user_id": user["id"], "id": {"$in": card_ids}}, {"_id": 0}).to_list(300)
    card_map = {c["id"]: c for c in cards}

    pse_ids = list({t.get("pse_transaction_id") for t in topups if t.get("pse_transaction_id")})
    pses = []
    if pse_ids:
        pses = await db.pse_transactions.find({"user_id": user["id"], "id": {"$in": pse_ids}}, {"_id": 0}).to_list(300)
    pse_map = {p["id"]: p for p in pses}

    out: List[dict] = []
    for t in topups:
        card = card_map.get(t["card_id"])
        pse = pse_map.get(t.get("pse_transaction_id"))

        for doc in (t, card, pse):
            if doc and isinstance(doc.get("created_at"), str):
                doc["created_at"] = datetime.fromisoformat(doc["created_at"])
            if doc and isinstance(doc.get("updated_at"), str):
                doc["updated_at"] = datetime.fromisoformat(doc["updated_at"])

        out.append({**t, "card": card, "pse": pse})

    return out


# ----------------------------
# Status check (template legacy)
# ----------------------------
class StatusCheck(BaseModel):
    model_config = ConfigDict(extra="ignore")

    id: str = Field(default_factory=gen_id)
    client_name: str
    timestamp: datetime = Field(default_factory=now_utc)


class StatusCheckCreate(BaseModel):
    client_name: str


@api_router.post("/status", response_model=StatusCheck)
async def create_status_check(input: StatusCheckCreate):
    status_dict = input.model_dump()
    status_obj = StatusCheck(**status_dict)

    doc = status_obj.model_dump()
    doc["timestamp"] = doc["timestamp"].isoformat()

    _ = await db.status_checks.insert_one(doc)
    return status_obj


@api_router.get("/status", response_model=List[StatusCheck])
async def get_status_checks():
    status_checks = await db.status_checks.find({}, {"_id": 0}).to_list(1000)

    for check in status_checks:
        if isinstance(check["timestamp"], str):
            check["timestamp"] = datetime.fromisoformat(check["timestamp"])

    return status_checks


# Include router
app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get("CORS_ORIGINS", "*").split(","),
    allow_methods=["*"],
    allow_headers=["*"],
)

# Configure logging
logging.basicConfig(level=logging.INFO, format="%(asctime)s - %(name)s - %(levelname)s - %(message)s")
logger = logging.getLogger(__name__)


@app.on_event("startup")
async def startup_event():
    try:
        await ensure_indexes()
        logger.info("Mongo indexes ensured")
    except Exception as e:
        logger.exception("Failed to ensure indexes: %s", e)


@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()

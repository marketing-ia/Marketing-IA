from fastapi import FastAPI, APIRouter, HTTPException, Request, Response, Depends, UploadFile, File
from fastapi.responses import JSONResponse
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field, ConfigDict, EmailStr
from typing import List, Optional, Dict, Any
import uuid
from datetime import datetime, timezone, timedelta
import httpx
import csv
import io
import re
from retell import Retell

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

# Retell AI client (initialized on demand)
retell_client: Optional[Retell] = None

def get_retell_client():
    global retell_client
    if retell_client is None:
        api_key = os.environ.get('RETELL_API_KEY')
        if api_key:
            retell_client = Retell(api_key=api_key)
    return retell_client

# Create the main app
app = FastAPI(title="Call Assistant API")

# Create a router with the /api prefix
api_router = APIRouter(prefix="/api")

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

# ===================== MODELS =====================

class UserBase(BaseModel):
    email: EmailStr
    name: str
    picture: Optional[str] = None

class User(UserBase):
    model_config = ConfigDict(extra="ignore")
    user_id: str
    role: str = "staff"  # owner, admin, staff
    status: str = "active"  # active, inactive
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class UserSession(BaseModel):
    model_config = ConfigDict(extra="ignore")
    session_id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    user_id: str
    session_token: str
    expires_at: datetime
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class ContactBase(BaseModel):
    name: str
    phone: str
    email: Optional[str] = None
    notes: Optional[str] = None

class Contact(ContactBase):
    model_config = ConfigDict(extra="ignore")
    contact_id: str = Field(default_factory=lambda: f"contact_{uuid.uuid4().hex[:12]}")
    last_call_status: Optional[str] = None
    last_call_date: Optional[datetime] = None
    created_by: str
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    updated_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class CallBase(BaseModel):
    contact_id: str
    agent_id: str
    purpose: Optional[str] = None

class Call(BaseModel):
    model_config = ConfigDict(extra="ignore")
    call_id: str = Field(default_factory=lambda: f"call_{uuid.uuid4().hex[:12]}")
    retell_call_id: Optional[str] = None
    contact_id: str
    contact_name: Optional[str] = None
    contact_phone: Optional[str] = None
    agent_id: str
    agent_name: Optional[str] = None
    direction: str = "outbound"  # outbound, inbound
    status: str = "pending"  # pending, ongoing, ended, failed
    purpose: Optional[str] = None
    duration_ms: Optional[int] = None
    transcript: Optional[str] = None
    summary: Optional[str] = None
    sentiment: Optional[str] = None
    recording_url: Optional[str] = None
    notes: Optional[str] = None
    created_by: str
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    ended_at: Optional[datetime] = None

class AIAgentBase(BaseModel):
    name: str
    voice_id: str
    purpose: str
    description: Optional[str] = None

class AIAgent(AIAgentBase):
    model_config = ConfigDict(extra="ignore")
    agent_id: str = Field(default_factory=lambda: f"agent_{uuid.uuid4().hex[:12]}")
    retell_agent_id: Optional[str] = None
    retell_llm_id: Optional[str] = None
    status: str = "active"  # active, inactive
    created_by: str
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    updated_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class Settings(BaseModel):
    model_config = ConfigDict(extra="ignore")
    settings_id: str = "global_settings"
    retell_api_key: Optional[str] = None
    default_from_number: Optional[str] = None
    webhook_url: Optional[str] = None
    updated_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    updated_by: Optional[str] = None

# ===================== AUTH HELPERS =====================

async def get_current_user(request: Request) -> Optional[User]:
    """Get current user from session token in cookie or Authorization header"""
    session_token = request.cookies.get("session_token")
    if not session_token:
        auth_header = request.headers.get("Authorization")
        if auth_header and auth_header.startswith("Bearer "):
            session_token = auth_header.split(" ")[1]
    
    if not session_token:
        return None
    
    session_doc = await db.user_sessions.find_one(
        {"session_token": session_token},
        {"_id": 0}
    )
    
    if not session_doc:
        return None
    
    expires_at = session_doc["expires_at"]
    if isinstance(expires_at, str):
        expires_at = datetime.fromisoformat(expires_at)
    if expires_at.tzinfo is None:
        expires_at = expires_at.replace(tzinfo=timezone.utc)
    if expires_at < datetime.now(timezone.utc):
        return None
    
    user_doc = await db.users.find_one(
        {"user_id": session_doc["user_id"]},
        {"_id": 0}
    )
    
    if not user_doc or user_doc.get("status") != "active":
        return None
    
    return User(**user_doc)

async def require_auth(request: Request) -> User:
    """Require authenticated user"""
    user = await get_current_user(request)
    if not user:
        raise HTTPException(status_code=401, detail="No autenticado")
    return user

async def require_admin(request: Request) -> User:
    """Require admin or owner role"""
    user = await require_auth(request)
    if user.role not in ["admin", "owner"]:
        raise HTTPException(status_code=403, detail="Permisos insuficientes")
    return user

async def require_owner(request: Request) -> User:
    """Require owner role"""
    user = await require_auth(request)
    if user.role != "owner":
        raise HTTPException(status_code=403, detail="Solo el propietario puede realizar esta accion")
    return user

# ===================== AUTH ENDPOINTS =====================

@api_router.post("/auth/session")
async def create_session(request: Request, response: Response):
    """Exchange session_id for session_token via Emergent Auth"""
    body = await request.json()
    session_id = body.get("session_id")
    
    if not session_id:
        raise HTTPException(status_code=400, detail="session_id requerido")
    
    async with httpx.AsyncClient() as http_client:
        auth_response = await http_client.get(
            "https://demobackend.emergentagent.com/auth/v1/env/oauth/session-data",
            headers={"X-Session-ID": session_id}
        )
        
        if auth_response.status_code != 200:
            raise HTTPException(status_code=401, detail="Sesion invalida")
        
        auth_data = auth_response.json()
    
    email = auth_data.get("email")
    name = auth_data.get("name")
    picture = auth_data.get("picture")
    session_token = auth_data.get("session_token")
    
    # Find or create user
    existing_user = await db.users.find_one({"email": email}, {"_id": 0})
    
    if existing_user:
        user_id = existing_user["user_id"]
        await db.users.update_one(
            {"user_id": user_id},
            {"$set": {"name": name, "picture": picture}}
        )
        user_role = existing_user.get("role", "staff")
    else:
        # Check if this is the first user - make them owner
        user_count = await db.users.count_documents({})
        user_id = f"user_{uuid.uuid4().hex[:12]}"
        user_role = "owner" if user_count == 0 else "staff"
        
        new_user = User(
            user_id=user_id,
            email=email,
            name=name,
            picture=picture,
            role=user_role,
            status="active"
        )
        user_doc = new_user.model_dump()
        user_doc["created_at"] = user_doc["created_at"].isoformat()
        await db.users.insert_one(user_doc)
    
    # Create session
    expires_at = datetime.now(timezone.utc) + timedelta(days=7)
    session = UserSession(
        user_id=user_id,
        session_token=session_token,
        expires_at=expires_at
    )
    session_doc = session.model_dump()
    session_doc["expires_at"] = session_doc["expires_at"].isoformat()
    session_doc["created_at"] = session_doc["created_at"].isoformat()
    await db.user_sessions.insert_one(session_doc)
    
    # Set cookie
    response.set_cookie(
        key="session_token",
        value=session_token,
        httponly=True,
        secure=True,
        samesite="none",
        path="/",
        max_age=7 * 24 * 60 * 60
    )
    
    return {
        "user_id": user_id,
        "email": email,
        "name": name,
        "picture": picture,
        "role": user_role
    }

@api_router.get("/auth/me")
async def get_me(user: User = Depends(require_auth)):
    """Get current user info"""
    return {
        "user_id": user.user_id,
        "email": user.email,
        "name": user.name,
        "picture": user.picture,
        "role": user.role,
        "status": user.status
    }

@api_router.post("/auth/logout")
async def logout(request: Request, response: Response):
    """Logout user"""
    session_token = request.cookies.get("session_token")
    if session_token:
        await db.user_sessions.delete_one({"session_token": session_token})
    
    response.delete_cookie(key="session_token", path="/", samesite="none", secure=True)
    return {"message": "Sesion cerrada"}

# ===================== USERS ENDPOINTS =====================

@api_router.get("/users")
async def list_users(user: User = Depends(require_admin)):
    """List all users (admin only)"""
    users = await db.users.find({}, {"_id": 0}).to_list(1000)
    return users

@api_router.put("/users/{user_id}/role")
async def update_user_role(user_id: str, request: Request, current_user: User = Depends(require_owner)):
    """Update user role (owner only)"""
    body = await request.json()
    new_role = body.get("role")
    
    if new_role not in ["owner", "admin", "staff"]:
        raise HTTPException(status_code=400, detail="Rol invalido")
    
    if user_id == current_user.user_id and new_role != "owner":
        raise HTTPException(status_code=400, detail="No puedes cambiar tu propio rol de propietario")
    
    result = await db.users.update_one(
        {"user_id": user_id},
        {"$set": {"role": new_role}}
    )
    
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="Usuario no encontrado")
    
    return {"message": "Rol actualizado"}

@api_router.put("/users/{user_id}/status")
async def update_user_status(user_id: str, request: Request, current_user: User = Depends(require_admin)):
    """Activate/deactivate user (admin only)"""
    body = await request.json()
    new_status = body.get("status")
    
    if new_status not in ["active", "inactive"]:
        raise HTTPException(status_code=400, detail="Estado invalido")
    
    if user_id == current_user.user_id:
        raise HTTPException(status_code=400, detail="No puedes desactivarte a ti mismo")
    
    result = await db.users.update_one(
        {"user_id": user_id},
        {"$set": {"status": new_status}}
    )
    
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="Usuario no encontrado")
    
    if new_status == "inactive":
        await db.user_sessions.delete_many({"user_id": user_id})
    
    return {"message": "Estado actualizado"}

# ===================== CONTACTS ENDPOINTS =====================

@api_router.get("/contacts")
async def list_contacts(search: Optional[str] = None, user: User = Depends(require_auth)):
    """List all contacts with optional search"""
    query = {}
    if search:
        query["$or"] = [
            {"name": {"$regex": search, "$options": "i"}},
            {"phone": {"$regex": search, "$options": "i"}},
            {"email": {"$regex": search, "$options": "i"}}
        ]
    
    contacts = await db.contacts.find(query, {"_id": 0}).sort("created_at", -1).to_list(1000)
    return contacts

@api_router.post("/contacts")
async def create_contact(contact: ContactBase, user: User = Depends(require_auth)):
    """Create a new contact"""
    new_contact = Contact(
        **contact.model_dump(),
        created_by=user.user_id
    )
    doc = new_contact.model_dump()
    doc["created_at"] = doc["created_at"].isoformat()
    doc["updated_at"] = doc["updated_at"].isoformat()
    if doc.get("last_call_date"):
        doc["last_call_date"] = doc["last_call_date"].isoformat()
    
    await db.contacts.insert_one(doc)
    return new_contact

@api_router.get("/contacts/{contact_id}")
async def get_contact(contact_id: str, user: User = Depends(require_auth)):
    """Get a specific contact"""
    contact = await db.contacts.find_one({"contact_id": contact_id}, {"_id": 0})
    if not contact:
        raise HTTPException(status_code=404, detail="Contacto no encontrado")
    return contact

@api_router.put("/contacts/{contact_id}")
async def update_contact(contact_id: str, contact: ContactBase, user: User = Depends(require_auth)):
    """Update a contact"""
    update_data = contact.model_dump()
    update_data["updated_at"] = datetime.now(timezone.utc).isoformat()
    
    result = await db.contacts.update_one(
        {"contact_id": contact_id},
        {"$set": update_data}
    )
    
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="Contacto no encontrado")
    
    return {"message": "Contacto actualizado"}

@api_router.delete("/contacts/{contact_id}")
async def delete_contact(contact_id: str, user: User = Depends(require_auth)):
    """Delete a contact"""
    result = await db.contacts.delete_one({"contact_id": contact_id})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Contacto no encontrado")
    return {"message": "Contacto eliminado"}

@api_router.post("/contacts/import")
async def import_contacts(file: UploadFile = File(...), user: User = Depends(require_auth)):
    """Import contacts from CSV file"""
    if not file.filename.endswith('.csv'):
        raise HTTPException(status_code=400, detail="Solo se permiten archivos CSV")
    
    content = await file.read()
    try:
        decoded = content.decode('utf-8')
    except UnicodeDecodeError:
        decoded = content.decode('latin-1')
    
    reader = csv.DictReader(io.StringIO(decoded))
    
    imported = 0
    errors = []
    duplicates = 0
    
    for row_num, row in enumerate(reader, start=2):
        try:
            name = row.get('name') or row.get('nombre') or row.get('Name')
            phone = row.get('phone') or row.get('telefono') or row.get('Phone')
            email = row.get('email') or row.get('correo') or row.get('Email')
            notes = row.get('notes') or row.get('notas') or row.get('Notes')
            
            if not name or not phone:
                errors.append(f"Fila {row_num}: nombre y telefono son requeridos")
                continue
            
            # Clean phone number
            phone = re.sub(r'[^\d+]', '', phone)
            
            # Check for duplicate
            existing = await db.contacts.find_one({"phone": phone})
            if existing:
                duplicates += 1
                continue
            
            new_contact = Contact(
                name=name,
                phone=phone,
                email=email,
                notes=notes,
                created_by=user.user_id
            )
            doc = new_contact.model_dump()
            doc["created_at"] = doc["created_at"].isoformat()
            doc["updated_at"] = doc["updated_at"].isoformat()
            
            await db.contacts.insert_one(doc)
            imported += 1
            
        except Exception as e:
            errors.append(f"Fila {row_num}: {str(e)}")
    
    return {
        "imported": imported,
        "duplicates": duplicates,
        "errors": errors[:10]  # Limit errors to first 10
    }

# ===================== AI AGENTS ENDPOINTS =====================

@api_router.get("/agents")
async def list_agents(user: User = Depends(require_auth)):
    """List all AI agents"""
    agents = await db.ai_agents.find({}, {"_id": 0}).sort("created_at", -1).to_list(100)
    return agents

@api_router.post("/agents")
async def create_agent(agent: AIAgentBase, user: User = Depends(require_admin)):
    """Create a new AI agent"""
    retell = get_retell_client()
    retell_agent_id = None
    retell_llm_id = None
    
    if retell:
        try:
            # Create LLM first
            llm_response = retell.llm.create(
                model="gpt-4.1",
                general_prompt=f"Eres un asistente de llamadas profesional. Tu proposito es: {agent.purpose}. Responde en espanol de manera clara y amable.",
                begin_message=f"Hola, soy {agent.name}. ¿En que puedo ayudarte hoy?"
            )
            retell_llm_id = llm_response.llm_id
            
            # Create agent
            agent_response = retell.agent.create(
                agent_name=agent.name,
                voice_id=agent.voice_id,
                response_engine={
                    "type": "retell-llm",
                    "llm_id": retell_llm_id
                },
                language="es-ES"
            )
            retell_agent_id = agent_response.agent_id
            logger.info(f"Created Retell agent: {retell_agent_id}")
        except Exception as e:
            logger.error(f"Failed to create Retell agent: {e}")
    
    new_agent = AIAgent(
        **agent.model_dump(),
        retell_agent_id=retell_agent_id,
        retell_llm_id=retell_llm_id,
        created_by=user.user_id
    )
    
    doc = new_agent.model_dump()
    doc["created_at"] = doc["created_at"].isoformat()
    doc["updated_at"] = doc["updated_at"].isoformat()
    
    await db.ai_agents.insert_one(doc)
    return new_agent

@api_router.get("/agents/{agent_id}")
async def get_agent(agent_id: str, user: User = Depends(require_auth)):
    """Get a specific agent"""
    agent = await db.ai_agents.find_one({"agent_id": agent_id}, {"_id": 0})
    if not agent:
        raise HTTPException(status_code=404, detail="Agente no encontrado")
    return agent

@api_router.put("/agents/{agent_id}")
async def update_agent(agent_id: str, agent: AIAgentBase, user: User = Depends(require_admin)):
    """Update an agent"""
    existing = await db.ai_agents.find_one({"agent_id": agent_id}, {"_id": 0})
    if not existing:
        raise HTTPException(status_code=404, detail="Agente no encontrado")
    
    update_data = agent.model_dump()
    update_data["updated_at"] = datetime.now(timezone.utc).isoformat()
    
    retell = get_retell_client()
    if retell and existing.get("retell_agent_id"):
        try:
            retell.agent.update(
                existing["retell_agent_id"],
                agent_name=agent.name,
                voice_id=agent.voice_id
            )
        except Exception as e:
            logger.error(f"Failed to update Retell agent: {e}")
    
    await db.ai_agents.update_one(
        {"agent_id": agent_id},
        {"$set": update_data}
    )
    
    return {"message": "Agente actualizado"}

@api_router.delete("/agents/{agent_id}")
async def delete_agent(agent_id: str, user: User = Depends(require_admin)):
    """Delete an agent"""
    existing = await db.ai_agents.find_one({"agent_id": agent_id}, {"_id": 0})
    if not existing:
        raise HTTPException(status_code=404, detail="Agente no encontrado")
    
    retell = get_retell_client()
    if retell and existing.get("retell_agent_id"):
        try:
            retell.agent.delete(existing["retell_agent_id"])
        except Exception as e:
            logger.error(f"Failed to delete Retell agent: {e}")
    
    await db.ai_agents.delete_one({"agent_id": agent_id})
    return {"message": "Agente eliminado"}

@api_router.get("/agents/voices/list")
async def list_voices(user: User = Depends(require_auth)):
    """List available voices from Retell"""
    retell = get_retell_client()
    if not retell:
        return [
            {"voice_id": "eleven_multilingual_v2", "voice_name": "Multilingual V2", "provider": "elevenlabs", "gender": "neutral"},
            {"voice_id": "eleven_monolingual_v1", "voice_name": "Monolingual V1", "provider": "elevenlabs", "gender": "neutral"}
        ]
    
    try:
        voices = retell.voice.list()
        return [
            {
                "voice_id": v.voice_id,
                "voice_name": v.voice_name,
                "provider": v.provider,
                "gender": getattr(v, 'gender', 'unknown')
            }
            for v in voices
        ]
    except Exception as e:
        logger.error(f"Failed to list voices: {e}")
        return []

# ===================== CALLS ENDPOINTS =====================

@api_router.get("/calls")
async def list_calls(
    contact_id: Optional[str] = None,
    agent_id: Optional[str] = None,
    status: Optional[str] = None,
    limit: int = 100,
    user: User = Depends(require_auth)
):
    """List calls with optional filters"""
    query = {}
    if contact_id:
        query["contact_id"] = contact_id
    if agent_id:
        query["agent_id"] = agent_id
    if status:
        query["status"] = status
    
    calls = await db.calls.find(query, {"_id": 0}).sort("created_at", -1).to_list(limit)
    return calls

@api_router.post("/calls")
async def create_call(call: CallBase, user: User = Depends(require_auth)):
    """Create and initiate a call"""
    # Get contact info
    contact = await db.contacts.find_one({"contact_id": call.contact_id}, {"_id": 0})
    if not contact:
        raise HTTPException(status_code=404, detail="Contacto no encontrado")
    
    # Get agent info
    agent = await db.ai_agents.find_one({"agent_id": call.agent_id}, {"_id": 0})
    if not agent:
        raise HTTPException(status_code=404, detail="Agente no encontrado")
    
    # Get settings
    settings = await db.settings.find_one({"settings_id": "global_settings"}, {"_id": 0})
    
    new_call = Call(
        contact_id=call.contact_id,
        contact_name=contact["name"],
        contact_phone=contact["phone"],
        agent_id=call.agent_id,
        agent_name=agent["name"],
        purpose=call.purpose,
        direction="outbound",
        status="pending",
        created_by=user.user_id
    )
    
    # Try to initiate call with Retell
    retell = get_retell_client()
    if retell and agent.get("retell_agent_id") and settings and settings.get("default_from_number"):
        try:
            phone = contact["phone"]
            if not phone.startswith("+"):
                phone = "+" + phone
            
            from_number = settings["default_from_number"]
            if not from_number.startswith("+"):
                from_number = "+" + from_number
            
            call_response = retell.call.create_phone_call(
                from_number=from_number,
                to_number=phone,
                override_agent_id=agent["retell_agent_id"],
                metadata={
                    "call_id": new_call.call_id,
                    "contact_id": call.contact_id,
                    "purpose": call.purpose or ""
                }
            )
            new_call.retell_call_id = call_response.call_id
            new_call.status = "ongoing"
            logger.info(f"Initiated Retell call: {call_response.call_id}")
        except Exception as e:
            logger.error(f"Failed to initiate Retell call: {e}")
            new_call.status = "failed"
    else:
        logger.warning("Retell not configured or missing from_number")
        new_call.status = "pending"
    
    doc = new_call.model_dump()
    doc["created_at"] = doc["created_at"].isoformat()
    if doc.get("ended_at"):
        doc["ended_at"] = doc["ended_at"].isoformat()
    
    await db.calls.insert_one(doc)
    
    # Update contact last call status
    await db.contacts.update_one(
        {"contact_id": call.contact_id},
        {"$set": {
            "last_call_status": new_call.status,
            "last_call_date": datetime.now(timezone.utc).isoformat()
        }}
    )
    
    return new_call

@api_router.get("/calls/{call_id}")
async def get_call(call_id: str, user: User = Depends(require_auth)):
    """Get a specific call"""
    call = await db.calls.find_one({"call_id": call_id}, {"_id": 0})
    if not call:
        raise HTTPException(status_code=404, detail="Llamada no encontrada")
    return call

@api_router.put("/calls/{call_id}/notes")
async def update_call_notes(call_id: str, request: Request, user: User = Depends(require_auth)):
    """Add notes to a call"""
    body = await request.json()
    notes = body.get("notes", "")
    
    result = await db.calls.update_one(
        {"call_id": call_id},
        {"$set": {"notes": notes}}
    )
    
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="Llamada no encontrada")
    
    return {"message": "Notas actualizadas"}

@api_router.get("/calls/{call_id}/refresh")
async def refresh_call_status(call_id: str, user: User = Depends(require_auth)):
    """Refresh call status from Retell"""
    call = await db.calls.find_one({"call_id": call_id}, {"_id": 0})
    if not call:
        raise HTTPException(status_code=404, detail="Llamada no encontrada")
    
    if not call.get("retell_call_id"):
        return call
    
    retell = get_retell_client()
    if not retell:
        return call
    
    try:
        retell_call = retell.call.retrieve(call["retell_call_id"])
        
        update_data = {
            "status": retell_call.call_status if retell_call.call_status != "ended" else "ended",
            "duration_ms": retell_call.duration_ms,
            "transcript": retell_call.transcript,
            "recording_url": retell_call.recording_url
        }
        
        if retell_call.call_analysis:
            update_data["summary"] = retell_call.call_analysis.get("call_summary")
            update_data["sentiment"] = retell_call.call_analysis.get("user_sentiment")
        
        if retell_call.call_status == "ended":
            update_data["ended_at"] = datetime.now(timezone.utc).isoformat()
        
        await db.calls.update_one(
            {"call_id": call_id},
            {"$set": update_data}
        )
        
        # Update contact
        await db.contacts.update_one(
            {"contact_id": call["contact_id"]},
            {"$set": {
                "last_call_status": update_data["status"],
                "last_call_date": datetime.now(timezone.utc).isoformat()
            }}
        )
        
        updated_call = await db.calls.find_one({"call_id": call_id}, {"_id": 0})
        return updated_call
        
    except Exception as e:
        logger.error(f"Failed to refresh call status: {e}")
        return call

# ===================== WEBHOOKS ENDPOINTS =====================

@api_router.post("/webhooks/retell")
async def retell_webhook(request: Request):
    """Handle Retell AI webhooks"""
    try:
        body = await request.json()
        event_type = body.get("event")
        call_data = body.get("call", {})
        
        logger.info(f"Received Retell webhook: {event_type}")
        
        metadata = call_data.get("metadata", {})
        internal_call_id = metadata.get("call_id")
        
        if not internal_call_id:
            logger.warning("No internal call_id in webhook metadata")
            return {"status": "ignored"}
        
        update_data = {}
        
        if event_type == "call_started":
            update_data["status"] = "ongoing"
        elif event_type == "call_ended":
            update_data["status"] = "ended"
            update_data["duration_ms"] = call_data.get("duration_ms")
            update_data["ended_at"] = datetime.now(timezone.utc).isoformat()
        elif event_type == "call_analyzed":
            update_data["transcript"] = call_data.get("transcript")
            update_data["recording_url"] = call_data.get("recording_url")
            
            analysis = call_data.get("call_analysis", {})
            update_data["summary"] = analysis.get("call_summary")
            update_data["sentiment"] = analysis.get("user_sentiment")
        
        if update_data:
            await db.calls.update_one(
                {"call_id": internal_call_id},
                {"$set": update_data}
            )
            
            # Update contact
            call = await db.calls.find_one({"call_id": internal_call_id}, {"_id": 0})
            if call:
                await db.contacts.update_one(
                    {"contact_id": call["contact_id"]},
                    {"$set": {
                        "last_call_status": update_data.get("status", call.get("status")),
                        "last_call_date": datetime.now(timezone.utc).isoformat()
                    }}
                )
        
        return {"status": "received"}
    except Exception as e:
        logger.error(f"Webhook error: {e}")
        return {"status": "error", "message": str(e)}

# ===================== DASHBOARD ENDPOINTS =====================

@api_router.get("/dashboard/stats")
async def get_dashboard_stats(
    start_date: Optional[str] = None,
    end_date: Optional[str] = None,
    agent_id: Optional[str] = None,
    user: User = Depends(require_auth)
):
    """Get dashboard statistics"""
    query = {}
    
    if start_date and end_date:
        query["created_at"] = {
            "$gte": start_date,
            "$lte": end_date
        }
    
    if agent_id:
        query["agent_id"] = agent_id
    
    # Total calls
    total_calls = await db.calls.count_documents(query)
    
    # Calls by status
    outbound_query = {**query, "direction": "outbound"}
    inbound_query = {**query, "direction": "inbound"}
    
    outbound_calls = await db.calls.count_documents(outbound_query)
    inbound_calls = await db.calls.count_documents(inbound_query)
    
    connected_query = {**query, "status": "ended"}
    failed_query = {**query, "status": "failed"}
    
    connected_calls = await db.calls.count_documents(connected_query)
    failed_calls = await db.calls.count_documents(failed_query)
    
    # Active agents
    active_agents = await db.ai_agents.count_documents({"status": "active"})
    
    # Total contacts
    total_contacts = await db.contacts.count_documents({})
    
    # Recent calls
    recent_calls = await db.calls.find({}, {"_id": 0}).sort("created_at", -1).to_list(10)
    
    # Average call duration
    pipeline = [
        {"$match": {**query, "duration_ms": {"$exists": True, "$ne": None}}},
        {"$group": {"_id": None, "avg_duration": {"$avg": "$duration_ms"}}}
    ]
    avg_result = await db.calls.aggregate(pipeline).to_list(1)
    avg_duration = avg_result[0]["avg_duration"] if avg_result else 0
    
    # Calls by day (last 7 days)
    from datetime import date
    calls_by_day = []
    for i in range(6, -1, -1):
        day = date.today() - timedelta(days=i)
        day_start = datetime.combine(day, datetime.min.time()).isoformat()
        day_end = datetime.combine(day, datetime.max.time()).isoformat()
        
        day_count = await db.calls.count_documents({
            "created_at": {"$gte": day_start, "$lte": day_end}
        })
        calls_by_day.append({
            "date": day.isoformat(),
            "calls": day_count
        })
    
    return {
        "total_calls": total_calls,
        "outbound_calls": outbound_calls,
        "inbound_calls": inbound_calls,
        "connected_calls": connected_calls,
        "failed_calls": failed_calls,
        "active_agents": active_agents,
        "total_contacts": total_contacts,
        "avg_duration_ms": avg_duration,
        "recent_calls": recent_calls,
        "calls_by_day": calls_by_day
    }

# ===================== SETTINGS ENDPOINTS =====================

@api_router.get("/settings")
async def get_settings(user: User = Depends(require_admin)):
    """Get application settings"""
    settings = await db.settings.find_one({"settings_id": "global_settings"}, {"_id": 0})
    if not settings:
        settings = Settings().model_dump()
        # Mask API key
    
    if settings.get("retell_api_key"):
        key = settings["retell_api_key"]
        settings["retell_api_key_masked"] = f"{key[:8]}...{key[-4:]}" if len(key) > 12 else "****"
        settings["retell_api_key"] = None  # Don't return full key
    
    return settings

@api_router.put("/settings")
async def update_settings(request: Request, user: User = Depends(require_owner)):
    """Update application settings (owner only)"""
    body = await request.json()
    
    update_data = {
        "updated_at": datetime.now(timezone.utc).isoformat(),
        "updated_by": user.user_id
    }
    
    if "retell_api_key" in body and body["retell_api_key"]:
        update_data["retell_api_key"] = body["retell_api_key"]
        os.environ["RETELL_API_KEY"] = body["retell_api_key"]
        global retell_client
        retell_client = Retell(api_key=body["retell_api_key"])
    
    if "default_from_number" in body:
        update_data["default_from_number"] = body["default_from_number"]
    
    if "webhook_url" in body:
        update_data["webhook_url"] = body["webhook_url"]
    
    await db.settings.update_one(
        {"settings_id": "global_settings"},
        {"$set": update_data},
        upsert=True
    )
    
    return {"message": "Configuracion actualizada"}

@api_router.get("/settings/phone-numbers")
async def list_phone_numbers(user: User = Depends(require_admin)):
    """List phone numbers from Retell"""
    retell = get_retell_client()
    if not retell:
        return []
    
    try:
        numbers = retell.phone_number.list()
        return [
            {
                "phone_number": n.phone_number,
                "phone_number_pretty": n.phone_number_pretty,
                "nickname": getattr(n, 'nickname', None),
                "inbound_agent_id": getattr(n, 'inbound_agent_id', None),
                "outbound_agent_id": getattr(n, 'outbound_agent_id', None)
            }
            for n in numbers
        ]
    except Exception as e:
        logger.error(f"Failed to list phone numbers: {e}")
        return []

# ===================== HEALTH CHECK =====================

@api_router.get("/")
async def root():
    return {"message": "Call Assistant API", "status": "running"}

@api_router.get("/health")
async def health():
    return {"status": "healthy", "timestamp": datetime.now(timezone.utc).isoformat()}

# Include the router in the main app
app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get('CORS_ORIGINS', '*').split(','),
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()

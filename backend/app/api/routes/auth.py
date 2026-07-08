from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.security import OAuth2PasswordRequestForm
from pydantic import BaseModel
import aiosqlite
from app.db import get_db
from app.services.auth import hash_password, verify_password, create_access_token
from app.api.deps import get_current_user

router = APIRouter(prefix="/auth", tags=["auth"])

class RegisterRequest(BaseModel):
    email: str
    username: str
    password: str

class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: dict

@router.post("/register", status_code=201)
async def register(req: RegisterRequest, db: aiosqlite.Connection = Depends(get_db)):
    async with db.execute("SELECT id FROM users WHERE email=? OR username=?", (req.email, req.username)) as cur:
        existing = await cur.fetchone()
    if existing:
        raise HTTPException(400, "El email o usuario ya está registrado")
    hashed = hash_password(req.password)
    await db.execute(
        "INSERT INTO users (email, username, hashed_password) VALUES (?, ?, ?)",
        (req.email, req.username, hashed),
    )
    await db.commit()
    async with db.execute("SELECT id, email, username FROM users WHERE email=?", (req.email,)) as cur:
        user = dict(await cur.fetchone())
    token = create_access_token({"sub": str(user["id"])})
    return {"access_token": token, "token_type": "bearer", "user": user}

@router.post("/login")
async def login(form: OAuth2PasswordRequestForm = Depends(), db: aiosqlite.Connection = Depends(get_db)):
    async with db.execute(
        "SELECT id, email, username, hashed_password FROM users WHERE username=? OR email=?",
        (form.username, form.username),
    ) as cur:
        user = await cur.fetchone()
    if not user or not verify_password(form.password, user["hashed_password"]):
        raise HTTPException(status_code=401, detail="Credenciales incorrectas")
    user_dict = {"id": user["id"], "email": user["email"], "username": user["username"]}
    token = create_access_token({"sub": str(user["id"])})
    return {"access_token": token, "token_type": "bearer", "user": user_dict}

@router.get("/me")
async def me(current_user: dict = Depends(get_current_user)):
    return {"success": True, "user": current_user}

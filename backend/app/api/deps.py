from fastapi import Depends, HTTPException, status
from fastapi.security import OAuth2PasswordBearer
import aiosqlite
from app.db import get_db
from app.services.auth import decode_token

oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/auth/login")

async def get_current_user(
    token: str = Depends(oauth2_scheme),
    db: aiosqlite.Connection = Depends(get_db),
):
    credentials_exception = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Token inválido o expirado",
        headers={"WWW-Authenticate": "Bearer"},
    )
    payload = decode_token(token)
    if not payload:
        raise credentials_exception
    sub = payload.get("sub")
    if sub is None:
        raise credentials_exception
    try:
        user_id = int(sub)
    except (ValueError, TypeError):
        raise credentials_exception
    if user_id is None:
        raise credentials_exception
    async with db.execute("SELECT id, email, username FROM users WHERE id=?", (user_id,)) as cur:
        user = await cur.fetchone()
    if not user:
        raise credentials_exception
    return dict(user)

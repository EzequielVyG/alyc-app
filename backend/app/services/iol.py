# InvertirOnLine API integration (placeholder — requires credentials)
import httpx
from app.core.config import settings

IOL_BASE = "https://api.invertironline.com"
_token: str | None = None

async def authenticate() -> str | None:
    if not settings.iol_username or not settings.iol_password:
        return None
    async with httpx.AsyncClient() as client:
        r = await client.post(f"{IOL_BASE}/token", data={
            "username": settings.iol_username,
            "password": settings.iol_password,
            "grant_type": "password",
        })
        if r.status_code == 200:
            return r.json().get("access_token")
    return None

async def get_portfolio() -> dict | None:
    token = await authenticate()
    if not token:
        return None
    async with httpx.AsyncClient() as client:
        r = await client.get(
            f"{IOL_BASE}/api/v2/portafolio/argentina",
            headers={"Authorization": f"Bearer {token}"},
        )
        if r.status_code == 200:
            return r.json()
    return None

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from typing import Optional
import aiosqlite
from app.db import get_db
from app.api.deps import get_current_user

router = APIRouter(prefix="/portfolio", tags=["portfolio"])

class PositionCreate(BaseModel):
    ticker: str
    quantity: float
    buy_price: float
    buy_date: str
    asset_type: str = "CEDEAR"
    notes: str = ""

class PositionUpdate(BaseModel):
    quantity: Optional[float] = None
    buy_price: Optional[float] = None
    notes: Optional[str] = None

@router.get("/")
async def list_positions(
    db: aiosqlite.Connection = Depends(get_db),
    current_user: dict = Depends(get_current_user),
):
    async with db.execute(
        "SELECT * FROM positions WHERE user_id=? ORDER BY created_at DESC",
        (current_user["id"],)
    ) as cursor:
        rows = await cursor.fetchall()
    return {"success": True, "data": [dict(r) for r in rows]}

@router.post("/")
async def add_position(
    pos: PositionCreate,
    db: aiosqlite.Connection = Depends(get_db),
    current_user: dict = Depends(get_current_user),
):
    await db.execute(
        "INSERT INTO positions (user_id, ticker, quantity, buy_price, buy_date, asset_type, notes) VALUES (?,?,?,?,?,?,?)",
        (current_user["id"], pos.ticker.upper(), pos.quantity, pos.buy_price, pos.buy_date, pos.asset_type, pos.notes),
    )
    await db.commit()
    return {"success": True}

@router.put("/{position_id}")
async def update_position(
    position_id: int,
    update: PositionUpdate,
    db: aiosqlite.Connection = Depends(get_db),
    current_user: dict = Depends(get_current_user),
):
    updates = {k: v for k, v in update.model_dump().items() if v is not None}
    if not updates:
        raise HTTPException(400, "No fields to update")
    set_clause = ", ".join(f"{k} = ?" for k in updates)
    await db.execute(
        f"UPDATE positions SET {set_clause} WHERE id=? AND user_id=?",
        (*updates.values(), position_id, current_user["id"]),
    )
    await db.commit()
    return {"success": True}

@router.delete("/{position_id}")
async def delete_position(
    position_id: int,
    db: aiosqlite.Connection = Depends(get_db),
    current_user: dict = Depends(get_current_user),
):
    await db.execute("DELETE FROM positions WHERE id=? AND user_id=?", (position_id, current_user["id"]))
    await db.commit()
    return {"success": True}

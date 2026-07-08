from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from typing import Optional
import aiosqlite
from app.db import get_db
from app.api.deps import get_current_user

router = APIRouter(prefix="/budget", tags=["budget"])

class IncomeCreate(BaseModel):
    concepto: str
    monto: float
    moneda: str = "ARS"
    frecuencia: str = "mensual"

class ExpenseCreate(BaseModel):
    concepto: str
    monto: float
    moneda: str = "ARS"
    categoria: str = "Otros"
    tipo: str = "fijo"
    mes: Optional[str] = None
    nota: str = ""

class ExpenseUpdate(BaseModel):
    pagado: Optional[int] = None
    monto: Optional[float] = None
    concepto: Optional[str] = None
    nota: Optional[str] = None

@router.get("/income")
async def list_income(
    db: aiosqlite.Connection = Depends(get_db),
    current_user: dict = Depends(get_current_user),
):
    async with db.execute(
        "SELECT * FROM budget_income WHERE activo=1 AND user_id=? ORDER BY monto DESC",
        (current_user["id"],)
    ) as cur:
        rows = await cur.fetchall()
    return {"success": True, "data": [dict(r) for r in rows]}

@router.post("/income")
async def add_income(
    item: IncomeCreate,
    db: aiosqlite.Connection = Depends(get_db),
    current_user: dict = Depends(get_current_user),
):
    await db.execute(
        "INSERT INTO budget_income (user_id, concepto, monto, moneda, frecuencia) VALUES (?,?,?,?,?)",
        (current_user["id"], item.concepto, item.monto, item.moneda, item.frecuencia),
    )
    await db.commit()
    return {"success": True}

@router.delete("/income/{item_id}")
async def delete_income(
    item_id: int,
    db: aiosqlite.Connection = Depends(get_db),
    current_user: dict = Depends(get_current_user),
):
    await db.execute(
        "UPDATE budget_income SET activo=0 WHERE id=? AND user_id=?",
        (item_id, current_user["id"])
    )
    await db.commit()
    return {"success": True}

@router.get("/expenses")
async def list_expenses(
    mes: Optional[str] = None,
    db: aiosqlite.Connection = Depends(get_db),
    current_user: dict = Depends(get_current_user),
):
    if mes:
        async with db.execute(
            "SELECT * FROM budget_expenses WHERE mes=? AND user_id=? ORDER BY tipo, categoria, concepto",
            (mes, current_user["id"])
        ) as cur:
            rows = await cur.fetchall()
    else:
        async with db.execute(
            "SELECT * FROM budget_expenses WHERE user_id=? ORDER BY mes DESC, tipo, categoria",
            (current_user["id"],)
        ) as cur:
            rows = await cur.fetchall()
    return {"success": True, "data": [dict(r) for r in rows]}

@router.post("/expenses")
async def add_expense(
    item: ExpenseCreate,
    db: aiosqlite.Connection = Depends(get_db),
    current_user: dict = Depends(get_current_user),
):
    from datetime import date
    mes = item.mes or date.today().strftime("%Y-%m")
    await db.execute(
        "INSERT INTO budget_expenses (user_id, concepto, monto, moneda, categoria, tipo, mes, nota) VALUES (?,?,?,?,?,?,?,?)",
        (current_user["id"], item.concepto, item.monto, item.moneda, item.categoria, item.tipo, mes, item.nota),
    )
    await db.commit()
    return {"success": True}

@router.patch("/expenses/{item_id}")
async def update_expense(
    item_id: int,
    update: ExpenseUpdate,
    db: aiosqlite.Connection = Depends(get_db),
    current_user: dict = Depends(get_current_user),
):
    fields = {k: v for k, v in update.model_dump().items() if v is not None}
    if not fields:
        raise HTTPException(400, "No fields to update")
    set_clause = ", ".join(f"{k} = ?" for k in fields)
    await db.execute(
        f"UPDATE budget_expenses SET {set_clause} WHERE id=? AND user_id=?",
        (*fields.values(), item_id, current_user["id"])
    )
    await db.commit()
    return {"success": True}

@router.delete("/expenses/{item_id}")
async def delete_expense(
    item_id: int,
    db: aiosqlite.Connection = Depends(get_db),
    current_user: dict = Depends(get_current_user),
):
    await db.execute("DELETE FROM budget_expenses WHERE id=? AND user_id=?", (item_id, current_user["id"]))
    await db.commit()
    return {"success": True}

async def _summary_for_currency(db, mes: str, uid: int, moneda: str) -> dict:
    async with db.execute(
        "SELECT COALESCE(SUM(monto),0) as total FROM budget_income WHERE activo=1 AND moneda=? AND user_id=?",
        (moneda, uid)
    ) as cur:
        row = await cur.fetchone()
    total_income = row["total"] if row else 0

    async with db.execute("""
        SELECT categoria, tipo, COALESCE(SUM(monto),0) as total, COUNT(*) as count,
               SUM(CASE WHEN pagado=1 THEN monto ELSE 0 END) as pagado
        FROM budget_expenses WHERE mes=? AND moneda=? AND user_id=?
        GROUP BY categoria, tipo ORDER BY tipo, total DESC
    """, (mes, moneda, uid)) as cur:
        rows = await cur.fetchall()
    by_category = [dict(r) for r in rows]

    total_gastos = sum(r["total"] for r in by_category)
    total_pagado = sum(r["pagado"] for r in by_category)
    total_fijos = sum(r["total"] for r in by_category if r["tipo"] == "fijo")
    total_variables = sum(r["total"] for r in by_category if r["tipo"] == "variable")

    return {
        "ingresos": total_income,
        "gastos_totales": total_gastos,
        "gastos_fijos": total_fijos,
        "gastos_variables": total_variables,
        "pagado": total_pagado,
        "balance": total_income - total_gastos,
        "ahorro_pct": round((total_income - total_gastos) / total_income * 100, 1) if total_income > 0 else 0,
        "por_categoria": by_category,
    }


@router.get("/summary")
async def summary(
    mes: Optional[str] = None,
    db: aiosqlite.Connection = Depends(get_db),
    current_user: dict = Depends(get_current_user),
):
    from datetime import date
    mes = mes or date.today().strftime("%Y-%m")
    uid = current_user["id"]

    ars = await _summary_for_currency(db, mes, uid, "ARS")
    usd = await _summary_for_currency(db, mes, uid, "USD")

    return {
        "success": True,
        "mes": mes,
        "data": {"ARS": ars, "USD": usd},
    }

@router.get("/summary/annual")
async def annual_summary(
    year: Optional[str] = None,
    db: aiosqlite.Connection = Depends(get_db),
    current_user: dict = Depends(get_current_user),
):
    from datetime import date
    year = year or str(date.today().year)
    uid = current_user["id"]

    async with db.execute(
        "SELECT COALESCE(SUM(monto),0) as total FROM budget_income WHERE activo=1 AND moneda='ARS' AND user_id=?",
        (uid,)
    ) as cur:
        row = await cur.fetchone()
    monthly_income = row["total"] if row else 0

    async with db.execute("""
        SELECT mes,
               COALESCE(SUM(monto),0) as total,
               COALESCE(SUM(CASE WHEN tipo='fijo' THEN monto ELSE 0 END),0) as fijos,
               COALESCE(SUM(CASE WHEN tipo='variable' THEN monto ELSE 0 END),0) as variables
        FROM budget_expenses
        WHERE mes LIKE ? AND moneda='ARS' AND user_id=?
        GROUP BY mes ORDER BY mes
    """, (f"{year}-%", uid)) as cur:
        rows = await cur.fetchall()
    monthly_expenses = [dict(r) for r in rows]

    all_months = []
    month_map = {r["mes"]: r for r in monthly_expenses}
    for m in range(1, 13):
        mes_key = f"{year}-{m:02d}"
        if mes_key in month_map:
            row = month_map[mes_key]
            balance = monthly_income - row["total"]
        else:
            row = {"mes": mes_key, "total": 0, "fijos": 0, "variables": 0}
            balance = 0
        all_months.append({**row, "ingresos": monthly_income, "balance": balance})

    async with db.execute("""
        SELECT categoria, tipo, COALESCE(SUM(monto),0) as total, COUNT(*) as count
        FROM budget_expenses
        WHERE mes LIKE ? AND moneda='ARS' AND user_id=?
        GROUP BY categoria, tipo ORDER BY total DESC
    """, (f"{year}-%", uid)) as cur:
        rows = await cur.fetchall()
    by_category = [dict(r) for r in rows]

    total_gastos = sum(r["total"] for r in by_category)
    total_fijos = sum(r["total"] for r in by_category if r["tipo"] == "fijo")
    total_variables = sum(r["total"] for r in by_category if r["tipo"] == "variable")
    total_ingresos = monthly_income * 12

    return {
        "success": True,
        "year": year,
        "data": {
            "ingresos_anuales": total_ingresos,
            "gastos_totales": total_gastos,
            "gastos_fijos": total_fijos,
            "gastos_variables": total_variables,
            "balance_anual": total_ingresos - total_gastos,
            "ahorro_pct": round((total_ingresos - total_gastos) / total_ingresos * 100, 1) if total_ingresos > 0 else 0,
            "por_mes": all_months,
            "por_categoria": by_category,
        },
    }

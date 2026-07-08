from fastapi import APIRouter, HTTPException
from app.services.alycs import get_all, get_by_id, compare_commissions

router = APIRouter(prefix="/alycs", tags=["alycs"])

INSTRUMENTS = ["acciones", "cedears", "bonos", "fci"]

# ALYC id → nombre a buscar en CNV (usado como fallback si no está en ALYC_SEARCH_TERMS)
ALYC_CNV_NAMES = {
    "iol":     "INVERTIR ONLINE",
    "cocos":   "COCOS",
    "bull":    "BULL MARKET",
    "balanz":  "BALANZ",
    "allaria": "ALLARIA",
    "ppi":     "PORTFOLIO PERSONAL",
}

@router.get("/")
def list_alycs():
    return {"success": True, "data": get_all()}

@router.get("/compare/{instrument}")
def compare(instrument: str):
    if instrument not in INSTRUMENTS:
        raise HTTPException(400, f"Instrument must be one of: {INSTRUMENTS}")
    return {"success": True, "instrument": instrument, "data": compare_commissions(instrument)}

@router.get("/fci/all")
async def get_all_fci():
    from app.services.argentinadatos import get_all_fci
    data = await get_all_fci()
    return {"success": True, "data": data}

# ── Sanciones (rutas fijas antes de /{alyc_id}) ──────────────────────────────

@router.get("/sanciones/all")
async def get_all_sanciones():
    from app.services.sanciones import get_all_sanciones as _get_all
    data = await _get_all()
    errors = [r for r in data if r.get("error")]
    rows   = [r for r in data if not r.get("error")]
    return {
        "success": True,
        "count": len(rows),
        "data": rows,
        "errors": errors if errors else None,
    }

# ── Por ALYC ─────────────────────────────────────────────────────────────────

@router.get("/{alyc_id}")
def get_alyc(alyc_id: str):
    alyc = get_by_id(alyc_id)
    if not alyc:
        raise HTTPException(404, f"ALYC '{alyc_id}' not found")
    return {"success": True, "data": alyc}

@router.get("/{alyc_id}/fci")
async def get_alyc_fci(alyc_id: str):
    from app.services.argentinadatos import get_fci_by_alyc
    data = await get_fci_by_alyc(alyc_id)
    return {"success": True, "alyc_id": alyc_id, "data": data, "count": len(data)}

@router.get("/{alyc_id}/comisiones")
async def get_alyc_comisiones(alyc_id: str):
    from app.services.comisiones import get_comisiones
    data = await get_comisiones(alyc_id)
    if not data:
        raise HTTPException(404, f"No se encontraron comisiones para '{alyc_id}'")
    return {"success": True, "alyc_id": alyc_id, "data": data}

@router.get("/{alyc_id}/sanciones")
async def get_alyc_sanciones(alyc_id: str):
    from app.services.sanciones import get_sanciones_by_alyc
    data = await get_sanciones_by_alyc(alyc_id)
    return {"success": True, "alyc_id": alyc_id, "count": len(data), "data": data}

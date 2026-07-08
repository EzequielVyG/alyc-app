from fastapi import APIRouter
from app.services import ambito, byma, yahoo

router = APIRouter(prefix="/market", tags=["market"])

@router.get("/dollars")
async def get_dollars():
    rates = await ambito.get_dollar_rates()
    return {"success": True, "data": rates}

@router.get("/cedears/rava")
async def get_cedears_rava():
    from app.services.rava import get_cedears as get_rava_cedears
    data = await get_rava_cedears()
    return {"success": True, "data": data, "count": len(data)}

@router.get("/cedears/yahoo")
async def get_cedears_yahoo():
    from app.services.yahoo import get_cedears as get_yahoo_cedears
    data = await get_yahoo_cedears()
    return {"success": True, "data": data, "count": len(data)}

@router.get("/indices/rava")
async def get_indices_rava():
    from app.services.rava import get_indices
    data = await get_indices()
    return {"success": True, "data": data}

@router.get("/renta-fija/rava")
async def get_renta_fija_rava():
    from app.services.rava import get_renta_fija
    data = await get_renta_fija()
    return {"success": True, "data": data}

@router.get("/caracteristicas")
async def get_caracteristicas():
    from app.services.rava import get_caracteristicas
    data = await get_caracteristicas()
    return {"success": True, "data": data}

@router.get("/cedears")
async def get_cedears():
    data = await byma.get_cedears()
    return {"success": True, "data": data, "count": len(data)}

@router.get("/equities")
async def get_equities():
    data = await byma.get_equities()
    return {"success": True, "data": data, "count": len(data)}

@router.get("/indices")
async def get_indices():
    data = await byma.get_indices()
    return {"success": True, "data": data}

@router.get("/underlying/{ticker}")
async def get_underlying(ticker: str):
    data = await yahoo.get_underlying_price(ticker)
    if not data:
        return {"success": False, "message": f"Ticker {ticker} not found in mapping"}
    return {"success": True, "data": data}

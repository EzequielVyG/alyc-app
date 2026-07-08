import httpx

BYMA_BASE = "https://open.bymadata.com.ar/vanoms-be-core/rest/api/bymadata/free"

HEADERS = {
    "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/124.0.0.0 Safari/537.36",
    "Accept": "application/json, text/plain, */*",
    "Content-Type": "application/json;charset=UTF-8",
    "Referer": "https://open.bymadata.com.ar/",
    "Origin": "https://open.bymadata.com.ar",
}

CEDEAR_PAYLOAD = {"excludeZeroPxAndQty": True, "T2": True, "T1": False, "T0": False}

KNOWN_CEDEARS = [
    {"simbolo": "AAPL", "descripcion": "Apple Inc.", "ratio": 10},
    {"simbolo": "GOOGL", "descripcion": "Alphabet Inc.", "ratio": 1},
    {"simbolo": "MSFT", "descripcion": "Microsoft Corp.", "ratio": 5},
    {"simbolo": "AMZN", "descripcion": "Amazon.com Inc.", "ratio": 4},
    {"simbolo": "TSLA", "descripcion": "Tesla Inc.", "ratio": 6},
    {"simbolo": "META", "descripcion": "Meta Platforms Inc.", "ratio": 4},
    {"simbolo": "NVDA", "descripcion": "NVIDIA Corp.", "ratio": 10},
    {"simbolo": "NFLX", "descripcion": "Netflix Inc.", "ratio": 3},
    {"simbolo": "BRKB", "descripcion": "Berkshire Hathaway B", "ratio": 2},
    {"simbolo": "JPM", "descripcion": "JPMorgan Chase & Co.", "ratio": 2},
    {"simbolo": "WMT", "descripcion": "Walmart Inc.", "ratio": 3},
    {"simbolo": "DIS", "descripcion": "The Walt Disney Co.", "ratio": 5},
    {"simbolo": "KO", "descripcion": "Coca-Cola Company", "ratio": 8},
    {"simbolo": "PFE", "descripcion": "Pfizer Inc.", "ratio": 20},
    {"simbolo": "XOM", "descripcion": "ExxonMobil Corp.", "ratio": 4},
    {"simbolo": "GS", "descripcion": "Goldman Sachs Group", "ratio": 1},
    {"simbolo": "V", "descripcion": "Visa Inc.", "ratio": 3},
    {"simbolo": "BA", "descripcion": "Boeing Company", "ratio": 2},
    {"simbolo": "MELI", "descripcion": "MercadoLibre Inc.", "ratio": 1},
    {"simbolo": "GLOB", "descripcion": "Globant S.A.", "ratio": 2},
    {"simbolo": "DESP", "descripcion": "Despegar.com", "ratio": 10},
    {"simbolo": "LOMA", "descripcion": "Loma Negra", "ratio": 25},
    {"simbolo": "GGAL", "descripcion": "Grupo Financiero Galicia", "ratio": 10},
    {"simbolo": "YPF", "descripcion": "YPF S.A.", "ratio": 1},
    {"simbolo": "PAM", "descripcion": "Pampa Energía", "ratio": 25},
]


def _normalize_byma(item: dict) -> dict:
    return {
        "simbolo": item.get("symbol", ""),
        "descripcion": item.get("description") or item.get("securityDesc") or item.get("symbol", ""),
        "ultimoPrecio": item.get("trade") or item.get("settlementPrice") or 0,
        "variacionPorcentual": round(
            ((item.get("trade") or 0) - (item.get("previousClosingPrice") or 0))
            / (item.get("previousClosingPrice") or 1) * 100, 2
        ) if item.get("previousClosingPrice") else 0,
        "cantidadOperada": item.get("volume") or item.get("tradeVolume") or 0,
        "montoOperado": item.get("volumeAmount") or 0,
        "precioOferta": item.get("offerPrice") or 0,
        "precioDemanda": item.get("bidPrice") or 0,
        "ratio": None,
        "mercado": item.get("market", "BYMA"),
        "plazo": item.get("settlementType", ""),
    }


async def get_cedears() -> list:
    try:
        async with httpx.AsyncClient(timeout=15.0, headers=HEADERS) as client:
            r = await client.post(f"{BYMA_BASE}/cedears", json=CEDEAR_PAYLOAD)
            r.raise_for_status()
            data = r.json()
            if isinstance(data, list) and len(data) > 0:
                return [_normalize_byma(item) for item in data]
    except Exception:
        pass
    return KNOWN_CEDEARS


async def get_equities() -> list:
    try:
        async with httpx.AsyncClient(timeout=15.0, headers=HEADERS) as client:
            r = await client.post(
                f"{BYMA_BASE}/bnown/Mercados/Paneles/Acciones-Lideres",
                json={"excludeZeroPxAndQty": True, "T2": True, "T1": False, "T0": False},
            )
            r.raise_for_status()
            data = r.json()
            if isinstance(data, list):
                return data
    except Exception:
        pass
    return []


async def get_indices() -> list:
    try:
        async with httpx.AsyncClient(timeout=15.0, headers=HEADERS) as client:
            r = await client.post(f"{BYMA_BASE}/indices", json={})
            r.raise_for_status()
            data = r.json()
            if isinstance(data, list):
                return data
    except Exception:
        pass
    return []

import asyncio
import httpx
from typing import Any

RAVA_URL = "https://mercado.rava.com/api/prices/arg"
RAVA_INDICES_URL = "https://mercado.rava.com/api/prices/indices"

INDICES_GROUPS = {
    "Argentina": ["MERVAL", "MERVAL USD", "RIESGO PAIS", "IPC MENSUAL", "IPC ANUAL", "BADLAR"],
    "Globales": ["S&P 500", "NASDAQ 100", "DOW JONES", "BOVESPA", "DAX", "FTSE 100", "HANG SENG", "NIKKEI 225"],
    "Commodities": ["SOJA", "MAIZ", "TRIGO", "ORO (F)", "PETROLEO WTI (F)", "PETROLEO BRENT (F)", "COBRE"],
    "Tasas": ["CAUCION 1D", "CAUCION 7D", "CAUCION 30D", "TESORO EEUU 2A", "TESORO EEUU 10A", "TESORO EEUU 30A"],
}

HEADERS = {
    "User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
    "Accept": "application/json",
    "Origin": "https://mercado.rava.com",
    "Referer": "https://mercado.rava.com/",
}


def _parse_float(value: Any) -> float:
    try:
        return float(value)
    except (TypeError, ValueError):
        return 0.0


def _parse_int(value: Any) -> int:
    try:
        return int(value)
    except (TypeError, ValueError):
        return 0


def _parse_sparkline(value: Any) -> list[float]:
    if not value or not isinstance(value, str):
        return []
    try:
        return [float(v) for v in value.split(",") if v.strip()]
    except (TypeError, ValueError):
        return []


def _normalize(item: dict) -> dict:
    return {
        "simbolo": item.get("simbolo", ""),
        "moneda": item.get("moneda", ""),
        "ultimoPrecio": _parse_float(item.get("ultimo")),
        "anterior": _parse_float(item.get("anterior")),
        "apertura": _parse_float(item.get("apertura")),
        "maximo": _parse_float(item.get("maximo")),
        "minimo": _parse_float(item.get("minimo")),
        "variacion": _parse_float(item.get("variacion")),
        "varMTD": _parse_float(item.get("varMTD")),
        "varYTD": _parse_float(item.get("varYTD")),
        "max52w": _parse_float(item.get("max52w")),
        "min52w": _parse_float(item.get("min52w")),
        "volEfectivo": _parse_float(item.get("volefectivo")),
        "operaciones": _parse_int(item.get("operaciones")),
        "precioCompra": _parse_float(item.get("preciocompra")),
        "precioVenta": _parse_float(item.get("precioventa")),
        "cantCompra": _parse_int(item.get("cantcompra")),
        "cantVenta": _parse_int(item.get("cantventa")),
        "sparkline30d": _parse_sparkline(item.get("sparkline30d")),
    }


async def _fetch_all() -> list:
    async with httpx.AsyncClient(timeout=15) as client:
        response = await client.get(RAVA_URL, headers=HEADERS)
        response.raise_for_status()
        return response.json().get("datos", [])


async def get_cedears() -> list:
    datos = await _fetch_all()
    return [
        _normalize(item) for item in datos
        if item.get("securitytype") in ("CD", "DR") and item.get("plazo") == 2
    ]


async def get_indices() -> dict:
    async with httpx.AsyncClient(timeout=15) as client:
        response = await client.get(RAVA_INDICES_URL, headers=HEADERS)
        response.raise_for_status()
        datos = response.json().get("datos", [])

    by_name = {item["especie"]: item for item in datos}

    result = {}
    for group, names in INDICES_GROUPS.items():
        group_items = []
        for name in names:
            item = by_name.get(name)
            if item:
                group_items.append({
                    "nombre": item["especie"],
                    "ultimo": _parse_float(item.get("ultimo")),
                    "anterior": _parse_float(item.get("anterior")),
                    "variacion": _parse_float(item.get("variacion")),
                    "varMTD": _parse_float(item.get("varMTD")),
                    "varYTD": _parse_float(item.get("varYTD")),
                    "max52w": _parse_float(item.get("max52w")),
                    "min52w": _parse_float(item.get("min52w")),
                    "sparkline30d": _parse_sparkline(item.get("sparkline30d")),
                })
        result[group] = group_items

    return result


async def get_renta_fija() -> dict:
    datos = await _fetch_all()
    soberanos, corporativos = [], []
    for item in datos:
        if item.get("plazo") != 2:
            continue
        st = item.get("securitytype")
        if st == "GO":
            soberanos.append({**_normalize(item), "tipo": "soberano"})
        elif st == "CORP":
            corporativos.append({**_normalize(item), "tipo": "corporativo"})
    return {"soberanos": soberanos, "corporativos": corporativos}


async def get_caracteristicas() -> dict:
    urls = [
        "https://mercado.rava.com/api/prices/bonos",
        "https://mercado.rava.com/api/prices/cedears-ratios",
        "https://mercado.rava.com/api/prices/eeuu-metrics",
        "https://mercado.rava.com/api/prices/indicadores",
    ]

    async with httpx.AsyncClient(timeout=15) as client:
        responses = await asyncio.gather(
            *[client.get(url, headers=HEADERS) for url in urls]
        )

    def _unwrap(raw: Any, expected_type: type) -> Any:
        """All Rava endpoints wrap their payload in {"datos": ...}."""
        if isinstance(raw, dict) and "datos" in raw:
            return raw["datos"]
        if isinstance(raw, expected_type):
            return raw
        return expected_type()

    bonos_list: list = _unwrap(responses[0].json(), list)
    cedears_dict: dict = _unwrap(responses[1].json(), dict)
    eeuu_dict: dict = _unwrap(responses[2].json(), dict)
    indicadores_dict: dict = _unwrap(responses[3].json(), dict)

    result: dict = {}

    # --- bonos ---
    for item in bonos_list:
        ticker = item.get("especie", "")
        if not ticker:
            continue
        tir_val = _parse_float(item.get("tir"))
        paridad_val = _parse_float(item.get("paridad"))
        result[ticker] = {
            "nombre": item.get("nombre", ticker),
            "tipo": "bono",
            "bono": {
                "tir": round(tir_val * 100, 4),
                "dm": _parse_float(item.get("dm")),
                "duration": _parse_float(item.get("duration")),
                "valorTecnico": _parse_float(item.get("valor_tecnico")),
                "convexity": _parse_float(item.get("convexity")),
                "paridad": round(paridad_val * 100, 4),
                "vencimiento": item.get("vencimiento", ""),
                "ley": item.get("ley", ""),
                "tipo": item.get("tipo", ""),
            },
            "cedear": None,
            "metricas": None,
            "indicadores": None,
        }

    # --- CEDEARs ---
    for ticker, info in cedears_dict.items():
        result[ticker] = {
            "nombre": ticker,
            "tipo": "cedear",
            "bono": None,
            "cedear": {
                "ratio": info.get("ratio", ""),
                "ratioNum": _parse_int(info.get("ratioNum")),
                "subyacente": info.get("subyacente", ""),
            },
            "metricas": None,
            "indicadores": None,
        }

    # --- eeuu-metrics ---
    # Keys are "AAPL_US". Map via cedears subyacente field.
    subyacente_to_cedear: dict = {}
    for ticker, info in cedears_dict.items():
        sub = info.get("subyacente", "")
        if sub:
            subyacente_to_cedear[sub] = ticker

    for us_key, metrics in eeuu_dict.items():
        base_ticker = us_key[:-3] if us_key.endswith("_US") else us_key

        metricas = {
            "sector": metrics.get("sector", ""),
            "industria": metrics.get("industria", ""),
            "pe": _parse_float(metrics.get("pe")),
            "forwardPe": _parse_float(metrics.get("forward_pe")),
            "marketCap": _parse_int(metrics.get("market_cap_num")),
            "roe": _parse_float(metrics.get("roe")),
            "roa": _parse_float(metrics.get("roa")),
            "profitMargin": _parse_float(metrics.get("profit_margin")),
            "eps": _parse_float(metrics.get("eps_ttm")),
        }

        # Prefer matching via CEDEAR subyacente, then direct ticker match
        cedear_ticker = subyacente_to_cedear.get(base_ticker)
        if cedear_ticker and cedear_ticker in result:
            result[cedear_ticker]["metricas"] = metricas
        elif base_ticker in result:
            result[base_ticker]["metricas"] = metricas

    # --- indicadores técnicos ---
    for ticker, indic in indicadores_dict.items():
        indicadores = {
            "rsi": _parse_float(indic.get("rsi")),
            "ma50": _parse_float(indic.get("ma50")),
            "ma200": _parse_float(indic.get("ma200")),
            "macdEstado": indic.get("macd_estado", ""),
            "emaEstado": indic.get("ema_estado", ""),
        }
        if ticker in result:
            result[ticker]["indicadores"] = indicadores
        else:
            result[ticker] = {
                "nombre": ticker,
                "tipo": "accion",
                "bono": None,
                "cedear": None,
                "metricas": None,
                "indicadores": indicadores,
            }

    return result

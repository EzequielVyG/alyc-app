import httpx

DOLARAPI_URL = "https://dolarapi.com/v1/dolares"

HEADERS = {
    "User-Agent": "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/125.0.0.0 Safari/537.36",
    "Accept": "application/json",
}

CASA_LABELS = {
    "oficial": "Oficial",
    "blue": "Blue",
    "bolsa": "MEP (Bolsa)",
    "contadoconliqui": "CCL",
    "mayorista": "Mayorista",
    "cripto": "Cripto",
    "tarjeta": "Tarjeta",
}

async def get_dollar_rates() -> dict:
    try:
        async with httpx.AsyncClient(timeout=10.0, headers=HEADERS) as client:
            r = await client.get(DOLARAPI_URL)
            r.raise_for_status()
            items = r.json()
            results = {}
            for item in items:
                casa = item.get("casa", "")
                results[casa] = {
                    "buy": item.get("compra"),
                    "sell": item.get("venta"),
                    "name": CASA_LABELS.get(casa, item.get("nombre", casa)),
                    "updated": item.get("fechaActualizacion"),
                    "variation": None,
                }
            return results
    except Exception as e:
        return {"error": {"error": str(e)}}

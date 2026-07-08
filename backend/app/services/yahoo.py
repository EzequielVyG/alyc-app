import asyncio
from typing import Optional
from curl_cffi.requests import AsyncSession

# Map of CEDEAR ticker (BYMA) to Yahoo Finance ticker
CEDEAR_YAHOO_MAP = {
    "AAPL": "AAPL", "GOOGL": "GOOGL", "MSFT": "MSFT", "AMZN": "AMZN",
    "TSLA": "TSLA", "META": "META", "NVDA": "NVDA", "NFLX": "NFLX",
    "BRKB": "BRK-B", "JPM": "JPM", "WMT": "WMT", "DIS": "DIS",
    "BA": "BA", "KO": "KO", "PFE": "PFE", "JNJ": "JNJ",
    "XOM": "XOM", "CVX": "CVX", "GS": "GS", "V": "V",
    "MELI": "MELI", "GLOB": "GLOB", "DESP": "DESP",
    "LOMA": "LOMA", "GGAL": "GGAL", "YPF": "YPF", "PAM": "PAM",
    "AAL": "AAL", "F": "F", "C": "C", "BAC": "BAC",
    "WFC": "WFC", "INTC": "INTC", "AMD": "AMD", "UBER": "UBER",
    "ABNB": "ABNB", "PYPL": "PYPL", "SBUX": "SBUX", "NKE": "NKE",
    "MCD": "MCD", "PG": "PG", "UNH": "UNH",
}

HEADERS = {
    "User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
    "Accept": "application/json",
    "Referer": "https://finance.yahoo.com/",
}

YAHOO_CHART_URL = "https://query1.finance.yahoo.com/v8/finance/chart/{symbol}?interval=1d&range=5d"


async def _fetch_ticker(session: AsyncSession, cedear: str, yahoo_ticker: str) -> Optional[dict]:
    url = YAHOO_CHART_URL.format(symbol=yahoo_ticker)
    try:
        response = await session.get(url, headers=HEADERS, timeout=15)
        response.raise_for_status()
        data = response.json()
        result = data.get("chart", {}).get("result", [])
        if not result:
            return None
        meta = result[0].get("meta", {})
        price = meta.get("regularMarketPrice")
        prev_close = meta.get("chartPreviousClose")
        variacion = 0.0
        if price is not None and prev_close and prev_close != 0:
            variacion = round((price - prev_close) / prev_close * 100, 4)
        return {
            "simbolo": cedear,
            "yahooTicker": yahoo_ticker,
            "nombre": meta.get("shortName", ""),
            "precioUSD": round(float(price), 2) if price is not None else None,
            "anteriorUSD": round(float(prev_close), 2) if prev_close is not None else None,
            "variacion": variacion,
            "currency": meta.get("currency", "USD"),
        }
    except Exception:
        return None


async def get_cedears() -> list:
    async with AsyncSession(impersonate="chrome120") as session:
        tasks = [
            _fetch_ticker(session, cedear, yahoo_ticker)
            for cedear, yahoo_ticker in CEDEAR_YAHOO_MAP.items()
        ]
        results = await asyncio.gather(*tasks)
    return [r for r in results if r is not None]


async def get_underlying_price(cedear_ticker: str) -> Optional[dict]:
    yahoo_ticker = CEDEAR_YAHOO_MAP.get(cedear_ticker.upper())
    if not yahoo_ticker:
        return None
    url = YAHOO_CHART_URL.format(symbol=yahoo_ticker)
    try:
        async with AsyncSession(impersonate="chrome120") as session:
            response = await session.get(url, headers=HEADERS, timeout=15)
            response.raise_for_status()
            data = response.json()
            result = data.get("chart", {}).get("result", [])
            if not result:
                return None
            meta = result[0].get("meta", {})
            price = meta.get("regularMarketPrice")
            prev_close = meta.get("chartPreviousClose")
            return {
                "ticker": yahoo_ticker,
                "price_usd": round(float(price), 2) if price is not None else None,
                "previous_close": round(float(prev_close), 2) if prev_close is not None else None,
                "currency": meta.get("currency", "USD"),
            }
    except Exception:
        return None

import httpx
from bs4 import BeautifulSoup
from typing import Optional

CNV_BASE_URL = "https://www.cnv.gov.ar/SitioWeb/ResolucionesDisciplinarias"

TIPO_MAP = {
    None: "sumarios",
    "2":  "suspensiones_preventivas",
    "3":  "irregularidad_e_ineficacia",
}

# Mapping alyc_id -> search terms (case-insensitive substring match against SUMARIADO)
ALYC_SEARCH_TERMS = {
    "iol":     ["INVERTIR ONLINE", "IOL", "INVERTIRON"],
    "cocos":   ["COCOS"],
    "bull":    ["BULL MARKET"],
    "balanz":  ["BALANZ"],
    "allaria": ["ALLARIA"],
    "ppi":     ["PORTFOLIO PERSONAL", "PPI"],
}


def _parse_table(html: str, tipo: str) -> list[dict]:
    soup = BeautifulSoup(html, "html.parser")
    rows = []

    # The CNV page renders a DataTable — find the first <table>
    table = soup.find("table")
    if not table:
        return rows

    headers = []
    thead = table.find("thead")
    if thead:
        headers = [th.get_text(strip=True) for th in thead.find_all("th")]

    tbody = table.find("tbody")
    if not tbody:
        return rows

    for tr in tbody.find_all("tr"):
        cells = [td.get_text(separator=" ", strip=True) for td in tr.find_all("td")]
        if not cells or all(c == "" for c in cells):
            continue

        # Columns vary slightly per tipo but generally:
        # [N° Resolución, Fecha, Carátula, Sumariado]  (sumarios)
        # [N° Resolución, Fecha, Carátula, Sumariado]  (suspensiones)
        # [N° Resolución, Fecha, Carátula, Sumariado]  (irregularidad)
        entry = {
            "numero":   cells[0] if len(cells) > 0 else "",
            "fecha":    cells[1] if len(cells) > 1 else "",
            "caratula": cells[2] if len(cells) > 2 else "",
            "sumariado": cells[3] if len(cells) > 3 else "",
            "tipo":     tipo,
        }
        rows.append(entry)

    return rows


async def _fetch_tabla(columna: Optional[str] = None) -> list[dict]:
    url = CNV_BASE_URL
    if columna:
        url = f"{url}?columna={columna}"

    tipo = TIPO_MAP.get(columna, "sumarios")

    try:
        async with httpx.AsyncClient(timeout=15) as client:
            r = await client.get(
                url,
                headers={"User-Agent": "Mozilla/5.0 (compatible; AlycApp/1.0)"},
                follow_redirects=True,
            )
        r.raise_for_status()
        return _parse_table(r.text, tipo)
    except Exception as exc:
        # Return empty list with error metadata so callers can tell what happened
        return [{"error": str(exc), "tipo": tipo, "url": url}]


async def get_all_sanciones() -> list[dict]:
    """Scrape the three CNV disciplinary-resolution tables and return all rows."""
    results = []
    for columna in [None, "2", "3"]:
        rows = await _fetch_tabla(columna)
        results.extend(rows)
    return results


async def get_sanciones_by_alyc(alyc_id: str) -> list[dict]:
    """Return CNV sanctions that mention the given ALYC in the SUMARIADO column."""
    terms = ALYC_SEARCH_TERMS.get(alyc_id, [alyc_id.upper()])
    all_rows = await get_all_sanciones()

    filtered = []
    for row in all_rows:
        if row.get("error"):
            continue
        sumariado = row.get("sumariado", "").upper()
        if any(term.upper() in sumariado for term in terms):
            filtered.append(row)

    return filtered

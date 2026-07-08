"""
ArgentinaDatos FCI service.
Fetches FCI data from the public ArgentinaDatos API and groups results by ALYC.
Standalone — no dependencies on other project modules.
"""

import asyncio
import logging
from typing import Any

import httpx

logger = logging.getLogger(__name__)

ALYC_FCI_MAP: dict[str, str] = {
    "iol": "iol",
    "cocos": "cocos",
    "bull market": "bull",
    "balanz": "balanz",
    "allaria": "allaria",
}

CATEGORIES = {
    "mercado_dinero": "https://api.argentinadatos.com/v1/finanzas/fci/mercadoDinero/ultimo",
    "renta_fija": "https://api.argentinadatos.com/v1/finanzas/fci/rentaFija/ultimo",
    "renta_variable": "https://api.argentinadatos.com/v1/finanzas/fci/rentaVariable/ultimo",
}

TIMEOUT = 10.0


def _resolve_alyc(nombre: str) -> str | None:
    """Return the alyc_id for a fund name, or None if not mapped."""
    nombre_lower = nombre.lower()
    for keyword, alyc_id in ALYC_FCI_MAP.items():
        if keyword in nombre_lower:
            return alyc_id
    return None


def _extract_clase(nombre: str) -> str | None:
    """Extract the clase from a fund name like 'Fondo X - Clase A'."""
    marker = " - clase "
    idx = nombre.lower().find(marker)
    if idx != -1:
        return nombre[idx + len(marker):]
    return None


def _base_nombre(nombre: str) -> str:
    """Strip '- Clase X' suffix from a fund name to get its base name."""
    marker = " - clase "
    idx = nombre.lower().find(marker)
    if idx != -1:
        return nombre[:idx].strip()
    return nombre.strip()


def _parse_fund(raw: dict[str, Any], categoria: str) -> dict[str, Any] | None:
    """
    Parse a raw API record into a standardised fund dict.
    Returns None if the fund has no useful data (patrimonio == 0 and vcp == 0).
    """
    nombre: str = raw.get("fondo") or raw.get("nombre") or ""
    patrimonio: int = int(raw.get("patrimonio") or 0)
    vcp: float = float(raw.get("vcp") or 0)

    if patrimonio == 0 and vcp == 0:
        return None

    clase = _extract_clase(nombre)
    return {
        "nombre": nombre,
        "clase": clase,
        "categoria": categoria,
        "horizonte": raw.get("horizonte"),
        "patrimonio": patrimonio,
        "vcp": vcp,
        "fecha": raw.get("fecha"),
    }


async def _fetch_category(client: httpx.AsyncClient, categoria: str, url: str) -> list[dict[str, Any]]:
    """Fetch and parse a single category URL. Returns an empty list on error."""
    try:
        response = await client.get(url, timeout=TIMEOUT)
        response.raise_for_status()
        records: list[dict[str, Any]] = response.json()
        funds = []
        for raw in records:
            fund = _parse_fund(raw, categoria)
            if fund is not None:
                funds.append(fund)
        return funds
    except Exception as exc:
        logger.warning("Failed to fetch category '%s' from %s: %s", categoria, url, exc)
        return []


def _group_by_alyc(all_funds: list[dict[str, Any]]) -> dict[str, list[dict[str, Any]]]:
    """
    Group funds by ALYC, then deduplicate by base name keeping Clase A (or first
    available) and tracking all available classes.
    """
    # Step 1: Group raw funds by alyc_id.
    alyc_raw: dict[str, list[dict[str, Any]]] = {}
    for fund in all_funds:
        alyc_id = _resolve_alyc(fund["nombre"])
        if alyc_id is None:
            continue
        alyc_raw.setdefault(alyc_id, []).append(fund)

    # Step 2: For each ALYC, deduplicate by base name.
    result: dict[str, list[dict[str, Any]]] = {}
    for alyc_id, funds in alyc_raw.items():
        # Group funds by (base_nombre, categoria) to handle duplicates per class.
        groups: dict[tuple[str, str], list[dict[str, Any]]] = {}
        for fund in funds:
            key = (_base_nombre(fund["nombre"]), fund["categoria"])
            groups.setdefault(key, []).append(fund)

        deduped: list[dict[str, Any]] = []
        for (base, _categoria), group in groups.items():
            # Collect all available classes for this base fund.
            clases_disponibles = [f["clase"] for f in group if f["clase"] is not None]

            # Prefer Clase A; fall back to first in list.
            chosen = next(
                (f for f in group if (f["clase"] or "").upper() == "A"),
                group[0],
            )

            fund_out = dict(chosen)
            fund_out["nombre"] = base
            fund_out["clases_disponibles"] = sorted(set(clases_disponibles)) if clases_disponibles else []
            deduped.append(fund_out)

        # Sort by category then name for stable output.
        deduped.sort(key=lambda f: (f["categoria"], f["nombre"].lower()))
        result[alyc_id] = deduped

    return result


async def get_all_fci() -> dict[str, list[dict[str, Any]]]:
    """
    Fetch FCI data from all three ArgentinaDatos categories, combine and group
    by ALYC.  If a category fails it is silently skipped.
    """
    async with httpx.AsyncClient() as client:
        tasks = [
            _fetch_category(client, categoria, url)
            for categoria, url in CATEGORIES.items()
        ]
        results = await asyncio.gather(*tasks)

    all_funds: list[dict[str, Any]] = [fund for category_funds in results for fund in category_funds]
    return _group_by_alyc(all_funds)


async def get_fci_by_alyc(alyc_id: str) -> list[dict[str, Any]]:
    """
    Return the list of deduplicated FCI funds for a given ALYC id.
    Returns an empty list if the alyc_id is not found.
    """
    all_data = await get_all_fci()
    return all_data.get(alyc_id.lower(), [])

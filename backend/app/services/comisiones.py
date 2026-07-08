import httpx
from bs4 import BeautifulSoup
import json

COMISIONES_DATA = {
    "iol": {
        "fuente": "https://www.invertironline.com/tarifas",
        "scrape": True,  # tiene JSON-LD
        "operacion": [
            {"instrumento": "Acciones / CEDEARs", "tiers": [
                {"nombre": "Gold",     "rango": "$0 – $7.500.000",     "comision": "0.50%"},
                {"nombre": "Platinum", "rango": "$7.500.001 – $50M",   "comision": "0.30%"},
                {"nombre": "Black",    "rango": "$50.000.001+",         "comision": "0.10%"},
            ]},
            {"instrumento": "FCI", "tiers": [{"nombre": "Todas", "rango": "—", "comision": "Sin cargo"}]},
            {"instrumento": "Bonos / Letras / ONs", "tiers": [{"nombre": "Todas", "rango": "—", "comision": "0.50%"}]},
        ],
        "acreencias": [
            {"concepto": "Dividendos (acciones / CEDEARs)", "valor": "1% + IVA (mín $0,50)"},
            {"concepto": "Renta de Letras / Bonos / ONs",   "valor": "0.50% (mín $0,50)"},
        ],
        "transferencias": [
            {"concepto": "Depósitos y extracciones ARS / USD", "valor": "Sin cargo"},
            {"concepto": "Transferencia emisora títulos locales", "valor": "$750 + IVA"},
            {"concepto": "Transferencia receptora títulos locales", "valor": "Sin cargo"},
            {"concepto": "Transferencia emisora títulos exterior", "valor": "€50"},
        ],
        "notas": ["Intradiaria bonificada (venta el mismo día de compra y viceversa)."],
    },
    "cocos": {
        "fuente": "https://cocoscap.com",
        "scrape": False,
        "operacion": [
            {"instrumento": "Acciones / CEDEARs / Bonos", "tiers": [{"nombre": "Estándar", "rango": "—", "comision": "0%"}]},
            {"instrumento": "FCI", "tiers": [{"nombre": "Estándar", "rango": "—", "comision": "Sin cargo"}]},
            {"instrumento": "Dólar MEP", "tiers": [{"nombre": "Estándar", "rango": "—", "comision": "0%"}]},
        ],
        "acreencias": [],
        "transferencias": [
            {"concepto": "Transferencias ARS / USD", "valor": "Sin cargo"},
        ],
        "notas": ["Sin comisión de compraventa. Modelo de negocio por spread en FCI y otros servicios."],
    },
    "bull": {
        "fuente": "https://bullmarket.com.ar",
        "scrape": False,
        "operacion": [
            {"instrumento": "Acciones / CEDEARs", "tiers": [
                {"nombre": "Estándar", "rango": "—", "comision": "0.50%"},
            ]},
            {"instrumento": "Bonos / ONs", "tiers": [{"nombre": "Estándar", "rango": "—", "comision": "0.50%"}]},
            {"instrumento": "FCI", "tiers": [{"nombre": "Estándar", "rango": "—", "comision": "Sin cargo"}]},
        ],
        "acreencias": [
            {"concepto": "Pago de dividendos / rentas", "valor": "0.50%"},
        ],
        "transferencias": [
            {"concepto": "Transferencias ARS", "valor": "Sin cargo"},
        ],
        "notas": [],
    },
    "balanz": {
        "fuente": "https://balanz.com",
        "scrape": False,
        "operacion": [
            {"instrumento": "Acciones / CEDEARs", "tiers": [
                {"nombre": "Estándar", "rango": "—", "comision": "0.50%"},
                {"nombre": "Premium",  "rango": "Alto volumen", "comision": "A convenir"},
            ]},
            {"instrumento": "Bonos / Letras / ONs", "tiers": [{"nombre": "Estándar", "rango": "—", "comision": "0.50%"}]},
            {"instrumento": "FCI", "tiers": [{"nombre": "Estándar", "rango": "—", "comision": "Sin cargo"}]},
            {"instrumento": "Dólar MEP", "tiers": [{"nombre": "Estándar", "rango": "—", "comision": "0.50%"}]},
        ],
        "acreencias": [
            {"concepto": "Pago de dividendos / rentas", "valor": "0.50%"},
        ],
        "transferencias": [
            {"concepto": "Transferencias ARS / USD", "valor": "Sin cargo"},
        ],
        "notas": [],
    },
    "allaria": {
        "fuente": "https://allaria.com.ar",
        "scrape": False,
        "operacion": [
            {"instrumento": "Acciones / CEDEARs", "tiers": [
                {"nombre": "Estándar", "rango": "—", "comision": "0.60%"},
            ]},
            {"instrumento": "Bonos / Letras / ONs", "tiers": [{"nombre": "Estándar", "rango": "—", "comision": "0.50%"}]},
            {"instrumento": "FCI", "tiers": [{"nombre": "Estándar", "rango": "—", "comision": "Sin cargo"}]},
            {"instrumento": "Opciones", "tiers": [{"nombre": "Estándar", "rango": "—", "comision": "0.50%"}]},
        ],
        "acreencias": [
            {"concepto": "Pago de dividendos / rentas", "valor": "0.50%"},
        ],
        "transferencias": [
            {"concepto": "Transferencias ARS", "valor": "Sin cargo"},
        ],
        "notas": ["Allaria también opera con futuros y opciones."],
    },
    "ppi": {
        "fuente": "https://ppi.com.ar",
        "scrape": False,
        "operacion": [
            {"instrumento": "Acciones / CEDEARs", "tiers": [
                {"nombre": "Estándar", "rango": "—", "comision": "0.50%"},
            ]},
            {"instrumento": "Bonos / Letras / ONs", "tiers": [{"nombre": "Estándar", "rango": "—", "comision": "0.40%"}]},
            {"instrumento": "FCI", "tiers": [{"nombre": "Estándar", "rango": "—", "comision": "Sin cargo"}]},
            {"instrumento": "Dólar MEP", "tiers": [{"nombre": "Estándar", "rango": "—", "comision": "0.40%"}]},
        ],
        "acreencias": [],
        "transferencias": [
            {"concepto": "Transferencias ARS / USD", "valor": "Sin cargo"},
        ],
        "notas": [],
    },
}


async def get_comisiones(alyc_id: str) -> dict:
    data = COMISIONES_DATA.get(alyc_id)
    if not data:
        return {}

    # IOL: try to live-scrape to get fresh data, fall back to hardcoded
    if data.get("scrape") and alyc_id == "iol":
        try:
            async with httpx.AsyncClient(timeout=8) as client:
                r = await client.get(
                    data["fuente"],
                    headers={"User-Agent": "Mozilla/5.0"},
                    follow_redirects=True,
                )
            soup = BeautifulSoup(r.text, "html.parser")
            for script in soup.find_all("script", type="application/ld+json"):
                try:
                    d = json.loads(script.string)
                except Exception:
                    continue
                if d.get("@type") == "FAQPage":
                    notas = []
                    for item in d.get("mainEntity", []):
                        notas.append({
                            "pregunta": item["name"],
                            "respuesta": item["acceptedAnswer"]["text"],
                        })
                    if notas:
                        result = dict(data)
                        result["faq"] = notas
                        result["scrape_ok"] = True
                        return result
        except Exception:
            pass

    return dict(data)

from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.db import init_db
from app.api.routes import market, portfolio, alycs, budget, auth

@asynccontextmanager
async def lifespan(app: FastAPI):
    await init_db()
    yield

app = FastAPI(
    title="alycApp API",
    description="Argentine market data: CEDEARs, ALYCs, dollar rates, portfolio",
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://localhost:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth.router)
app.include_router(market.router)
app.include_router(portfolio.router)
app.include_router(alycs.router)
app.include_router(budget.router)

@app.get("/")
def root():
    return {"app": "alycApp", "version": "1.0.0", "docs": "/docs"}

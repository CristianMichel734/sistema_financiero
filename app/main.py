from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.auth import router as auth_router
from app.api.admin import router as admin_router

from app.api import auth, admin, cargos, miembro_cargos
from app.api import pagos

from app.api import egreso

from app.api import dashboard

from app.api import dashboard_miembro

from app.api import historial_miembro

from app.api import reportes

from app.api import corte_caja


app = FastAPI(
    title="Sistema Financiero",
    version = "1.0.0"
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"]
)

app.include_router(auth_router, prefix="/api")
app.include_router(admin_router, prefix="/api")
app.include_router(cargos.router, prefix="/api")
app.include_router(miembro_cargos.router, prefix="/api")
app.include_router(pagos.router_admin, prefix ="/api")
app.include_router(pagos.router_miembro, prefix ="/api")
app.include_router(egreso.router, prefix="/api")
app.include_router(dashboard.router, prefix="/api")
app.include_router(dashboard_miembro.router, prefix="/api")
app.include_router(historial_miembro.router, prefix="/api")
app.include_router(reportes.router, prefix="/api")
app.include_router(corte_caja.router, prefix="/api")

@app.get("/")
def inicio():
    return{
        "mensaje": "Sistema Financiero"
    }

@app.get("/health")
def health():
    return{
        "status": "ok"
    }
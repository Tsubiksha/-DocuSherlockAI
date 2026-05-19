from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.config import configure_logging, get_settings
from app.database import init_db
from app.routes import auth, chat, collections, documents, ollama, search, stats


configure_logging()
settings = get_settings()
app = FastAPI(title=settings.app_name, version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://127.0.0.1:5173", "*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth.router)
app.include_router(collections.router)
app.include_router(documents.router)
app.include_router(chat.router)
app.include_router(ollama.router)
app.include_router(search.router)
app.include_router(stats.router)


@app.on_event("startup")
def on_startup() -> None:
    init_db()


@app.get("/health")
def health():
    return {
        "status": "ok",
        "app": settings.app_name,
        "ollama_base_url": settings.ollama_base_url,
        "default_model": settings.default_ollama_model,
    }

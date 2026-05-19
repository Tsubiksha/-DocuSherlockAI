from fastapi import APIRouter, HTTPException

from app.config import get_settings
from app.schemas import OllamaGenerateRequest, OllamaGenerateResponse
from app.services.model_router_service import ALLOWED_MODELS
from app.services.ollama_service import OllamaConnectionError, OllamaService


router = APIRouter(prefix="/ollama", tags=["ollama"])


@router.get("/models", response_model=list[str])
def ollama_models():
    try:
        return [model for model in OllamaService().list_models() if model in ALLOWED_MODELS]
    except OllamaConnectionError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc


@router.post("/generate", response_model=OllamaGenerateResponse)
def ollama_generate(request: OllamaGenerateRequest):
    settings = get_settings()
    model = request.model or settings.default_ollama_model
    try:
        response = OllamaService().generate(model=model, prompt=request.prompt, context=request.context)
    except OllamaConnectionError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc
    return OllamaGenerateResponse(model=model, response=response, done=True)

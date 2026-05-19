# DocuSherlock AI

Production-style multi-user RAG application: ChatGPT-style PDF assistant with JWT auth, collections, multi-PDF upload, ChromaDB semantic retrieval, Ollama generation, citations, web search hooks, and per-user chat history.

## Stack

- Backend: FastAPI, SQLite, SQLAlchemy, JWT, Passlib bcrypt, ChromaDB, PyMuPDF, Ollama HTTP API, Tavily/Brave-ready web search
- Frontend: React + Vite, React Router DOM, Axios, modern dark SaaS CSS

## CPU-Friendly Models

Use only these local Ollama models on this 16 GB CPU-only setup:

- Chat/RAG: `llama3.2:3b`
- Fast fallback: `phi3:mini`
- Coding/docs: `qwen2.5-coder:3b`
- Embeddings: `nomic-embed-text`

## Backend Routes

- `POST /auth/signup`
- `POST /auth/login`
- `GET /auth/me`
- `POST /collections`
- `GET /collections`
- `GET /collections/{id}`
- `DELETE /collections/{id}`
- `POST /documents/upload`
- `GET /documents`
- `GET /documents/{id}`
- `DELETE /documents/{id}`
- `POST /search`
- `POST /chat/sessions`
- `GET /chat/sessions`
- `GET /chat/sessions/{id}`
- `POST /chat/ask`
- `DELETE /chat/sessions/{id}`
- `GET /ollama/models`
- `POST /ollama/generate`
- `GET /stats`

## Run In VS Code

Open the project:

```powershell
cd C:\Users\Subiksha\OneDrive\Desktop\chatbot
code .
```

Start Ollama:

```powershell
ollama pull llama3.2:3b
ollama pull phi3:mini
ollama pull qwen2.5-coder:3b
ollama pull nomic-embed-text
ollama serve
```

Start the backend:

```powershell
cd backend
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
uvicorn app.main:app --reload
```

Start the frontend in a second terminal:

```powershell
cd frontend
npm install
npm run dev
```

Open:

```text
http://localhost:5173
```

## Notes

- Each user only retrieves their own vectors because ChromaDB searches are filtered by `user_id`.
- The first run backs up an older incompatible SQLite file as `docusherlock.backup-*.db` and creates the new authenticated schema.
- Installed Ollama models are fetched dynamically from `OLLAMA_BASE_URL/api/tags` and filtered to the approved small-model set.
- ChromaDB uses a separate `docusherlock_nomic_cosine_documents` collection for normalized `nomic-embed-text` embeddings.
- Set `TAVILY_API_KEY` or `BRAVE_SEARCH_API_KEY` in `backend/.env` to enable web/hybrid RAG.

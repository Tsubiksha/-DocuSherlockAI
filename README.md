# 🚀 DocuSherlock AI

## 📄 AI-Powered Multi-User RAG PDF Assistant

DocuSherlock AI is a production-style **Retrieval-Augmented Generation (RAG)** application that allows users to:

✅ Upload PDFs  
✅ Organize documents into collections  
✅ Perform semantic search  
✅ Ask AI questions from documents  
✅ Retrieve source citations  
✅ Maintain chat history  

The system behaves like a **ChatGPT-style AI document assistant** powered by local Ollama models and semantic retrieval.

---

# ✨ Features

## 🔐 Authentication System
- JWT-based Authentication
- User Signup/Login
- Protected Routes
- Secure Password Hashing using bcrypt

---

## 📂 Document Management
- Upload Multiple PDFs
- Organize PDFs into Collections
- Automatic PDF Indexing
- Delete & Manage Documents

---

## 🤖 AI-Powered RAG Chat
- Ask Questions from Uploaded PDFs
- Context-Aware AI Responses
- Citation-Based Answers
- Multiple Chat Sessions
- Persistent Chat History

---

## 🔎 Semantic Search
- Meaning-Based Search
- Keyword Search
- Hybrid Retrieval
- Similarity Score Filtering
- Collection & Document Filtering

---

## 🧠 Vector Database
- ChromaDB Vector Storage
- Cosine Similarity Search
- Metadata-Based Filtering
- Persistent Local Vector Database

---

## 🦙 Ollama AI Integration

| Model | Purpose |
|---|---|
| `llama3.2:3b` | Main RAG Chat Model |
| `phi3:mini` | Fast Fallback Model |
| `qwen2.5-coder:3b` | Coding/Technical Tasks |
| `nomic-embed-text` | Embedding Generation |

---

# 🛠️ Technology Stack

## Frontend
- React + Vite
- React Router DOM
- Axios
- TailwindCSS
- Lucide React Icons

---

## Backend
- FastAPI
- SQLAlchemy ORM
- SQLite
- JWT Authentication
- Pydantic
- PyMuPDF
- httpx

---

## AI & Retrieval
- Ollama
- ChromaDB
- nomic-embed-text Embeddings
- Hybrid Retrieval
- Cosine Similarity Search

---

# 🏗️ System Architecture

```text
User Query
    ↓
React Frontend
    ↓
FastAPI Backend
    ↓
RAG Pipeline
    ↓
ChromaDB Semantic Retrieval
    ↓
Ollama LLM Generation
    ↓
AI Response + Citations
```

---

# 📁 Project Structure

```bash
chatbot/
│
├── backend/
│   ├── app/
│   │   ├── routes/
│   │   ├── services/
│   │   ├── models/
│   │   ├── schemas/
│   │   ├── uploads/
│   │   ├── vector_db/
│   │   └── main.py
│   │
│   ├── requirements.txt
│   └── .env
│
├── frontend/
│   ├── src/
│   ├── public/
│   ├── package.json
│   └── vite.config.js
│
├── README.md
└── .gitignore
```

---

# ✂️ Chunking Strategy

The system uses advanced chunking techniques:

- ✅ Page-Aware Chunking
- ✅ Paragraph-First Splitting
- ✅ Sentence Fallback Splitting
- ✅ Character-Based Chunking
- ✅ Overlapping Chunks

## ⚙️ Chunk Configuration

```env
CHUNK_SIZE=900
CHUNK_OVERLAP=150
```

---

# 🧬 ChromaDB Metadata

Each vector stores metadata like:

```json
{
  "user_id": 1,
  "collection_id": 2,
  "document_id": 5,
  "filename": "sample.pdf",
  "page_number": 4,
  "chunk_index": 12
}
```

---

# 🔍 Search Modes

## Semantic Search
Uses vector similarity embeddings.

## Keyword Search
Uses exact text matching.

## Hybrid Search
Combines:
- Semantic Retrieval
- Keyword Ranking
- Reranking

---

# ⚙️ Environment Variables

Create a `.env` file inside `backend/`

```env
APP_NAME=DocuSherlock AI

DEFAULT_OLLAMA_MODEL=llama3.2:3b
OLLAMA_BASE_URL=http://localhost:11434

JWT_SECRET_KEY=change-this-secret-in-production
JWT_ALGORITHM=HS256
ACCESS_TOKEN_EXPIRE_MINUTES=1440

EMBEDDING_MODEL=nomic-embed-text

PRIMARY_CHAT_MODEL=llama3.2:3b
FALLBACK_CHAT_MODEL=phi3:mini
CODING_CHAT_MODEL=qwen2.5-coder:3b

WEB_SEARCH_PROVIDER=tavily
TAVILY_API_KEY=
BRAVE_SEARCH_API_KEY=

MAX_UPLOAD_MB=25

CHROMA_COLLECTION=docusherlock_nomic_cosine_documents

DATABASE_URL=sqlite:///./docusherlock.db

RETRIEVAL_TOP_K=8
LOW_CONFIDENCE_THRESHOLD=0.55

WEB_SEARCH_ENABLED=true
```

---

# 🚀 Installation Guide

# 1️⃣ Clone Repository

```bash
git clone https://github.com/YOUR_USERNAME/DocuSherlockAI.git

cd DocuSherlockAI
```

---

# 2️⃣ Install Ollama

Download Ollama:

🔗 https://ollama.com/download

Verify installation:

```bash
ollama list
```

---

# 3️⃣ Pull Required Models

```bash
ollama pull llama3.2:3b

ollama pull phi3:mini

ollama pull qwen2.5-coder:3b

ollama pull nomic-embed-text
```

---

# 4️⃣ Backend Setup

Move to backend:

```bash
cd backend
```

Create virtual environment:

```bash
python -m venv .venv
```

Activate virtual environment (Windows):

```bash
.venv\Scripts\activate
```

Install dependencies:

```bash
pip install -r requirements.txt
```

---

# 5️⃣ Run Backend

```bash
uvicorn app.main:app --reload
```

Backend URL:

```text
http://127.0.0.1:8000
```

Swagger API Docs:

```text
http://127.0.0.1:8000/docs
```

---

# 6️⃣ Frontend Setup

Move to frontend:

```bash
cd frontend
```

Install dependencies:

```bash
npm install
```

Run frontend:

```bash
npm run dev
```

Frontend URL:

```text
http://localhost:5173
```

---

# 🔄 How The RAG Pipeline Works

## Step 1
📄 User uploads PDF

## Step 2
📝 PDF text extracted using PyMuPDF

## Step 3
✂️ Text split into chunks

## Step 4
🧠 Embeddings generated using `nomic-embed-text`

## Step 5
🗂️ Vectors stored in ChromaDB

## Step 6
❓ User asks question

## Step 7
🔎 Relevant chunks retrieved

## Step 8
🤖 Ollama generates grounded response

## Step 9
📚 Chatbot returns:
- AI Answer
- Citations
- Source Pages

---

# 📌 Sample Features

## 💬 Chat Features
- New Chat
- Rename Chat
- Delete Chat
- Chat History
- Mode Selection

---

## 🔍 Search Features
- Semantic Search
- Hybrid Retrieval
- Similarity Filtering
- PDF Source Preview

---

## ⚙️ Settings Features
- Model Selection
- Temperature Control
- Similarity Threshold
- Retrieval Configuration

---

# 🔐 Security Features

- JWT Authentication
- Password Hashing
- Protected APIs
- User-Isolated Vector Filtering
- Metadata-Based Retrieval Security

---

# ⚡ Performance Optimizations

- Recursive Chunking
- Overlapping Chunks
- Top-K Retrieval
- Hybrid Retrieval
- Persistent Vector Database
- Reranking

---

# 🚧 Future Enhancements

- OCR Support
- Multi-format Documents
- GPU Acceleration
- Multi-modal RAG
- Real-time Streaming
- Team Workspaces
- Cloud Deployment

---

# 👩‍💻 Author

## Subiksha T

AI/ML & Full Stack Developer

Built using:
- FastAPI
- React
- Ollama
- ChromaDB
- Semantic Retrieval
- Local LLMs

---

# ⭐ License

This project is for educational and learning purposes.

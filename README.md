DocuSherlock AI
AI-Powered Multi-User RAG PDF Assistant

DocuSherlock AI is a production-style Retrieval-Augmented Generation (RAG) application that allows users to upload PDFs, organize them into collections, perform semantic search, and interact with AI using local Ollama models.

The system combines:

FastAPI backend
React frontend
ChromaDB vector database
Ollama local LLMs
Hybrid semantic retrieval
JWT authentication
SQLite relational database

The application behaves like a ChatGPT-style AI document assistant with citation-based answers.

Features
Authentication System
User Signup/Login
JWT-based authentication
Password hashing with bcrypt
Protected routes
Document Management
Upload multiple PDFs
Organize PDFs into collections
Delete and manage documents
Automatic PDF indexing
AI-Powered RAG Chat
Ask questions from uploaded PDFs
AI answers grounded using document context
Source citations with filename and page number
Chat history persistence
Multiple chat sessions
Semantic Search
Meaning-based semantic retrieval
Keyword search
Hybrid search
Similarity score filtering
Collection/document filtering
Vector Database
ChromaDB vector storage
Cosine similarity search
Metadata filtering
Persistent local vector database
Ollama AI Integration

Supports local CPU-friendly models:

Model	Purpose
llama3.2:3b	Main RAG chatbot
phi3:mini	Fast fallback model
qwen2.5-coder:3b	Coding/document tasks
nomic-embed-text	Embedding generation
Technology Stack
Frontend
React + Vite
React Router DOM
Axios
TailwindCSS
Lucide React Icons
Backend
FastAPI
SQLAlchemy ORM
SQLite
JWT Authentication
Pydantic
PyMuPDF
httpx
AI & Retrieval
Ollama
ChromaDB
nomic-embed-text embeddings
Hybrid Retrieval
Cosine Similarity Search
System Architecture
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
Project Structure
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
Chunking Strategy

The project uses advanced chunking techniques:

Page-aware chunking
Paragraph-first splitting
Sentence fallback splitting
Character-based chunking
Overlapping chunks
Chunk Configuration
CHUNK_SIZE=900
CHUNK_OVERLAP=150
ChromaDB Metadata

Each vector stores metadata:

{
  "user_id": 1,
  "collection_id": 2,
  "document_id": 5,
  "filename": "sample.pdf",
  "page_number": 4,
  "chunk_index": 12
}
Semantic Search Modes
Semantic Search

Uses vector similarity embeddings.

Keyword Search

Uses direct text matching.

Hybrid Search

Combines:

semantic retrieval
keyword ranking
reranking
Environment Variables

Create a .env file inside backend/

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
Installation Guide
1. Clone Repository
git clone https://github.com/YOUR_USERNAME/DocuSherlockAI.git
cd DocuSherlockAI
2. Install Ollama

Download Ollama:

Windows: https://ollama.com/download

After installation verify:

ollama list
3. Pull Required Models
ollama pull llama3.2:3b

ollama pull phi3:mini

ollama pull qwen2.5-coder:3b

ollama pull nomic-embed-text
4. Backend Setup

Move to backend:

cd backend

Create virtual environment:

python -m venv .venv

Activate environment:

Windows
.venv\Scripts\activate

Install dependencies:

pip install -r requirements.txt
5. Run Backend
uvicorn app.main:app --reload

Backend runs at:

http://127.0.0.1:8000

Swagger docs:

http://127.0.0.1:8000/docs
6. Frontend Setup

Move to frontend:

cd frontend

Install packages:

npm install

Run frontend:

npm run dev

Frontend runs at:

http://localhost:5173
How The RAG Pipeline Works
Step 1

User uploads PDF.

Step 2

PDF text extracted using PyMuPDF.

Step 3

Text split into chunks.

Step 4

Embeddings generated using:

nomic-embed-text
Step 5

Vectors stored in ChromaDB.

Step 6

User asks question.

Step 7

Relevant chunks retrieved using semantic similarity.

Step 8

Ollama generates grounded response.

Step 9

Chatbot returns:

AI answer
citations
source pages
Sample Features
Chat Features
New Chat
Rename Chat
Delete Chat
Chat History
Mode Selection
Search Features
Semantic Search
Hybrid Retrieval
Similarity Filtering
PDF Source Preview
Settings Features
Model Selection
Temperature Control
Similarity Threshold
Retrieval Configuration
Future Enhancements
Multi-format document support
OCR support
Real-time streaming responses
GPU acceleration
Multi-modal RAG
Cloud deployment
Team workspaces
Security Features
JWT authentication
Password hashing
User-isolated vector filtering
Protected APIs
Metadata-based retrieval filtering
Performance Optimizations
Recursive chunking
Overlapping chunks
Top-K retrieval
Reranking
Hybrid retrieval
Persistent vector database
Author
Subiksha T

AI/ML & Full Stack Developer

Built as a production-style local RAG application using:

FastAPI
React
Ollama
ChromaDB
Semantic Retrieval
Local LLMs

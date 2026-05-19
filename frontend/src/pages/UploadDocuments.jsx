import { useEffect, useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { Download, FileText, FolderInput, RefreshCw, Search, Sparkles, Trash2 } from "lucide-react";

import Header from "../components/Header.jsx";
import Sidebar from "../components/Sidebar.jsx";
import UploadBox from "../components/UploadBox.jsx";
import { chatApi, collectionApi, documentApi } from "../api/api.js";

export default function UploadDocuments() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const [collections, setCollections] = useState([]);
  const [sessions, setSessions] = useState([]);
  const [documents, setDocuments] = useState([]);
  const [collectionId, setCollectionId] = useState(params.get("collection") || "");
  const [selectedModel, setSelectedModel] = useState("");
  const [files, setFiles] = useState([]);
  const [progress, setProgress] = useState(0);
  const [indexStatus, setIndexStatus] = useState(null);
  const [documentQuery, setDocumentQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [busy, setBusy] = useState(false);
  const [actionBusy, setActionBusy] = useState(null);
  const [message, setMessage] = useState("");

  async function load() {
    const [c, s, d, status] = await Promise.all([collectionApi.list(), chatApi.sessions(), documentApi.list(), documentApi.indexStatus()]);
    setCollections(c);
    setSessions(s);
    setDocuments(d);
    setIndexStatus(status);
  }

  useEffect(() => { load(); }, []);

  async function upload() {
    if (!files.length) return;
    setBusy(true);
    setProgress(5);
    setMessage("Uploading and indexing PDFs...");
    try {
      const result = await documentApi.upload(files, collectionId, setProgress);
      setFiles([]);
      setMessage(`${result.documents.length} PDF${result.documents.length === 1 ? "" : "s"} indexed with ${result.chunks_created} chunks.`);
      await load();
    } finally {
      setBusy(false);
      setProgress(0);
    }
  }

  async function reindex() {
    setActionBusy("reindex");
    setMessage("Rebuilding Chroma vectors from SQLite chunks...");
    try {
      const result = await documentApi.reindex();
      setMessage(`Reindex complete. ${result.vector_count} vectors are available.`);
      await load();
    } finally {
      setActionBusy(null);
    }
  }

  async function renameDocument(doc) {
    const title = window.prompt("Rename document", doc.title || doc.filename);
    if (!title?.trim()) return;
    setActionBusy(`rename-${doc.id}`);
    try {
      const updated = await documentApi.update(doc.id, { title: title.trim() });
      setDocuments((items) => items.map((item) => item.id === doc.id ? { ...item, ...updated } : item));
      setMessage("Document renamed.");
    } finally {
      setActionBusy(null);
    }
  }

  async function moveDocument(doc, nextCollectionId) {
    if (!nextCollectionId || Number(nextCollectionId) === Number(doc.collection_id)) return;
    setActionBusy(`move-${doc.id}`);
    try {
      const updated = await documentApi.update(doc.id, { collection_id: Number(nextCollectionId) });
      setDocuments((items) => items.map((item) => item.id === doc.id ? { ...item, ...updated } : item));
      setMessage("Document moved. Chroma metadata was updated too.");
    } finally {
      setActionBusy(null);
    }
  }

  async function deleteDocument(doc) {
    const confirmed = window.confirm(`Delete "${doc.filename}"?\n\nThis removes the PDF, SQLite chunks, and ChromaDB vectors.`);
    if (!confirmed) return;
    setActionBusy(`delete-${doc.id}`);
    try {
      await documentApi.remove(doc.id);
      setDocuments((items) => items.filter((item) => item.id !== doc.id));
      setMessage("Document deleted and vectors removed from ChromaDB.");
      await load();
    } finally {
      setActionBusy(null);
    }
  }

  async function openDocument(doc) {
    setActionBusy(`open-${doc.id}`);
    try {
      const blob = await documentApi.download(doc.id);
      const url = URL.createObjectURL(blob);
      window.open(url, "_blank", "noopener,noreferrer");
      setTimeout(() => URL.revokeObjectURL(url), 30000);
    } finally {
      setActionBusy(null);
    }
  }

  const collectionMap = useMemo(() => new Map(collections.map((collection) => [collection.id, collection.name])), [collections]);

  const filteredDocuments = documents.filter((doc) => {
    const text = `${doc.filename} ${doc.title}`.toLowerCase();
    const matchesText = text.includes(documentQuery.toLowerCase());
    const matchesCollection = !collectionId || String(doc.collection_id) === String(collectionId);
    const matchesStatus = !statusFilter || doc.status === statusFilter;
    return matchesText && matchesCollection && matchesStatus;
  });

  const totalChunks = documents.reduce((sum, doc) => sum + (doc.total_chunks || 0), 0);
  const indexedCount = documents.filter((doc) => doc.status === "indexed").length;

  return (
    <div className="app-layout">
      <Sidebar sessions={sessions} selectedModel={selectedModel} stats={{ total_pdfs: documents.length, total_chunks: totalChunks }} />
      <main className="content-wide">
        <section className="content">
          <Header title="Documents" collections={collections} selectedCollection={collectionId} onCollectionChange={setCollectionId} selectedModel={selectedModel} onModelChange={setSelectedModel} />

          <section className="document-manager">
            <div className="document-toolbar panel">
              <div>
                <small>Library status</small>
                <h2>{documents.length} PDFs - {totalChunks} chunks</h2>
              </div>
              <div className="document-toolbar-actions">
                <span>{indexedCount} indexed</span>
                <button onClick={reindex} disabled={actionBusy === "reindex"}><RefreshCw size={15} /> Reindex vectors</button>
              </div>
            </div>

            <div className="document-kpis">
              <article>
                <span>Total PDFs</span>
                <strong>{documents.length}</strong>
              </article>
              <article>
                <span>Indexed</span>
                <strong>{indexedCount}</strong>
              </article>
              <article>
                <span>Chunks</span>
                <strong>{totalChunks}</strong>
              </article>
              <article>
                <span>Collections</span>
                <strong>{collections.length}</strong>
              </article>
            </div>

            <section className="upload-workspace">
              <section className="panel compact-upload-panel">
                <div className="section-heading">
                  <div><Sparkles size={17} /><h2>Upload and index</h2></div>
                  <small>{collectionId ? collectionMap.get(Number(collectionId)) || "Collection selected" : "General collection"}</small>
                </div>
                <UploadBox files={files} setFiles={setFiles} onUpload={upload} progress={progress} busy={busy} />
                {(message || indexStatus) && (
                  <div className="index-status">
                    {message && <strong>{message}</strong>}
                    {indexStatus && <span>SQLite chunks: {indexStatus.db_chunks}</span>}
                    {indexStatus && <span>Chroma vectors: {indexStatus.vector_chunks}</span>}
                    {indexStatus?.repaired && <strong>Index repaired</strong>}
                  </div>
                )}
              </section>

              <section className="panel document-table-panel">
                <div className="section-heading document-heading">
                  <div><FileText size={17} /><h2>Document library</h2></div>
                  <div className="document-filters">
                    <div className="table-search"><Search size={14} /><input value={documentQuery} onChange={(e) => setDocumentQuery(e.target.value)} placeholder="Search PDFs" /></div>
                    <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
                      <option value="">All statuses</option>
                      <option value="indexed">Indexed</option>
                      <option value="processing">Processing</option>
                      <option value="failed">Failed</option>
                    </select>
                  </div>
                </div>

                <div className="document-table enhanced">
                  {filteredDocuments.map((doc) => (
                    <div className="document-row document-card" key={doc.id}>
                      <span className="doc-title"><FileText size={15} /><span><strong>{doc.title || doc.filename}</strong><small>{doc.filename}</small></span></span>
                      <span className="doc-meta">
                        <em>{collectionMap.get(doc.collection_id) || "General"}</em>
                        <em className="status-badge">{doc.status}</em>
                        <em>{doc.total_pages} pages</em>
                        <em>{doc.total_chunks} chunks</em>
                      </span>
                      <span className="doc-actions">
                        <button onClick={() => openDocument(doc)} disabled={actionBusy === `open-${doc.id}`}><Download size={14} /> Open</button>
                        <button className="danger-lite" onClick={() => deleteDocument(doc)} disabled={actionBusy === `delete-${doc.id}`}><Trash2 size={14} /> Delete</button>
                        <button onClick={() => renameDocument(doc)} disabled={actionBusy === `rename-${doc.id}`}>Rename</button>
                        <select value={doc.collection_id} onChange={(event) => moveDocument(doc, event.target.value)} disabled={actionBusy === `move-${doc.id}`}>
                          {collections.map((collection) => <option key={collection.id} value={collection.id}>{collection.name}</option>)}
                        </select>
                        <button onClick={() => navigate(`/chat?new=1&documents=${doc.id}`)}>Ask AI</button>
                      </span>
                    </div>
                  ))}
                  {!filteredDocuments.length && (
                    <div className="empty-table">
                      <FolderInput size={24} />
                      <strong>No documents found</strong>
                      <span>Upload PDFs or adjust the filters to see your library.</span>
                    </div>
                  )}
                </div>
              </section>
            </section>
          </section>
        </section>
      </main>
    </div>
  );
}

import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Boxes, FileText, FolderPlus, Layers3, MessageSquare, Search, Trash2, UploadCloud } from "lucide-react";

import Header from "../components/Header.jsx";
import Sidebar from "../components/Sidebar.jsx";
import { chatApi, collectionApi } from "../api/api.js";

export default function Collections() {
  const navigate = useNavigate();
  const [collections, setCollections] = useState([]);
  const [sessions, setSessions] = useState([]);
  const [selectedModel, setSelectedModel] = useState("");
  const [form, setForm] = useState({ name: "", description: "" });

  async function load() {
    setCollections(await collectionApi.list());
    setSessions(await chatApi.sessions());
  }

  useEffect(() => { load(); }, []);

  async function create(event) {
    event.preventDefault();
    await collectionApi.create(form);
    setForm({ name: "", description: "" });
    load();
  }

  async function remove(id) {
    const confirmed = window.confirm("Delete this collection and its documents?");
    if (!confirmed) return;
    await collectionApi.remove(id);
    load();
  }

  const totalDocuments = collections.reduce((sum, collection) => sum + (collection.document_count || 0), 0);
  const totalChunks = collections.reduce((sum, collection) => sum + (collection.chunk_count || 0), 0);

  return (
    <div className="app-layout">
      <Sidebar sessions={sessions} selectedModel={selectedModel} />
      <main className="content-wide">
        <section className="content">
          <Header title="Collections" collections={collections} selectedModel={selectedModel} onModelChange={setSelectedModel} />
          <section className="collections-page">
            <div className="collections-summary">
              <article>
                <span><Boxes size={15} /> Collections</span>
                <strong>{collections.length}</strong>
                <small>Knowledge spaces</small>
              </article>
              <article>
                <span><FileText size={15} /> PDFs</span>
                <strong>{totalDocuments}</strong>
                <small>Source files</small>
              </article>
              <article>
                <span><Layers3 size={15} /> Chunks</span>
                <strong>{totalChunks}</strong>
                <small>Indexed text units</small>
              </article>
            </div>

            <form className="panel form-panel collection-create-panel" onSubmit={create}>
              <div className="collection-create-copy">
                <span><FolderPlus size={18} /></span>
                <small>Knowledge folders</small>
                <h2>Create a collection</h2>
                <p className="muted">Group related PDFs so chat and search can stay focused.</p>
              </div>
              <div className="collection-form-grid">
                <label>
                  <span>Name</span>
                  <input placeholder="Research Papers" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
                </label>
                <label>
                  <span>Description</span>
                  <textarea placeholder="Short description" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
                </label>
                <button>Create collection</button>
              </div>
            </form>

            <section className="collections-grid">
              {collections.map((collection) => (
                <article className="collection-card" key={collection.id}>
                  <div className="collection-card-head">
                    <div className="collection-icon">{collection.name?.[0]?.toUpperCase() || "C"}</div>
                    <div>
                      <strong>{collection.name}</strong>
                      <small>Updated {new Date(collection.updated_at || collection.created_at).toLocaleDateString()}</small>
                    </div>
                  </div>
                  <p>{collection.description || "No description yet."}</p>
                  <div className="collection-stats">
                    <span><FileText size={12} /> {collection.document_count} PDFs</span>
                    <span><Layers3 size={12} /> {collection.chunk_count} chunks</span>
                  </div>
                  <div className="card-actions">
                    <button onClick={() => navigate(`/chat?collection=${collection.id}`)}><MessageSquare size={14} /> Ask AI</button>
                    <button onClick={() => navigate(`/upload?collection=${collection.id}`)}><UploadCloud size={14} /> Upload</button>
                    <button onClick={() => navigate(`/search?collection=${collection.id}`)}><Search size={14} /> Search</button>
                    <button className="ghost-danger" onClick={() => remove(collection.id)}><Trash2 size={14} /> Delete</button>
                  </div>
                </article>
              ))}
              {!collections.length && (
                <div className="collections-empty panel">
                  <div className="collection-icon">C</div>
                  <h2>No collections yet</h2>
                  <p className="muted">Create your first collection to organize PDFs by project, topic, class, or report set.</p>
                </div>
              )}
            </section>
          </section>
        </section>
      </main>
    </div>
  );
}

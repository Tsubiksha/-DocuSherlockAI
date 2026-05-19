import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { FileSearch, FolderPlus, Library, MessageSquare, UploadCloud } from "lucide-react";

import Header from "../components/Header.jsx";
import Sidebar from "../components/Sidebar.jsx";
import { chatApi, collectionApi, statsApi } from "../api/api.js";

export default function Dashboard() {
  const [stats, setStats] = useState({ total_collections: 0, total_pdfs: 0, total_chunks: 0, total_chats: 0, active_model: "llama3.2:3b" });
  const [collections, setCollections] = useState([]);
  const [sessions, setSessions] = useState([]);
  const [selectedModel, setSelectedModel] = useState("");

  useEffect(() => {
    Promise.all([statsApi.get(), collectionApi.list(), chatApi.sessions()]).then(([s, c, ch]) => {
      setStats(s);
      setCollections(c);
      setSessions(ch);
    });
  }, []);

  const recentCollections = collections.slice(0, 3);
  const recentSessions = sessions.slice(0, 4);

  return (
    <div className="app-layout">
      <Sidebar sessions={sessions} selectedModel={selectedModel || stats.active_model} stats={stats} />
      <main className="content-wide">
        <section className="content dashboard-page">
          <Header title="Dashboard" />

          <section className="dashboard-hero panel">
            <div>
              <span className="eyebrow">DocuSherlock AI</span>
              <h2>Your private PDF intelligence workspace</h2>
              <p>Upload documents, organize them into collections, search by meaning, and ask grounded questions with citations.</p>
              <div className="hero-actions">
                <Link to="/chat"><MessageSquare size={16} /> Start chat</Link>
                <Link to="/upload"><UploadCloud size={16} /> Upload PDFs</Link>
              </div>
            </div>
          </section>

          <section className="metric-grid dashboard-metrics">
            <Metric icon={<Library size={18} />} label="Collections" value={stats.total_collections} caption="Organized knowledge spaces" />
            <Metric icon={<UploadCloud size={18} />} label="PDFs" value={stats.total_pdfs} caption="Uploaded source files" />
            <Metric icon={<FileSearch size={18} />} label="Chunks" value={stats.total_chunks} caption="Indexed retrieval units" />
            <Metric icon={<MessageSquare size={18} />} label="Chats" value={stats.total_chats} caption="Saved conversations" />
          </section>

          <section className="dashboard-grid">
            <section className="panel dashboard-card">
              <div className="dashboard-card-head">
                <div>
                  <small>Next actions</small>
                  <h2>Continue your workflow</h2>
                </div>
              </div>
              <div className="quick-grid dashboard-actions">
                <Link to="/collections"><FolderPlus size={16} /> Create collection</Link>
                <Link to="/upload"><UploadCloud size={16} /> Upload PDFs</Link>
                <Link to="/chat"><MessageSquare size={16} /> Ask AI</Link>
                <Link to="/search"><FileSearch size={16} /> Semantic search</Link>
              </div>
            </section>

            <section className="panel dashboard-card">
              <div className="dashboard-card-head">
                <div>
                  <small>Recent collections</small>
                  <h2>Knowledge spaces</h2>
                </div>
                <Link to="/collections">View all</Link>
              </div>
              <div className="dashboard-list">
                {recentCollections.map((collection) => (
                  <Link to={`/upload?collection=${collection.id}`} className="dashboard-list-item" key={collection.id}>
                    <span>{collection.name?.[0]?.toUpperCase() || "C"}</span>
                    <div>
                      <strong>{collection.name}</strong>
                      <small>{collection.document_count} PDFs - {collection.chunk_count} chunks</small>
                    </div>
                  </Link>
                ))}
                {!recentCollections.length && <EmptyLine text="No collections yet. Create one to organize your PDFs." />}
              </div>
            </section>

            <section className="panel dashboard-card">
              <div className="dashboard-card-head">
                <div>
                  <small>Recent chats</small>
                  <h2>Conversation history</h2>
                </div>
                <Link to="/chat">Open chat</Link>
              </div>
              <div className="dashboard-list">
                {recentSessions.map((session) => (
                  <Link to={`/chat?session=${session.id}`} className="dashboard-list-item" key={session.id}>
                    <span><MessageSquare size={15} /></span>
                    <div>
                      <strong>{session.title || "Untitled chat"}</strong>
                      <small>{session.created_at ? new Date(session.created_at).toLocaleDateString() : "Recent"}</small>
                    </div>
                  </Link>
                ))}
                {!recentSessions.length && <EmptyLine text="No chats yet. Ask a question to start your first session." />}
              </div>
            </section>
          </section>
        </section>
      </main>
    </div>
  );
}

function Metric({ icon, label, value, caption }) {
  return (
    <article className="metric-card dashboard-metric">
      <div>{icon}<span>{label}</span></div>
      <strong>{value}</strong>
      <small>{caption}</small>
    </article>
  );
}

function EmptyLine({ text }) {
  return <div className="dashboard-empty">{text}</div>;
}

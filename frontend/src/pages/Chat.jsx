import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";

import ChatMessage from "../components/ChatMessage.jsx";
import Header from "../components/Header.jsx";
import Sidebar from "../components/Sidebar.jsx";
import { chatApi, collectionApi, documentApi, statsApi } from "../api/api.js";

export default function Chat() {
  const [params] = useSearchParams();
  const [collections, setCollections] = useState([]);
  const [documents, setDocuments] = useState([]);
  const [sessions, setSessions] = useState([]);
  const [stats, setStats] = useState(null);
  const [activeSession, setActiveSession] = useState(null);
  const [collectionId, setCollectionId] = useState(params.get("collection") || "");
  const [selectedModel, setSelectedModel] = useState("");
  const [mode, setMode] = useState("auto");
  const [question, setQuestion] = useState("");
  const [selectedDocuments, setSelectedDocuments] = useState([]);
  const [uploading, setUploading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [newChatNonce, setNewChatNonce] = useState(0);
  const autoAskedRef = useRef("");
  const citations = activeSession?.messages?.flatMap((message) => message.citations || []) || [];
  const webEnabled = mode === "web_search" || mode === "hybrid";

  async function load() {
    const [c, s, d, st] = await Promise.all([collectionApi.list(), chatApi.sessions(), documentApi.list(), statsApi.get()]);
    setCollections(c);
    setSessions(s);
    setDocuments(d);
    setStats(st);
    if (!activeSession && s[0]) setActiveSession(await chatApi.getSession(s[0].id));
  }

  useEffect(() => { load(); }, []);
  useEffect(() => {
    const sessionId = params.get("session");
    const documentIds = params.get("documents");
    const incomingQuestion = params.get("question");
    const parsedDocumentIds = documentIds?.split(",").map((id) => Number(id)).filter(Boolean) || [];
    if (params.get("new")) startFreshChat();
    else if (sessionId) openSession(Number(sessionId));
    if (documentIds) {
      setSelectedDocuments(parsedDocumentIds);
    }
    if (incomingQuestion && autoAskedRef.current !== incomingQuestion) {
      autoAskedRef.current = incomingQuestion;
      const decodedQuestion = decodeURIComponent(incomingQuestion);
      setQuestion(decodedQuestion);
      setTimeout(() => submitQuestion(decodedQuestion, {
        forceNew: Boolean(params.get("new")),
        collectionId: params.get("collection") || "",
        documentIds: parsedDocumentIds,
      }), 120);
    }
  }, [params]);

  function startFreshChat() {
    setActiveSession(null);
    setSelectedDocuments([]);
    setQuestion("");
    setNewChatNonce((value) => value + 1);
    setTimeout(() => document.querySelector(".chat-composer input")?.focus(), 60);
  }

  async function newChat() {
    startFreshChat();
  }

  async function openSession(id) {
    setActiveSession(await chatApi.getSession(id));
  }

  async function deleteSession(id) {
    await chatApi.deleteSession(id);
    setSessions((items) => items.filter((session) => session.id !== id));
    if (activeSession?.id === id) startFreshChat();
  }

  async function renameSession(id, title) {
    const updated = await chatApi.updateSession(id, { title });
    setSessions((items) => items.map((session) => session.id === id ? { ...session, title: updated.title } : session));
    if (activeSession?.id === id) setActiveSession(updated);
  }

  async function submitQuestion(text, options = {}) {
    if (!text.trim()) return;
    setQuestion("");
    setBusy(true);
    const targetSession = options.forceNew ? null : activeSession;
    const targetDocuments = options.documentIds?.length ? options.documentIds : selectedDocuments;
    const targetCollection = options.collectionId || collectionId || targetSession?.collection_id || null;
    const optimistic = {
      ...(targetSession || { messages: [] }),
      messages: [...(targetSession?.messages || []), { id: `u-${Date.now()}`, role: "user", content: text, citations: [] }],
    };
    setActiveSession(optimistic);
    try {
      const response = await chatApi.ask({
        session_id: targetSession?.id,
        collection_id: targetCollection,
        document_ids: targetDocuments.length ? targetDocuments : null,
        question: text,
        model: selectedModel,
        mode,
      });
      setActiveSession(response.session);
      load();
    } catch (error) {
      setActiveSession({
        ...optimistic,
        messages: [...optimistic.messages, { id: `e-${Date.now()}`, role: "assistant", content: error.response?.data?.detail || "Unable to answer right now.", citations: [] }],
      });
    } finally {
      setBusy(false);
    }
  }

  async function ask(event) {
    event.preventDefault();
    submitQuestion(question.trim());
  }

  async function uploadFromChat(event) {
    const files = [...event.target.files].filter((file) => file.name.toLowerCase().endsWith(".pdf"));
    if (!files.length) return;
    setUploading(true);
    try {
      const result = await documentApi.upload(files, collectionId || null);
      const ids = result.documents.map((doc) => doc.id);
      setSelectedDocuments((current) => [...new Set([...current, ...ids])]);
      await load();
    } finally {
      setUploading(false);
      event.target.value = "";
    }
  }

  function toggleDocument(id) {
    setSelectedDocuments((current) => current.includes(id) ? current.filter((item) => item !== id) : [...current, id]);
  }

  return (
    <div className="app-layout">
      <Sidebar
        sessions={sessions}
        activeSessionId={activeSession?.id}
        onNewChat={newChat}
        onOpenSession={openSession}
        onDeleteSession={deleteSession}
        onRenameSession={renameSession}
        selectedModel={selectedModel}
        stats={stats}
      />
      <main className="content-wide">
        <section className="content chat-content">
          <Header title="Chat" collections={collections} selectedCollection={collectionId} onCollectionChange={setCollectionId} selectedModel={selectedModel} onModelChange={setSelectedModel} />
          <div className="mode-row">
            <select value={mode} onChange={(e) => setMode(e.target.value)}>
              <option value="auto">Auto</option>
              <option value="all_documents">All Documents</option>
              <option value="collection">Collection</option>
              <option value="selected_documents">Selected Documents</option>
              <option value="web_search">Web Search</option>
              <option value="hybrid">Hybrid</option>
              <option value="coding">Coding</option>
            </select>
            <select value="" onChange={(e) => e.target.value && toggleDocument(Number(e.target.value))}>
              <option value="">Select documents</option>
              {documents
                .filter((doc) => !collectionId || String(doc.collection_id) === String(collectionId))
                .map((doc) => <option key={doc.id} value={doc.id}>{doc.filename}</option>)}
            </select>
          </div>
          {!!selectedDocuments.length && (
            <div className="document-chips">
              {selectedDocuments.map((id) => {
                const doc = documents.find((item) => item.id === id);
                return <button key={id} onClick={() => toggleDocument(id)}>{doc?.filename || `Document ${id}`} x</button>;
              })}
            </div>
          )}
          <section className="chat-window">
            <div className="messages">
              {activeSession?.messages?.length ? activeSession.messages.map((message) => <ChatMessage key={message.id} message={message} />) : (
                <div className="empty-state">Start a new chat and ask about your uploaded PDFs.</div>
              )}
              {busy && <div className="typing-indicator"><span /><span /><span /> DocuSherlock is reading sources</div>}
            </div>
            <form className="chat-composer" onSubmit={ask}>
              <label className="attachment-button">
                +
                <input type="file" accept="application/pdf,.pdf" multiple onChange={uploadFromChat} />
              </label>
              <input key={newChatNonce} value={question} onChange={(e) => setQuestion(e.target.value)} placeholder="Ask DocuSherlock about your documents..." />
              <label className="web-toggle">
                <input
                  type="checkbox"
                  checked={webEnabled}
                  onChange={(event) => setMode(event.target.checked ? "web_search" : "auto")}
                />
                Web
              </label>
              <button disabled={busy || uploading}>{uploading ? "Indexing" : "Send"}</button>
            </form>
          </section>
        </section>
      </main>
    </div>
  );
}

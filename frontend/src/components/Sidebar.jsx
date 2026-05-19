import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { NavLink, useNavigate } from "react-router-dom";
import {
  AlertTriangle,
  BarChart3,
  Check,
  ChevronLeft,
  ChevronRight,
  Edit3,
  Folder,
  LogOut,
  MessageSquare,
  Moon,
  Pin,
  Plus,
  Search,
  Settings,
  Sun,
  Trash2,
  UploadCloud,
  X,
} from "lucide-react";

import { useAuth } from "../context/AuthContext.jsx";

function groupSessions(sessions) {
  const groups = { Today: [], Yesterday: [], Earlier: [] };
  const today = new Date();
  const yesterday = new Date();
  yesterday.setDate(today.getDate() - 1);

  sessions.forEach((session) => {
    const date = new Date(session.created_at);
    if (date.toDateString() === today.toDateString()) groups.Today.push(session);
    else if (date.toDateString() === yesterday.toDateString()) groups.Yesterday.push(session);
    else groups.Earlier.push(session);
  });

  return groups;
}

export default function Sidebar({
  sessions = [],
  onNewChat,
  onOpenSession,
  onDeleteSession,
  onRenameSession,
  activeSessionId,
}) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [collapsed, setCollapsed] = useState(false);
  const [query, setQuery] = useState("");
  const [editingId, setEditingId] = useState(null);
  const [editingTitle, setEditingTitle] = useState("");
  const [confirmDelete, setConfirmDelete] = useState(null);
  const [pinned, setPinned] = useState([]);
  const [theme, setTheme] = useState(() => localStorage.getItem("docusherlock_theme") || "dark");

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    localStorage.setItem("docusherlock_theme", theme);
  }, [theme]);

  useEffect(() => {
    if (!confirmDelete) return undefined;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    function onKeyDown(event) {
      if (event.key === "Escape") setConfirmDelete(null);
      if (event.key !== "Tab") return;
      const focusable = [...document.querySelectorAll(".confirm-card button")];
      if (!focusable.length) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }
    window.addEventListener("keydown", onKeyDown);
    window.setTimeout(() => document.querySelector(".confirm-card .danger-action")?.focus(), 40);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [confirmDelete]);

  const navItems = [
    ["/", "Dashboard", BarChart3],
    ["/collections", "Collections", Folder],
    ["/upload", "Upload Documents", UploadCloud],
    ["/chat", "Chat", MessageSquare],
    ["/search", "Semantic Search", Search],
    ["/settings", "Settings", Settings],
  ];

  const filteredSessions = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    const filtered = normalized
      ? sessions.filter((session) => (session.title || "Untitled chat").toLowerCase().includes(normalized))
      : sessions;

    return [...filtered].sort((a, b) => {
      const pinSort = Number(pinned.includes(b.id)) - Number(pinned.includes(a.id));
      if (pinSort) return pinSort;
      return new Date(b.created_at || 0) - new Date(a.created_at || 0);
    });
  }, [sessions, query, pinned]);

  const grouped = groupSessions(filteredSessions);

  function startNewChat() {
    if (onNewChat) onNewChat();
    else navigate("/chat?new=1");
  }

  function openSession(sessionId) {
    if (onOpenSession) onOpenSession(sessionId);
    else navigate(`/chat?session=${sessionId}`);
  }

  function saveRename(sessionId) {
    const title = editingTitle.trim();
    if (title) onRenameSession?.(sessionId, title);
    setEditingId(null);
    setEditingTitle("");
  }

  async function handleLogout() {
    await logout();
    navigate("/login");
  }

  return (
    <aside className={`sidebar ${collapsed ? "collapsed" : ""}`}>
      <div className="brand-row">
        <div className="brand">
          <span>DS</span>
          {!collapsed && (
            <div>
              <strong>DocuSherlock AI</strong>
              <small>Private document intelligence</small>
            </div>
          )}
        </div>
        <button className="collapse-button" title={collapsed ? "Expand sidebar" : "Collapse sidebar"} onClick={() => setCollapsed(!collapsed)}>
          {collapsed ? <ChevronRight size={15} /> : <ChevronLeft size={15} />}
        </button>
      </div>

      <button className="new-chat" onClick={startNewChat} title="Start a new chat">
        <Plus size={16} />
        {!collapsed && <span>New Chat</span>}
      </button>

      <nav className="main-nav">
        {!collapsed && <p className="sidebar-section-label">Workspace</p>}
        {navItems.map(([to, label, Icon]) => (
          <NavLink key={to} to={to} end={to === "/"} title={label}>
            <Icon size={17} />
            {!collapsed && <span>{label}</span>}
          </NavLink>
        ))}
      </nav>

      {!collapsed && (
        <div className="recent-chat-panel">
          <div className="recent-head">
            <span>Recent chats</span>
            <small>{sessions.length} total</small>
          </div>

          <div className="sidebar-search">
            <Search size={14} />
            <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search conversations" />
          </div>

          <div className="session-list">
            {Object.entries(grouped).map(([label, items]) => !!items.length && (
              <div className="session-group" key={label}>
                <p>{label}</p>
                {items.map((session) => {
                  const isPinned = pinned.includes(session.id);
                  const title = session.title || "Untitled chat";

                  return (
                    <div className={`session-row ${activeSessionId === session.id ? "active" : ""} ${isPinned ? "pinned" : ""}`} key={session.id}>
                      {editingId === session.id ? (
                        <input
                          autoFocus
                          value={editingTitle}
                          onChange={(event) => setEditingTitle(event.target.value)}
                          onKeyDown={(event) => {
                            if (event.key === "Enter") saveRename(session.id);
                            if (event.key === "Escape") setEditingId(null);
                          }}
                        />
                      ) : (
                        <button className="session-open" onClick={() => openSession(session.id)} title={title}>
                          {isPinned && <Pin size={12} />}
                          <span>{title}</span>
                        </button>
                      )}

                      <div className="session-actions">
                        <button
                          className={isPinned ? "is-pinned" : ""}
                          title={isPinned ? "Unpin" : "Pin"}
                          onClick={() => setPinned((items) => items.includes(session.id) ? items.filter((id) => id !== session.id) : [...items, session.id])}
                        >
                          <Pin size={13} />
                        </button>
                        {onRenameSession && (
                          editingId === session.id ? (
                            <button title="Save" onClick={() => saveRename(session.id)}><Check size={13} /></button>
                          ) : (
                            <button title="Rename" onClick={() => { setEditingId(session.id); setEditingTitle(title); }}><Edit3 size={13} /></button>
                          )
                        )}
                        {onDeleteSession && <button className="delete-session" title="Delete" onClick={() => setConfirmDelete(session)}><Trash2 size={13} /></button>}
                      </div>
                    </div>
                  );
                })}
              </div>
            ))}

            {!filteredSessions.length && (
              <div className="sidebar-empty">
                <MessageSquare size={18} />
                <span>{query ? "No conversations match your search." : "Your conversations will appear here."}</span>
              </div>
            )}
          </div>
        </div>
      )}

      {!collapsed && (
        <div className="sidebar-bottom">
          <div className="sidebar-profile">
            <span>{user?.name?.[0]?.toUpperCase() || "U"}</span>
            <div>
              <strong>{user?.name || "User"}</strong>
              <small>{user?.email}</small>
            </div>
            <div className="sidebar-profile-actions">
              <button title={theme === "dark" ? "Switch to light theme" : "Switch to dark theme"} onClick={() => setTheme((value) => value === "dark" ? "light" : "dark")}>
                {theme === "dark" ? <Sun size={14} /> : <Moon size={14} />}
              </button>
              <button title="Logout" onClick={handleLogout}><LogOut size={14} /></button>
            </div>
          </div>
        </div>
      )}

      {confirmDelete && createPortal(
        <div className="confirm-backdrop" role="presentation" onMouseDown={(event) => {
          if (event.target === event.currentTarget) setConfirmDelete(null);
        }}>
          <div className="confirm-card" role="dialog" aria-modal="true" aria-labelledby="delete-chat-title">
            <button className="modal-close" onClick={() => setConfirmDelete(null)} aria-label="Close delete confirmation"><X size={15} /></button>
            <div className="confirm-icon"><AlertTriangle size={22} /></div>
            <h3 id="delete-chat-title">Delete this chat?</h3>
            <p>This permanently removes the conversation and all saved messages from your workspace.</p>
            <div className="confirm-actions">
              <button onClick={() => setConfirmDelete(null)}>Cancel</button>
              <button className="danger-action" onClick={() => { onDeleteSession?.(confirmDelete.id); setConfirmDelete(null); }}>Delete chat</button>
            </div>
          </div>
        </div>,
        document.body,
      )}
    </aside>
  );
}

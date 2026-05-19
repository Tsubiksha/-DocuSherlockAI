import { useEffect, useRef, useState } from "react";
import {
  CheckCircle2,
  Cpu,
  Database,
  Eye,
  EyeOff,
  Globe,
  LockKeyhole,
  Pencil,
  RotateCcw,
  Save,
  Server,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  UserRound,
  XCircle,
} from "lucide-react";

import api, { authApi } from "../api/api.js";
import Header from "../components/Header.jsx";
import Sidebar from "../components/Sidebar.jsx";
import { useAuth } from "../context/AuthContext.jsx";

const defaultRag = { topK: 8, threshold: 0.55, chunkSize: 900, overlap: 150, rerank: true };
const defaultGeneration = { temperature: 0.1, topP: 0.9, maxTokens: 900 };

export default function Settings() {
  const { user, updateUser } = useAuth();
  const [selectedModel, setSelectedModel] = useState("");
  const [health, setHealth] = useState(null);
  const [showPassword, setShowPassword] = useState(false);
  const [isEditingProfile, setIsEditingProfile] = useState(false);
  const [profileForm, setProfileForm] = useState({ name: user?.name || "", email: user?.email || "" });
  const [passwordForm, setPasswordForm] = useState({ current_password: "", new_password: "", confirm_password: "" });
  const [savingProfile, setSavingProfile] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);
  const [notice, setNotice] = useState(null);
  const noticeTimer = useRef(null);
  const [rag, setRag] = useState(defaultRag);
  const [generation, setGeneration] = useState(defaultGeneration);
  const [webSearchEnabled, setWebSearchEnabled] = useState(true);
  const [appearance, setAppearance] = useState({ darkMode: true, compactMode: false, font: "inter" });

  useEffect(() => {
    setProfileForm({ name: user?.name || "", email: user?.email || "" });
  }, [user]);

  useEffect(() => {
    api.get("/health").then((res) => setHealth(res.data)).catch(() => setHealth(null));
  }, []);

  useEffect(() => () => window.clearTimeout(noticeTimer.current), []);

  const showNotice = (type, message) => {
    setNotice({ type, message });
    window.clearTimeout(noticeTimer.current);
    noticeTimer.current = window.setTimeout(() => setNotice(null), 3600);
  };

  const resetProfileForm = () => {
    setProfileForm({ name: user?.name || "", email: user?.email || "" });
    setIsEditingProfile(false);
  };

  async function handleProfileSubmit(event) {
    event.preventDefault();
    const payload = { name: profileForm.name.trim(), email: profileForm.email.trim().toLowerCase() };
    if (payload.name.length < 2) {
      showNotice("error", "Please enter a profile name with at least 2 characters.");
      return;
    }
    setSavingProfile(true);
    try {
      await updateUser(payload);
      setIsEditingProfile(false);
      showNotice("success", "Profile updated successfully.");
    } catch (error) {
      showNotice("error", error.response?.data?.detail || "Unable to update your profile.");
    } finally {
      setSavingProfile(false);
    }
  }

  async function handlePasswordSubmit(event) {
    event.preventDefault();
    if (passwordForm.new_password !== passwordForm.confirm_password) {
      showNotice("error", "New password and confirmation do not match.");
      return;
    }
    if (passwordForm.new_password.length < 6) {
      showNotice("error", "New password must be at least 6 characters.");
      return;
    }
    setSavingPassword(true);
    try {
      await authApi.updatePassword({
        current_password: passwordForm.current_password,
        new_password: passwordForm.new_password,
      });
      setPasswordForm({ current_password: "", new_password: "", confirm_password: "" });
      setShowPassword(false);
      showNotice("success", "Password updated successfully.");
    } catch (error) {
      showNotice("error", error.response?.data?.detail || "Unable to update your password.");
    } finally {
      setSavingPassword(false);
    }
  }

  function resetWorkspaceSettings() {
    setRag(defaultRag);
    setGeneration(defaultGeneration);
    setWebSearchEnabled(true);
    setAppearance({ darkMode: true, compactMode: false, font: "inter" });
    showNotice("success", "Workspace settings reset to recommended defaults.");
  }

  function saveWorkspaceSettings() {
    localStorage.setItem("docusherlock_settings", JSON.stringify({ rag, generation, webSearchEnabled, appearance }));
    showNotice("success", "Workspace settings saved for this browser.");
  }

  return (
    <div className="app-layout">
      <Sidebar sessions={[]} selectedModel={selectedModel} />
      <main className="content-wide">
        <section className="content settings-page">
          <Header title="Settings" collections={[]} selectedModel={selectedModel} onModelChange={setSelectedModel} />
          {notice && (
            <div className={`settings-toast ${notice.type}`} role="status">
              {notice.type === "success" ? <CheckCircle2 size={18} /> : <XCircle size={18} />}
              <span>{notice.message}</span>
              <button type="button" onClick={() => setNotice(null)} aria-label="Dismiss message">Close</button>
            </div>
          )}
          <section className="settings-grid">
            <article className="settings-card profile-settings settings-hero-card">
              <div className="settings-card-head">
                <div>
                  <span><UserRound size={16} /></span>
                  <h2>Account and workspace</h2>
                </div>
                <div className="settings-inline-actions">
                  <button type="button" className="secondary-action" onClick={resetWorkspaceSettings}><RotateCcw size={15} /> Reset</button>
                  <button type="button" onClick={saveWorkspaceSettings}><Save size={15} /> Save settings</button>
                  <button type="button" className="secondary-action" onClick={() => (isEditingProfile ? resetProfileForm() : setIsEditingProfile(true))}>
                    {isEditingProfile ? <XCircle size={15} /> : <Pencil size={15} />}
                    {isEditingProfile ? "Cancel edit" : "Edit profile"}
                  </button>
                </div>
              </div>
              <div className="settings-hero-content">
                <div className="settings-profile">
                  <span>{user?.name?.[0]?.toUpperCase() || "U"}</span>
                  <div>
                    <strong>{user?.name || "User"}</strong>
                    <small>{user?.email}</small>
                    <small>Joined {user?.created_at ? new Date(user.created_at).toLocaleDateString() : "recently"}</small>
                    <div className="settings-badges">
                      <em><Sparkles size={11} /> DocuSherlock</em>
                      <em><ShieldCheck size={11} /> Local-first</em>
                    </div>
                  </div>
                </div>
                <div className="settings-hero-summary">
                  <span>Default model</span>
                  <strong>{health?.default_model || "llama3.2:3b"}</strong>
                  <small>Routing, retrieval, and local preferences are managed here.</small>
                </div>
              </div>
              {isEditingProfile ? (
                <form className="settings-form" onSubmit={handleProfileSubmit}>
                  <label>
                    <span>Display name</span>
                    <input required value={profileForm.name} onChange={(e) => setProfileForm({ ...profileForm, name: e.target.value })} autoComplete="name" />
                  </label>
                  <label>
                    <span>Email address</span>
                    <input required type="email" value={profileForm.email} onChange={(e) => setProfileForm({ ...profileForm, email: e.target.value })} autoComplete="email" />
                  </label>
                  <div className="settings-actions">
                    <button type="button" className="secondary-action" onClick={resetProfileForm}>Cancel</button>
                    <button type="submit" disabled={savingProfile}><Save size={16} /> {savingProfile ? "Saving..." : "Save profile"}</button>
                  </div>
                </form>
              ) : (
                null
              )}
            </article>
            <article className="settings-card settings-status-panel">
              <div className="settings-status-grid">
                <StatusTile icon={Server} label="API server" value={health?.status === "ok" ? "Online" : "Checking"} ok={health?.status === "ok"} detail={health?.app || "DocuSherlock backend"} />
                <StatusTile icon={Cpu} label="Default model" value={health?.default_model || "llama3.2:3b"} ok detail="Used when no model is selected" />
                <StatusTile icon={Database} label="Vector store" value="Local ChromaDB" ok detail="Document retrieval index" />
              </div>
            </article>
            <article className="settings-card wide-card model-settings">
              <div className="settings-card-head">
                <div>
                  <span><Sparkles size={16} /></span>
                  <h2>Model routing</h2>
                </div>
                <em><ShieldCheck size={14} /> Automatic routing</em>
              </div>
              <div className="model-route-grid">
                <ModelRoute label="Primary model" value="llama3.2:3b" meta="General chat and summarization" />
                <ModelRoute label="Fallback model" value="phi3:mini" meta="Fast lightweight responses" />
                <ModelRoute label="Coding model" value="qwen2.5-coder:3b" meta="Code and document logic" />
                <ModelRoute label="Embedding model" value="nomic-embed-text" meta="Semantic retrieval vectors" />
              </div>
            </article>
            <article className="settings-card rag-settings">
              <div className="settings-card-head compact-head"><div><span><SlidersHorizontal size={16} /></span><h2>RAG settings</h2></div></div>
              <SettingRange label="Retrieval top_k" value={rag.topK} min="3" max="12" onChange={(value) => setRag({ ...rag, topK: value })} />
              <SettingRange label="Similarity threshold" value={rag.threshold} min="0" max="1" step="0.05" onChange={(value) => setRag({ ...rag, threshold: value })} />
              <SettingRange label="Chunk size" value={rag.chunkSize} min="500" max="1500" step="50" onChange={(value) => setRag({ ...rag, chunkSize: value })} />
              <SettingRange label="Chunk overlap" value={rag.overlap} min="50" max="300" step="25" onChange={(value) => setRag({ ...rag, overlap: value })} />
              <label className="setting-toggle"><input type="checkbox" checked={rag.rerank} onChange={(e) => setRag({ ...rag, rerank: e.target.checked })} /> Enable reranking</label>
            </article>
            <article className="settings-card generation-settings">
              <div className="settings-card-head compact-head"><div><span><Sparkles size={16} /></span><h2>AI generation</h2></div></div>
              <SettingRange label="Temperature" value={generation.temperature} min="0" max="1" step="0.05" onChange={(value) => setGeneration({ ...generation, temperature: value })} />
              <SettingRange label="Top P" value={generation.topP} min="0.1" max="1" step="0.05" onChange={(value) => setGeneration({ ...generation, topP: value })} />
              <SettingRange label="Max tokens" value={generation.maxTokens} min="256" max="2048" step="128" onChange={(value) => setGeneration({ ...generation, maxTokens: value })} />
            </article>
            <article className="settings-card password-settings">
              <div className="settings-card-head">
                <div>
                  <span><LockKeyhole size={16} /></span>
                  <h2>Password management</h2>
                </div>
                <em><ShieldCheck size={14} /> Protected</em>
              </div>
              <form className="settings-form" onSubmit={handlePasswordSubmit}>
                <label>
                  <span>Current password</span>
                  <input required type={showPassword ? "text" : "password"} value={passwordForm.current_password} onChange={(e) => setPasswordForm({ ...passwordForm, current_password: e.target.value })} autoComplete="current-password" />
                </label>
                <label>
                  <span>New password</span>
                  <input required minLength="6" type={showPassword ? "text" : "password"} value={passwordForm.new_password} onChange={(e) => setPasswordForm({ ...passwordForm, new_password: e.target.value })} autoComplete="new-password" />
                </label>
                <label>
                  <span>Confirm password</span>
                  <input required minLength="6" type={showPassword ? "text" : "password"} value={passwordForm.confirm_password} onChange={(e) => setPasswordForm({ ...passwordForm, confirm_password: e.target.value })} autoComplete="new-password" />
                </label>
                <label className="setting-toggle password-visibility">
                  <input type="checkbox" checked={showPassword} onChange={(e) => setShowPassword(e.target.checked)} />
                  {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                  Show passwords
                </label>
                <button type="submit" disabled={savingPassword}><Save size={16} /> {savingPassword ? "Updating..." : "Update password"}</button>
              </form>
            </article>
            <article className="settings-card workspace-settings">
              <div className="settings-card-head compact-head"><div><span><Globe size={16} /></span><h2>Workspace options</h2></div></div>
              <div className="settings-option-list">
                <label className="settings-option-row">
                  <span><strong>Web search</strong><small>Use configured search providers for current answers.</small></span>
                  <input type="checkbox" checked={webSearchEnabled} onChange={(e) => setWebSearchEnabled(e.target.checked)} />
                </label>
                <label className="settings-option-row">
                  <span><strong>Dark mode</strong><small>Keep the interface optimized for low-light work.</small></span>
                  <input type="checkbox" checked={appearance.darkMode} onChange={(e) => setAppearance({ ...appearance, darkMode: e.target.checked })} />
                </label>
                <label className="settings-option-row">
                  <span><strong>Compact mode</strong><small>Reduce spacing for denser document workflows.</small></span>
                  <input type="checkbox" checked={appearance.compactMode} onChange={(e) => setAppearance({ ...appearance, compactMode: e.target.checked })} />
                </label>
                <div className="settings-option-row">
                  <span><strong>Interface font</strong><small>Choose the preferred workspace typeface.</small></span>
                  <select value={appearance.font} onChange={(e) => setAppearance({ ...appearance, font: e.target.value })}><option value="inter">Inter</option><option value="geist">Geist</option></select>
                </div>
                <div className="settings-option-row">
                  <span><strong>Storage</strong><small>Vector DB and uploaded files are stored locally.</small></span>
                  <button type="button" className="secondary-action">Clear cache</button>
                </div>
              </div>
            </article>
          </section>
        </section>
      </main>
    </div>
  );
}

function StatusTile({ icon: Icon, label, value, detail, ok }) {
  return (
    <div className="settings-status-tile">
      <span><Icon size={17} /></span>
      <div>
        <small>{label}</small>
        <strong>{value}</strong>
        <em>{detail}</em>
      </div>
      <b className={ok ? "online" : "pending"}>{ok ? "Ready" : "Pending"}</b>
    </div>
  );
}

function ModelRoute({ label, value, meta }) {
  return <div className="model-route"><small>{label}</small><strong>{value}</strong><span>{meta}</span></div>;
}

function SettingRange({ label, value, onChange, ...props }) {
  return (
    <label className="range-setting">
      <div><span>{label}</span><strong>{value}</strong></div>
      <input type="range" value={value} onChange={(e) => onChange(Number(e.target.value))} {...props} />
    </label>
  );
}

import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import {
  Brain,
  ChevronDown,
  Clock3,
  Copy,
  ExternalLink,
  FileText,
  Filter,
  Hash,
  Layers3,
  Loader2,
  MessageSquare,
  PanelLeftClose,
  Quote,
  Search as SearchIcon,
  SlidersHorizontal,
  Sparkles,
  X,
  Zap,
} from "lucide-react";

import Header from "../components/Header.jsx";
import Sidebar from "../components/Sidebar.jsx";
import { chatApi, collectionApi, documentApi, searchApi } from "../api/api.js";

const modes = [
  { id: "semantic", label: "Semantic", icon: Brain, description: "Meaning-based vector retrieval" },
  { id: "keyword", label: "Keyword", icon: Hash, description: "Exact term matching" },
  { id: "hybrid", label: "Hybrid", icon: Zap, description: "Semantic + keyword score fusion" },
];

const suggestions = [
  "Summarize this section",
  "Explain this simply",
  "Generate notes",
  "Compare with another topic",
  "Ask a follow-up question",
];

export default function Search() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [collections, setCollections] = useState([]);
  const [documents, setDocuments] = useState([]);
  const [sessions, setSessions] = useState([]);
  const [selectedModel, setSelectedModel] = useState("");
  const [query, setQuery] = useState("");
  const [mode, setMode] = useState("semantic");
  const [selectedCollections, setSelectedCollections] = useState(params.get("collection") ? [Number(params.get("collection"))] : []);
  const [selectedDocuments, setSelectedDocuments] = useState([]);
  const [collectionSearch, setCollectionSearch] = useState("");
  const [dateRange, setDateRange] = useState("all");
  const [pageRange, setPageRange] = useState({ min: "", max: "" });
  const [threshold, setThreshold] = useState(0);
  const [topK, setTopK] = useState(8);
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);
  const [analytics, setAnalytics] = useState(null);
  const [history, setHistory] = useState(() => JSON.parse(localStorage.getItem("docusherlock_search_history") || "[]"));
  const [filtersOpen, setFiltersOpen] = useState(true);
  const [expandedResult, setExpandedResult] = useState(null);
  const [preview, setPreview] = useState(null);
  const debounceRef = useRef(null);

  useEffect(() => {
    Promise.all([collectionApi.list(), chatApi.sessions(), documentApi.list()]).then(([c, s, d]) => {
      setCollections(c);
      setSessions(s);
      setDocuments(d);
    });
  }, []);

  useEffect(() => {
    if (query.trim().length < 3) return;
    window.clearTimeout(debounceRef.current);
    debounceRef.current = window.setTimeout(() => runSearch(), 550);
    return () => window.clearTimeout(debounceRef.current);
  }, [query, mode, selectedCollections, selectedDocuments, threshold, topK, pageRange.min, pageRange.max]);

  const selectedCollectionId = selectedCollections.length === 1 ? selectedCollections[0] : null;
  const documentsSearched = selectedDocuments.length || documents.filter((document) => !selectedCollectionId || document.collection_id === selectedCollectionId).length;
  const topScore = results.length ? Math.max(...results.map((result) => result.similarity_score || 0)) : 0;
  const activeMode = modes.find((item) => item.id === mode) || modes[0];

  const filteredCollections = useMemo(() => collections.filter((collection) => collection.name.toLowerCase().includes(collectionSearch.toLowerCase())), [collections, collectionSearch]);
  const relatedDocuments = useMemo(() => {
    const seen = new Map();
    results.forEach((result) => {
      if (!seen.has(result.document_id)) seen.set(result.document_id, { filename: result.filename, score: result.similarity_score, page: result.page_number });
    });
    return [...seen.values()].slice(0, 4);
  }, [results]);

  function persistHistory(nextQuery) {
    const updated = [nextQuery, ...history.filter((item) => item !== nextQuery)].slice(0, 8);
    setHistory(updated);
    localStorage.setItem("docusherlock_search_history", JSON.stringify(updated));
  }

  async function runSearch(event, overrideQuery) {
    event?.preventDefault();
    const searchQuery = (overrideQuery ?? query).trim();
    if (searchQuery.length < 2) return;
    setLoading(true);
    setHasSearched(true);
    const started = performance.now();
    try {
      const payload = {
        query: searchQuery,
        mode,
        collection_id: selectedCollections.length === 1 ? selectedCollections[0] : null,
        document_ids: selectedDocuments,
        top_k: topK,
        similarity_threshold: threshold || null,
        page_min: pageRange.min ? Number(pageRange.min) : null,
        page_max: pageRange.max ? Number(pageRange.max) : null,
      };
      const data = await searchApi.run(payload);
      setResults(data);
      persistHistory(searchQuery);
      setAnalytics({
        duration: ((performance.now() - started) / 1000).toFixed(2),
        count: data.length,
        mode,
        documents: documentsSearched,
        topScore: data.length ? Math.max(...data.map((item) => item.similarity_score || 0)) : 0,
      });
    } finally {
      setLoading(false);
    }
  }

  function toggleSelection(value, selected, setter) {
    setter(selected.includes(value) ? selected.filter((item) => item !== value) : [...selected, value]);
  }

  async function openPdf(result) {
    const blob = await documentApi.download(result.document_id);
    window.open(URL.createObjectURL(blob), "_blank", "noopener,noreferrer");
  }

  function copyText(text) {
    navigator.clipboard?.writeText(text);
  }

  function askAi(result, prompt = "Explain this result") {
    const encoded = encodeURIComponent(`${prompt}\n\nUse this retrieved context:\n${result.chunk_preview}`);
    const params = new URLSearchParams({ new: "1", question: encoded });
    if (result.collection_id) params.set("collection", String(result.collection_id));
    if (result.document_id) params.set("documents", String(result.document_id));
    navigate(`/chat?${params.toString()}`);
  }

  return (
    <div className="app-layout">
      <Sidebar sessions={sessions} selectedModel={selectedModel} />
      <main className="content-wide">
        <section className="content search-page">
          <Header title="Semantic Search" collections={collections} selectedCollection={selectedCollectionId || ""} onCollectionChange={(value) => setSelectedCollections(value ? [Number(value)] : [])} selectedModel={selectedModel} onModelChange={setSelectedModel} />

          <section className="search-hero-panel">
            <div>
              <span className="ai-eyebrow"><Sparkles size={14} /> AI knowledge discovery</span>
              <h2>Explore concepts across every indexed document</h2>
            </div>
            <form className={`ai-searchbar ${loading ? "is-loading" : ""}`} onSubmit={runSearch}>
              <SearchIcon size={22} />
              <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search concepts, meanings, ideas, or topics across all documents..." />
              {(query || results.length > 0) && (
                <button
                  type="button"
                  className="clear-search-button"
                  onClick={() => {
                    setQuery("");
                    setResults([]);
                    setAnalytics(null);
                    setHasSearched(false);
                  }}
                >
                  Clear Search
                </button>
              )}
              <button type="submit" disabled={loading || query.trim().length < 2}>{loading ? <Loader2 size={17} className="spin" /> : <Sparkles size={17} />} Search</button>
            </form>
            <div className="search-mode-row">
              {modes.map((item) => {
                const Icon = item.icon;
                return (
                  <button key={item.id} type="button" title={item.description} className={mode === item.id ? "active" : ""} onClick={() => setMode(item.id)}>
                    <Icon size={16} />
                    <span>{item.label}</span>
                    <small>{item.description}</small>
                  </button>
                );
              })}
            </div>
          </section>

          <section className="search-workspace">
            <aside className={`search-filter-panel ${filtersOpen ? "" : "collapsed"}`}>
              <button type="button" className="filter-collapse" onClick={() => setFiltersOpen(!filtersOpen)}>
                {filtersOpen ? <PanelLeftClose size={16} /> : <Filter size={16} />}
                <span>Filters</span>
              </button>
              {filtersOpen && (
                <div className="filter-stack">
                  <FilterGroup title="Collections">
                    <input value={collectionSearch} onChange={(event) => setCollectionSearch(event.target.value)} placeholder="Find collection" />
                    {!!selectedCollections.length && (
                      <div className="active-filter-chips">
                        {selectedCollections.map((id) => {
                          const collection = collections.find((item) => item.id === id);
                          return (
                            <button key={id} type="button" onClick={() => setSelectedCollections((items) => items.filter((item) => item !== id))}>
                              {collection?.name || `Collection ${id}`} <X size={12} />
                            </button>
                          );
                        })}
                      </div>
                    )}
                    <div className="filter-list">
                      {filteredCollections.map((collection) => (
                        <label key={collection.id}><input type="checkbox" checked={selectedCollections.includes(collection.id)} onChange={() => toggleSelection(collection.id, selectedCollections, setSelectedCollections)} /> {collection.name}</label>
                      ))}
                    </div>
                  </FilterGroup>
                  <FilterGroup title="Date range">
                    <select value={dateRange} onChange={(event) => setDateRange(event.target.value)}>
                      <option value="all">Any time</option>
                      <option value="today">Today</option>
                      <option value="7d">Last 7 days</option>
                      <option value="30d">Last month</option>
                      <option value="custom">Custom range</option>
                    </select>
                  </FilterGroup>
                  <FilterGroup title="Page range">
                    <div className="range-inputs">
                      <input type="number" min="1" placeholder="From" value={pageRange.min} onChange={(event) => setPageRange({ ...pageRange, min: event.target.value })} />
                      <input type="number" min="1" placeholder="To" value={pageRange.max} onChange={(event) => setPageRange({ ...pageRange, max: event.target.value })} />
                    </div>
                  </FilterGroup>
                  <FilterGroup title={`Similarity ${Math.round(threshold * 100)}%`}>
                    <input type="range" min="0" max="0.95" step="0.05" value={threshold} onChange={(event) => setThreshold(Number(event.target.value))} />
                  </FilterGroup>
                  <FilterGroup title={`Top K ${topK}`}>
                    <input type="range" min="3" max="20" step="1" value={topK} onChange={(event) => setTopK(Number(event.target.value))} />
                  </FilterGroup>
                </div>
              )}
            </aside>

            <section className="search-results-panel">
              <div className="search-analytics">
                <Metric label="Matches" value={analytics?.count ?? results.length} />
                <Metric label="Duration" value={analytics ? `${analytics.duration}s` : "-"} />
                <Metric label="Top score" value={topScore ? `${Math.round(topScore * 100)}%` : "-"} />
                <Metric label="Mode" value={activeMode.label} />
              </div>

              {loading && <SkeletonResults />}

              {!loading && hasSearched && !results.length && (
                <div className="search-empty">
                  <Sparkles size={28} />
                  <h2>No strong semantic matches found.</h2>
                  <p>Try broader wording, lower the similarity threshold, or switch to Hybrid Search.</p>
                </div>
              )}

              {!loading && !hasSearched && (
                <div className="search-start-state">
                  <div className="search-start-icon"><SearchIcon size={28} /></div>
                  <span className="ai-eyebrow"><Sparkles size={13} /> Semantic exploration</span>
                  <h2>Start with a concept, not just a keyword.</h2>
                  <p>Search for themes, arguments, definitions, methods, conclusions, or connected ideas across your document library.</p>
                  <div className="concept-examples">
                    <button onClick={() => { setQuery("main research findings"); runSearch(null, "main research findings"); }}>main research findings</button>
                    <button onClick={() => { setQuery("methods and limitations"); runSearch(null, "methods and limitations"); }}>methods and limitations</button>
                    <button onClick={() => { setQuery("important definitions"); runSearch(null, "important definitions"); }}>important definitions</button>
                  </div>
                  {!!history.length && (
                    <div className="search-history">
                      <div className="search-history-head">
                        <strong><Clock3 size={14} /> Recent searches</strong>
                        <button onClick={() => { setHistory([]); localStorage.removeItem("docusherlock_search_history"); }}>Clear</button>
                      </div>
                      <div className="search-history-chips">{history.map((item) => <button key={item} onClick={() => { setQuery(item); runSearch(null, item); }}>{item}</button>)}</div>
                    </div>
                  )}
                </div>
              )}

              {!loading && results.map((result, index) => (
                <SearchResultCard
                  key={result.vector_id}
                  result={result}
                  index={index}
                  query={query}
                  expanded={expandedResult === result.vector_id}
                  onExpand={() => setExpandedResult(expandedResult === result.vector_id ? null : result.vector_id)}
                  onPreview={() => setPreview(result)}
                  onAsk={(prompt) => askAi(result, prompt)}
                  onOpen={() => openPdf(result)}
                  onCopyText={() => copyText(result.chunk_preview)}
                  onCopyCitation={() => copyText(`${result.filename}, page ${result.page_number}, chunk ${result.metadata?.chunk_index ?? "n/a"}`)}
                />
              ))}

              {!!results.length && (
                <section className="ai-suggestions">
                  <h2>Suggested AI Actions</h2>
                  <div>{suggestions.map((suggestion) => <button key={suggestion} onClick={() => askAi(results[0], suggestion)}><Sparkles size={14} /> {suggestion}</button>)}</div>
                </section>
              )}
            </section>

            <aside className="related-panel">
              <h2>Related Documents</h2>
              {relatedDocuments.length ? relatedDocuments.map((document) => (
                <article key={document.filename}>
                  <FileText size={16} />
                  <div><strong>{document.filename}</strong><small>Page {document.page} - {Math.round(document.score * 100)}% match</small></div>
                </article>
              )) : <p>Related PDFs appear after a search.</p>}
            </aside>
          </section>
        </section>
      </main>

      {preview && <PreviewModal result={preview} query={query} onClose={() => setPreview(null)} onAsk={() => askAi(preview, "Summarize this section")} />}
    </div>
  );
}

function FilterGroup({ title, children }) {
  return <section className="filter-group"><button type="button"><span>{title}</span><ChevronDown size={14} /></button><div>{children}</div></section>;
}

function Metric({ label, value }) {
  return <article><span>{label}</span><strong>{value}</strong></article>;
}

function SearchResultCard({ result, query, index, expanded, onExpand, onPreview, onAsk, onOpen, onCopyText, onCopyCitation }) {
  const score = Math.round((result.similarity_score || 0) * 100);
  return (
    <article className="ai-result-card" onClick={onPreview}>
      <div className="result-card-top">
        <div><span>{index + 1}</span><strong>{result.filename}</strong><small>{result.metadata?.collection_name || "Collection"} - Page {result.page_number} - Chunk {result.metadata?.chunk_index ?? "n/a"}</small></div>
        <ScoreBadge score={score} />
      </div>
      <p dangerouslySetInnerHTML={{ __html: highlightText(result.chunk_preview, query) }} />
      {expanded && <div className="expanded-context">{result.chunk_preview}</div>}
      <div className="result-actions" onClick={(event) => event.stopPropagation()}>
        <button title="Ask AI" onClick={() => onAsk("Answer using this result")}><MessageSquare size={14} /> Ask AI</button>
        <button title="Open PDF" onClick={onOpen}><ExternalLink size={14} /> Open PDF</button>
        <button title="Copy text" onClick={onCopyText}><Copy size={14} /> Copy Text</button>
        <button title="Copy citation" onClick={onCopyCitation}><Quote size={14} /> Citation</button>
        <button title="Expand context" onClick={onExpand}><Layers3 size={14} /> {expanded ? "Collapse" : "Context"}</button>
      </div>
    </article>
  );
}

function ScoreBadge({ score }) {
  return <div className="score-badge"><strong>{score}%</strong><span>semantic match</span><i style={{ width: `${score}%` }} /></div>;
}

function PreviewModal({ result, query, onClose, onAsk }) {
  return (
    <div className="search-preview-backdrop" onClick={onClose}>
      <section className="search-preview-modal" onClick={(event) => event.stopPropagation()}>
        <button className="preview-close" onClick={onClose}><X size={16} /></button>
        <div className="preview-head"><FileText size={18} /><div><h2>{result.filename}</h2><p>Page {result.page_number} - Chunk {result.metadata?.chunk_index ?? "n/a"} - {Math.round(result.similarity_score * 100)}% match</p></div></div>
        <div className="preview-chunk" dangerouslySetInnerHTML={{ __html: highlightText(result.chunk_preview, query) }} />
        <div className="preview-actions"><button onClick={onAsk}><MessageSquare size={15} /> Ask AI about this</button></div>
      </section>
    </div>
  );
}

function SkeletonResults() {
  return <div className="skeleton-results">{[1, 2, 3].map((item) => <article key={item}><span /><b /><p /></article>)}</div>;
}

function highlightText(text = "", query = "") {
  const terms = query.split(/\s+/).filter((term) => term.length > 2).slice(0, 6);
  if (!terms.length) return escapeHtml(text);
  const pattern = new RegExp(`(${terms.map(escapeRegex).join("|")})`, "gi");
  return escapeHtml(text).replace(pattern, "<mark>$1</mark>");
}

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function escapeHtml(value) {
  return value.replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;" }[char]));
}

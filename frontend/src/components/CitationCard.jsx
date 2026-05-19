export default function CitationCard({ citation, compact = false }) {
  const isWeb = citation.source_type === "web";
  return (
    <article className={`citation-card ${compact ? "compact-citation" : ""}`}>
      <div>
        <strong>{isWeb ? citation.title : citation.filename}</strong>
        <span>{isWeb ? "WEB" : `${Math.round(citation.similarity_score * 100)}%`}</span>
      </div>
      {isWeb ? (
        <small>
          <a href={citation.url} target="_blank" rel="noreferrer">{citation.url}</a>
        </small>
      ) : (
        <small>Page {citation.page_number}</small>
      )}
      {!compact && <p>{isWeb ? citation.snippet : citation.chunk_preview}</p>}
    </article>
  );
}

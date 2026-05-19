import { FileText, UploadCloud } from "lucide-react";

export default function UploadBox({ files, setFiles, onUpload, progress, busy }) {
  function handleDrop(event) {
    event.preventDefault();
    const pdfs = [...event.dataTransfer.files].filter((file) => file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf"));
    setFiles(pdfs);
  }

  return (
    <div className="upload-box">
      <label onDragOver={(event) => event.preventDefault()} onDrop={handleDrop}>
        <input type="file" accept="application/pdf,.pdf" multiple onChange={(event) => setFiles([...event.target.files])} />
        <span className="upload-orb"><UploadCloud size={28} /></span>
        <strong>{files.length ? `${files.length} PDFs selected` : "Drop or choose PDFs"}</strong>
        <small>Upload multiple files into the selected collection.</small>
      </label>
      {!!files.length && (
        <div className="selected-files">
          {files.map((file) => (
            <div key={`${file.name}-${file.size}`}><FileText size={14} /><span>{file.name}</span><em>PDF</em></div>
          ))}
        </div>
      )}
      {busy && <div className="progress"><span style={{ width: `${progress}%` }} /></div>}
      <button disabled={!files.length || busy} onClick={onUpload}>{busy ? "Indexing..." : "Upload and Index"}</button>
    </div>
  );
}

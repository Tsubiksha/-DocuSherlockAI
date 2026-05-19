import { useEffect, useState } from "react";

import { ollamaApi } from "../api/api.js";

export default function ModelSelector({ selectedModel, onModelChange }) {
  const [models, setModels] = useState([]);
  const [status, setStatus] = useState("loading");
  const [message, setMessage] = useState("Checking Ollama");

  useEffect(() => {
    ollamaApi.models()
      .then((items) => {
        setModels(items);
        if (!items.length) {
          setStatus("empty");
          setMessage("No Ollama models found.");
          onModelChange?.("");
          return;
        }
        setStatus("connected");
        setMessage("Connected");
        if (!selectedModel || !items.includes(selectedModel)) onModelChange?.(items[0]);
      })
      .catch(() => {
        setModels([]);
        setStatus("offline");
        setMessage("Ollama server is offline.");
        onModelChange?.("");
      });
  }, []);

  return (
    <div className="model-widget">
      <span className={`status-dot ${status}`} />
      <div>
        <small>{message}</small>
        <select value={selectedModel || ""} disabled={!models.length} onChange={(event) => onModelChange?.(event.target.value)}>
          {models.length ? models.map((model) => <option key={model} value={model}>{model}</option>) : <option value="">No models</option>}
        </select>
      </div>
    </div>
  );
}

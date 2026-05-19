import axios from "axios";

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || "http://127.0.0.1:8000",
  timeout: 180000,
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem("docusherlock_token");
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem("docusherlock_token");
      localStorage.removeItem("docusherlock_user");
    }
    return Promise.reject(error);
  },
);

export const authApi = {
  signup: (payload) => api.post("/auth/register", payload).then((res) => res.data),
  login: (payload) => api.post("/auth/login", payload).then((res) => res.data),
  me: () => api.get("/auth/me").then((res) => res.data),
  updateProfile: (payload) => api.patch("/auth/me", payload).then((res) => res.data),
  updatePassword: (payload) => api.patch("/auth/password", payload).then((res) => res.data),
  logout: () => api.post("/auth/logout").then((res) => res.data),
};

export const collectionApi = {
  list: () => api.get("/collections").then((res) => res.data),
  create: (payload) => api.post("/collections", payload).then((res) => res.data),
  update: (id, payload) => api.patch(`/collections/${id}`, payload).then((res) => res.data),
  remove: (id) => api.delete(`/collections/${id}`).then((res) => res.data),
};

export const documentApi = {
  list: () => api.get("/documents").then((res) => res.data),
  update: (id, payload) => api.patch(`/documents/${id}`, payload).then((res) => res.data),
  remove: (id) => api.delete(`/documents/${id}`).then((res) => res.data),
  download: (id) => api.get(`/documents/${id}/download`, { responseType: "blob" }).then((res) => res.data),
  reindex: () => api.post("/documents/reindex").then((res) => res.data),
  indexStatus: () => api.get("/documents/index/status").then((res) => res.data),
  upload: (files, collectionId, onProgress) => {
    const form = new FormData();
    files.forEach((file) => form.append("files", file));
    if (collectionId) form.append("collection_id", collectionId);
    return api.post("/documents/upload", form, {
      headers: { "Content-Type": "multipart/form-data" },
      onUploadProgress: (event) => {
        if (event.total) onProgress?.(Math.round((event.loaded / event.total) * 100));
      },
    }).then((res) => res.data);
  },
};

export const searchApi = {
  run: (payload) => api.post("/search", payload).then((res) => res.data),
};

export const chatApi = {
  sessions: () => api.get("/chat/sessions").then((res) => res.data),
  createSession: (payload) => api.post("/chat/sessions", payload).then((res) => res.data),
  getSession: (id) => api.get(`/chat/sessions/${id}`).then((res) => res.data),
  updateSession: (id, payload) => api.patch(`/chat/sessions/${id}`, payload).then((res) => res.data),
  deleteSession: (id) => api.delete(`/chat/sessions/${id}`).then((res) => res.data),
  ask: (payload) => api.post("/chat/ask", payload).then((res) => res.data),
};

export const ollamaApi = {
  models: () => api.get("/ollama/models").then((res) => res.data),
  generate: (payload) => api.post("/ollama/generate", payload).then((res) => res.data),
};

export const statsApi = {
  get: () => api.get("/stats").then((res) => res.data),
};

export default api;

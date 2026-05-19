import { Navigate, Outlet } from "react-router-dom";

import { useAuth } from "../context/AuthContext.jsx";

export default function ProtectedRoute() {
  const { token, loading } = useAuth();
  if (loading) return <div className="loading-screen">Loading DocuSherlock AI...</div>;
  return token ? <Outlet /> : <Navigate to="/login" replace />;
}

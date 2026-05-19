import { createContext, useContext, useEffect, useMemo, useState } from "react";

import { authApi } from "../api/api.js";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [token, setToken] = useState(localStorage.getItem("docusherlock_token"));
  const [user, setUser] = useState(() => {
    const stored = localStorage.getItem("docusherlock_user");
    return stored ? JSON.parse(stored) : null;
  });
  const [loading, setLoading] = useState(Boolean(token));

  useEffect(() => {
    if (!token) {
      setLoading(false);
      return;
    }
    authApi.me()
      .then((me) => {
        setUser(me);
        localStorage.setItem("docusherlock_user", JSON.stringify(me));
      })
      .catch(() => logout())
      .finally(() => setLoading(false));
  }, []);

  function persist(authResponse) {
    localStorage.setItem("docusherlock_token", authResponse.access_token);
    localStorage.setItem("docusherlock_user", JSON.stringify(authResponse.user));
    setToken(authResponse.access_token);
    setUser(authResponse.user);
  }

  async function login(payload) {
    persist(await authApi.login(payload));
  }

  async function signup(payload) {
    persist(await authApi.signup(payload));
  }

  async function updateUser(payload) {
    const updated = await authApi.updateProfile(payload);
    localStorage.setItem("docusherlock_user", JSON.stringify(updated));
    setUser(updated);
    return updated;
  }

  async function logout() {
    try {
      await authApi.logout();
    } catch {
      // Keep logout local-first if the API is unavailable.
    }
    localStorage.removeItem("docusherlock_token");
    localStorage.removeItem("docusherlock_user");
    setToken(null);
    setUser(null);
  }

  const value = useMemo(
    () => ({ token, user, loading, login, signup, logout, updateUser }),
    [token, user, loading],
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  return useContext(AuthContext);
}

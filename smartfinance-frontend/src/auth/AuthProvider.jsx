import { useCallback, useEffect, useMemo, useState } from "react";
import api, { tokens } from "../api/api";
import { AuthContext } from "./AuthContext";

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(Boolean(tokens.access || tokens.refresh));

  // Restore the session on page load
  useEffect(() => {
    if (!loading) return;
    api.get("auth/me/")
      .then((res) => setUser(res.data))
      .catch(() => tokens.clear())
      .finally(() => setLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // The API client emits this when a token can no longer be refreshed
  useEffect(() => {
    const out = () => setUser(null);
    window.addEventListener("sf:signed-out", out);
    return () => window.removeEventListener("sf:signed-out", out);
  }, []);

  const login = useCallback(async (username, password) => {
    const res = await api.post("auth/login/", { username, password });
    tokens.set(res.data.access, res.data.refresh);
    const me = await api.get("auth/me/");
    setUser(me.data);
  }, []);

  const register = useCallback(async (body) => {
    const res = await api.post("auth/register/", body);
    tokens.set(res.data.access, res.data.refresh);
    setUser(res.data.user);
  }, []);

  const logout = useCallback(() => {
    tokens.clear();
    setUser(null);
  }, []);

  const value = useMemo(
    () => ({ user, loading, login, register, logout, setUser }),
    [user, loading, login, register, logout]
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

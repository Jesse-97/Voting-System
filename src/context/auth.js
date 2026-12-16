import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { api, setUnauthorizedHandler, tokenStore } from "../lib/api.js";
import { resetRealtime } from "../lib/realtime.js";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [status, setStatus] = useState(() => (tokenStore.get() ? "loading" : "anonymous"));

  const clear = useCallback(() => {
    tokenStore.set(null);
    resetRealtime();
    try {
      localStorage.removeItem("user");
    } catch {
      /* ignore */
    }
    setUser(null);
    setStatus("anonymous");
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(clear);
    if (!tokenStore.get()) return;
    api("/me")
      .then(({ user: me }) => {
        setUser(me);
        setStatus("authenticated");
      })
      .catch(clear);
  }, [clear]);

  const signIn = useCallback(({ token, user: signedIn }) => {
    tokenStore.set(token);
    resetRealtime();
    setUser(signedIn);
    setStatus("authenticated");
  }, []);

  const signOut = useCallback(async () => {
    try {
      await api("/logout", { method: "POST" });
    } catch {
      /* session may already be gone */
    }
    clear();
  }, [clear]);

  const value = useMemo(
    () => ({ user, status, signIn, signOut, setUser }),
    [user, status, signIn, signOut]
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);

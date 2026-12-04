import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { api } from "./api";

type User = { id: string; email: string; role: string };
type AuthState = { user: User | null; checked: boolean; setUser: (u: User | null) => void; logout: () => Promise<void> };

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [checked, setChecked] = useState(false);
  useEffect(() => {
    api
      .get<{ user: User }>("/api/auth/me")
      .then((r) => setUser(r.user))
      .catch(() => setUser(null))
      .finally(() => setChecked(true));
  }, []);
  const logout = async () => {
    await api.post("/api/auth/logout").catch(() => undefined);
    setUser(null);
  };
  return <AuthContext.Provider value={{ user, checked, setUser, logout }}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthState {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth outside AuthProvider");
  return ctx;
}

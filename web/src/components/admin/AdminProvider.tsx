"use client";
import {
  createContext,
  ReactNode,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import { useRouter } from "next/navigation";
import { api, ApiError } from "../../lib/api";

type AdminContext = {
  token: string;
  ready: boolean;
  dirty: boolean;
  setDirty: (value: boolean) => void;
  login: (email: string, password: string) => Promise<void>;
  logout: () => void;
  request: <T>(path: string, options?: RequestInit) => Promise<T>;
};
const Context = createContext<AdminContext | null>(null);
const SESSION_KEY = "conde:owner-session";
export function AdminProvider({ children }: { children: ReactNode }) {
  const [token, setToken] = useState("");
  const [ready, setReady] = useState(false);
  const [dirty, setDirty] = useState(false);
  const router = useRouter();
  useEffect(() => {
    try {
      setToken(sessionStorage.getItem(SESSION_KEY) || "");
    } catch {}
    setReady(true);
  }, []);
  const logout = useCallback(() => {
    try {
      sessionStorage.removeItem(SESSION_KEY);
    } catch {}
    setToken("");
    setDirty(false);
    router.replace("/admin/login");
  }, [router]);
  const request = useCallback(
    async <T,>(path: string, options: RequestInit = {}): Promise<T> => {
      try {
        return await api<T>(path, options, token);
      } catch (e) {
        if (e instanceof ApiError && e.status === 401) logout();
        throw e;
      }
    },
    [token, logout],
  );
  async function login(email: string, password: string) {
    const result = await api<{ access_token: string }>("/auth/login", {
      method: "POST",
      body: JSON.stringify({ Email: email, Password: password }),
    });
    try {
      sessionStorage.setItem(SESSION_KEY, result.access_token);
    } catch {}
    setToken(result.access_token);
    router.replace("/admin");
  }
  return (
    <Context.Provider
      value={{ token, ready, dirty, setDirty, login, logout, request }}
    >
      {children}
    </Context.Provider>
  );
}
export function useAdmin() {
  const value = useContext(Context);
  if (!value) throw new Error("AdminProvider obrigatório");
  return value;
}
export function useAdminQuery<T>(path: string) {
  const { request } = useAdmin();
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const current = useRef<AbortController | null>(null);
  const reload = useCallback(async () => {
    current.current?.abort();
    const controller = new AbortController();
    current.current = controller;
    setLoading(true);
    setError("");
    try {
      const result = await request<T>(path, {
        signal: AbortSignal.any([
          controller.signal,
          AbortSignal.timeout(15000),
        ]),
      });
      if (!controller.signal.aborted) setData(result);
    } catch (e) {
      if (!controller.signal.aborted)
        setError(
          e instanceof Error
            ? e.message
            : "Não foi possível carregar os dados.",
        );
    } finally {
      if (!controller.signal.aborted) setLoading(false);
    }
  }, [request, path]);
  useEffect(() => {
    void reload();
    return () => current.current?.abort();
  }, [reload]);
  return { data, loading, error, reload };
}

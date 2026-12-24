"use client";

import {
  createContext,
  ReactNode,
  useContext,
  useEffect,
  useState,
} from "react";

export type CustomerUser = {
  id: string;
  name: string;
  email: string;
  phone?: string;
  provider: "email" | "google";
};

type CustomerAuthContextValue = {
  user: CustomerUser | null;
  ready: boolean;
  signInWithEmail: (email: string, password: string) => { ok: boolean; error?: string };
  registerWithEmail: (input: {
    name: string;
    email: string;
    phone?: string;
    password: string;
  }) => { ok: boolean; error?: string };
  signInWithGoogle: (email?: string, name?: string) => { ok: boolean; error?: string };
  signOut: () => void;
};

const STORAGE_USER_KEY = "@lojadoconde:customer_user";
const STORAGE_ACCOUNTS_KEY = "@lojadoconde:customer_accounts";

type StoredAccount = CustomerUser & { passwordHash: string };

const CustomerAuthContext = createContext<CustomerAuthContextValue | null>(null);

function simpleHash(input: string): string {
  // Apenas para demo local em navegador; em produção use backend/OAuth real.
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(16);
}

function readAccounts(): StoredAccount[] {
  try {
    const raw = localStorage.getItem(STORAGE_ACCOUNTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function CustomerAuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<CustomerUser | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_USER_KEY);
      if (raw) {
        setUser(JSON.parse(raw) as CustomerUser);
      }
    } catch {
      // ignore invalid storage
    } finally {
      setReady(true);
    }
  }, []);

  function persistUser(next: CustomerUser | null) {
    setUser(next);
    try {
      if (next) {
        localStorage.setItem(STORAGE_USER_KEY, JSON.stringify(next));
      } else {
        localStorage.removeItem(STORAGE_USER_KEY);
      }
    } catch {
      // ignore quota errors
    }
  }

  function registerWithEmail(input: {
    name: string;
    email: string;
    phone?: string;
    password: string;
  }) {
    const name = input.name.trim();
    const email = input.email.trim().toLowerCase();
    if (!name || name.length < 2) {
      return { ok: false, error: "Informe seu nome completo." };
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return { ok: false, error: "Informe um e-mail válido." };
    }
    if (input.password.length < 6) {
      return { ok: false, error: "A senha deve ter pelo menos 6 caracteres." };
    }

    const accounts = readAccounts();
    if (accounts.some((a) => a.email === email)) {
      return {
        ok: false,
        error: "Este e-mail já está cadastrado. Use a aba Entrar.",
      };
    }

    const created: StoredAccount = {
      id: `usr_${Date.now()}`,
      name,
      email,
      phone: input.phone?.trim() || "",
      provider: "email",
      passwordHash: simpleHash(input.password),
    };
    try {
      localStorage.setItem(
        STORAGE_ACCOUNTS_KEY,
        JSON.stringify([...accounts, created]),
      );
    } catch {
      // ignore
    }

    const sessionUser: CustomerUser = {
      id: created.id,
      name: created.name,
      email: created.email,
      phone: created.phone,
      provider: "email",
    };
    persistUser(sessionUser);
    return { ok: true };
  }

  function signInWithEmail(emailRaw: string, password: string) {
    const email = emailRaw.trim().toLowerCase();
    const accounts = readAccounts();
    const found = accounts.find((a) => a.email === email);
    if (!found || found.passwordHash !== simpleHash(password)) {
      return { ok: false, error: "E-mail ou senha incorretos." };
    }
    persistUser({
      id: found.id,
      name: found.name,
      email: found.email,
      phone: found.phone,
      provider: "email",
    });
    return { ok: true };
  }

  function signInWithGoogle(emailRaw?: string, nameRaw?: string) {
    const email = (emailRaw || "cliente.google@lojadoconde.com").trim().toLowerCase();
    const name = (nameRaw || email.split("@")[0] || "Cliente Google").trim();
    const sessionUser: CustomerUser = {
      id: `google_${simpleHash(email)}`,
      name,
      email,
      provider: "google",
    };
    persistUser(sessionUser);
    return { ok: true };
  }

  function signOut() {
    persistUser(null);
  }

  return (
    <CustomerAuthContext.Provider
      value={{ user, ready, signInWithEmail, registerWithEmail, signInWithGoogle, signOut }}
    >
      {children}
    </CustomerAuthContext.Provider>
  );
}

export function useCustomerAuth() {
  const ctx = useContext(CustomerAuthContext);
  if (!ctx) {
    throw new Error("useCustomerAuth must be used inside CustomerAuthProvider");
  }
  return ctx;
}

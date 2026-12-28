"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";

export interface AuthUser {
  id: string;
  email: string;
  username: string | null;
  role: string;
  isEmailVerified: boolean;
  createdAt?: string | null;
  avatarUrl?: string | null;
  bannerUrl?: string | null;
  bannerColor?: string | null;
  bio?: string | null;
}

interface AuthContextType {
  isAuthenticated: boolean;
  isLoading: boolean;
  user: AuthUser | null;
  signOut: () => Promise<void>;
  refreshUser: () => Promise<void>;
  updateUser: (patch: Partial<AuthUser>) => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

async function fetchAuthUser(signal?: AbortSignal): Promise<{
  authenticated: boolean;
  user: AuthUser | null;
}> {
  const res = await fetch("/api/auth/me", {
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    signal,
  });

  if (!res.ok) {
    return { authenticated: false, user: null };
  }

  const data = await res.json();
  if (!data.authenticated) {
    return { authenticated: false, user: null };
  }

  return {
    authenticated: true,
    user: {
      id: data.id,
      email: data.email,
      username: data.username,
      role: data.role,
      isEmailVerified: Boolean(data.isEmailVerified),
      createdAt: data.createdAt ?? null,
      avatarUrl: data.avatarUrl ?? null,
      bannerUrl: data.bannerUrl ?? null,
      bannerColor: data.bannerColor ?? null,
      bio: data.bio ?? null,
    },
  };
}

export function AuthProvider({
  children,
  initialAuthenticated = false,
}: { children: ReactNode; initialAuthenticated?: boolean }) {
  const [isAuthenticated, setIsAuthenticated] = useState(
    initialAuthenticated,
  );
  const [isLoading, setIsLoading] = useState(true);
  const [user, setUser] = useState<AuthUser | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;

    fetchAuthUser(controller.signal)
      .then((result) => {
        if (!active) return;
        setIsAuthenticated(result.authenticated);
        setUser(result.user);
      })
      .catch((err) => {
        if (!active) return;
        if (err instanceof DOMException && err.name === "AbortError") return;
        setIsAuthenticated(false);
        setUser(null);
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, []);

  const signOut = useCallback(async () => {
    try {
      await fetch("/api/auth/logout", {
        method: "POST",
        credentials: "include",
      });
    } finally {
      setIsAuthenticated(false);
      setUser(null);
      window.location.href = "/login";
    }
  }, []);

  const refreshUser = useCallback(async () => {
    try {
      const result = await fetchAuthUser();
      setIsAuthenticated(result.authenticated);
      setUser(result.user);
    } catch {
      // Mantiene el estado actual si falla el refresco manual
    }
  }, []);

  const updateUser = useCallback((patch: Partial<AuthUser>) => {
    setUser((prev) => (prev ? { ...prev, ...patch } : prev));
  }, []);

  return (
    <AuthContext.Provider
      value={{
        isAuthenticated,
        isLoading,
        user,
        signOut,
        refreshUser,
        updateUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return ctx;
}
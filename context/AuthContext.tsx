"use client";

import { createContext, useContext, useEffect, useState, ReactNode } from "react";

interface AuthContextType {
  isAuthenticated: boolean;
  isLoading: boolean;
  user: {
    id: string;
    email: string;
    username: string | null;
    role: string;
    isEmailVerified: boolean;
  } | null;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AuthContextType>({
    isAuthenticated: false,
    isLoading: true,
    user: null,
    signOut: async () => {},
  });

  let mounted = true;

  useEffect(() => {
    const loadSession = async () => {
      try {
        const res = await fetch("/api/auth/me", {
          credentials: "include",
          headers: { "Content-Type": "application/json" },
        });

        if (!mounted) return;

        if (res.ok) {
          const data = await res.json();
          setState({
            isAuthenticated: data.authenticated,
            isLoading: false,
            user: data.authenticated
              ? {
                  id: data.id,
                  email: data.email,
                  username: data.username,
                  role: data.role,
                  isEmailVerified: data.isEmailVerified,
                }
              : null,
            signOut: async () => {
              await fetch("/api/auth/logout", {
                method: "POST",
                credentials: "include",
              });
              setState((prev) => ({
                ...prev,
                isAuthenticated: false,
                user: null,
              }));
              window.location.href = "/login";
            },
          });
        } else {
          setState((prev) => ({
            ...prev,
            isAuthenticated: false,
            isLoading: false,
            user: null,
            signOut: async () => {
              window.location.href = "/login";
            },
          }));
        }
      } catch {
        if (!mounted) return;
        setState((prev) => ({
          ...prev,
          isAuthenticated: false,
          isLoading: false,
          user: null,
        }));
      }
    };

    loadSession();

    return () => {
      mounted = false;
    };
  }, []);

  return <AuthContext.Provider value={state}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return ctx;
}

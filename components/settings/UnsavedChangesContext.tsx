"use client";

import React from "react";
import { useRouter } from "next/navigation";

interface UnsavedChangesContextValue {
  hasUnsavedChanges: boolean;
  isSaving: boolean;
  shakeTick: number;
  warningText: string | null;
  setHasUnsavedChanges: (value: boolean) => void;
  setIsSaving: (value: boolean) => void;
  registerHandlers: (handlers: {
    onSave: () => Promise<boolean> | boolean;
    onReset: () => void;
  }) => void;
  triggerSave: () => Promise<boolean>;
  triggerReset: () => void;
  triggerShake: (message?: string) => void;
  requestNavigation: (href: string) => void;
  clearWarning: () => void;
}

const UnsavedChangesContext =
  React.createContext<UnsavedChangesContextValue | null>(null);

export function UnsavedChangesProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const router = useRouter();

  const [hasUnsavedChanges, setHasUnsavedChangesState] = React.useState(false);
  const [isSaving, setIsSaving] = React.useState(false);
  const [shakeTick, setShakeTick] = React.useState(0);
  const [warningText, setWarningText] = React.useState<string | null>(null);

  const handlersRef = React.useRef<{
    onSave: () => Promise<boolean> | boolean;
    onReset: () => void;
  }>({
    onSave: () => true,
    onReset: () => {},
  });

  const warningTimeoutRef = React.useRef<number | null>(null);

  const clearWarning = React.useCallback(() => {
    setWarningText(null);
    if (warningTimeoutRef.current !== null) {
      window.clearTimeout(warningTimeoutRef.current);
      warningTimeoutRef.current = null;
    }
  }, []);

  const triggerShake = React.useCallback(
    (message = "¡No olvides guardar tus cambios antes de salir!") => {
      setWarningText(message);
      setShakeTick((prev) => prev + 1);

      if (warningTimeoutRef.current !== null) {
        window.clearTimeout(warningTimeoutRef.current);
      }
      warningTimeoutRef.current = window.setTimeout(() => {
        setWarningText(null);
        warningTimeoutRef.current = null;
      }, 2400);
    },
    [],
  );

  const setHasUnsavedChanges = React.useCallback(
    (value: boolean) => {
      setHasUnsavedChangesState(value);
      if (!value) {
        clearWarning();
      }
    },
    [clearWarning],
  );

  const registerHandlers = React.useCallback(
    (handlers: {
      onSave: () => Promise<boolean> | boolean;
      onReset: () => void;
    }) => {
      handlersRef.current = handlers;
    },
    [],
  );

  const triggerSave = React.useCallback(async () => {
    setIsSaving(true);
    try {
      const ok = await handlersRef.current.onSave();
      if (ok) {
        setHasUnsavedChangesState(false);
        clearWarning();
      }
      return ok;
    } finally {
      setIsSaving(false);
    }
  }, [clearWarning]);

  const triggerReset = React.useCallback(() => {
    handlersRef.current.onReset();
    setHasUnsavedChangesState(false);
    clearWarning();
  }, [clearWarning]);

  const requestNavigation = React.useCallback(
    (href: string) => {
      if (!href) return;
      if (hasUnsavedChanges) {
        triggerShake();
        return;
      }
      router.push(href);
    },
    [hasUnsavedChanges, router, triggerShake],
  );

  React.useEffect(() => {
    if (!hasUnsavedChanges) return;

    const handleBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };

    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [hasUnsavedChanges]);

  React.useEffect(() => {
    return () => {
      if (warningTimeoutRef.current !== null) {
        window.clearTimeout(warningTimeoutRef.current);
      }
    };
  }, []);

  const value = React.useMemo<UnsavedChangesContextValue>(
    () => ({
      hasUnsavedChanges,
      isSaving,
      shakeTick,
      warningText,
      setHasUnsavedChanges,
      setIsSaving,
      registerHandlers,
      triggerSave,
      triggerReset,
      triggerShake,
      requestNavigation,
      clearWarning,
    }),
    [
      hasUnsavedChanges,
      isSaving,
      shakeTick,
      warningText,
      setHasUnsavedChanges,
      registerHandlers,
      triggerSave,
      triggerReset,
      triggerShake,
      requestNavigation,
      clearWarning,
    ],
  );

  return (
    <UnsavedChangesContext.Provider value={value}>
      {children}
    </UnsavedChangesContext.Provider>
  );
}

export function useUnsavedChanges() {
  const ctx = React.useContext(UnsavedChangesContext);
  if (!ctx) {
    throw new Error(
      "useUnsavedChanges debe usarse dentro de UnsavedChangesProvider",
    );
  }
  return ctx;
}
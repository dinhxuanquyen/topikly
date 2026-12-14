"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import type { User } from "@supabase/supabase-js";
import { getSupabase } from "@/lib/auth/client";
import { supabaseConfig } from "@/lib/auth/config";
import { syncLearning } from "@/lib/sync/engine";
import { LEARNING_CHANGED, getLearningOwner } from "@/lib/sync/scope";

interface AuthState {
  ready: boolean;
  configured: boolean;
  user: User | null;
  status: "guest" | "idle" | "syncing" | "synced" | "error";
  message: string;
  lastSynced: number | null;
  sync: (importGuest?: boolean) => Promise<void>;
}
const EMPTY: AuthState = {
  ready: true,
  configured: false,
  user: null,
  status: "guest",
  message: "",
  lastSynced: null,
  sync: async () => {},
};
const AuthContext = createContext<AuthState>(EMPTY);
export const useAuth = () => useContext(AuthContext);

export function AuthProvider({ children }: { children: ReactNode }) {
  const configured = Boolean(supabaseConfig());
  const [ready, setReady] = useState(!configured);
  const [user, setUser] = useState<User | null>(null);
  const [status, setStatus] = useState<AuthState["status"]>("guest");
  const [message, setMessage] = useState("");
  const [lastSynced, setLastSynced] = useState<number | null>(null);
  const busy = useRef(false);
  const sync = useCallback(
    async (importGuest = false) => {
      const client = getSupabase();
      if (!client || !user || busy.current) return;
      busy.current = true;
      setStatus("syncing");
      setMessage("");
      try {
        await syncLearning(client, user.id, importGuest);
        setStatus("synced");
        setLastSynced(Date.now());
        setMessage(
          importGuest ? "Đã nhập tiến độ khách và đồng bộ tài khoản." : "Đã đồng bộ tiến độ.",
        );
      } catch (error) {
        setStatus("error");
        setMessage(error instanceof Error ? error.message : "Chưa đồng bộ được. Hãy thử lại.");
      } finally {
        busy.current = false;
      }
    },
    [user],
  );

  useEffect(() => {
    const client = getSupabase();
    if (!client) return;
    let active = true;
    const initialOwner = getLearningOwner();
    const apply = (next: User | null) => {
      if (!active) return;
      if (initialOwner !== (next?.id ?? null)) {
        // Tải lại để mọi tác vụ lưu nháp đang chờ vẫn thuộc đúng chủ cũ.
        window.location.reload();
        return;
      }
      setUser(next);
      setStatus(next ? "idle" : "guest");
      setReady(true);
    };
    const { data: subscription } = client.auth.onAuthStateChange((_event, session) => {
      apply(session?.user ?? null);
    });
    void client.auth
      .getSession()
      .then(({ data, error }) => {
        if (!active) return;
        if (error) {
          setMessage("Không khôi phục được phiên đăng nhập. Hãy tải lại trang.");
          return;
        }
        apply(data.session?.user ?? null);
      })
      .catch(() => {
        if (active) setMessage("Không khôi phục được phiên đăng nhập. Hãy tải lại trang.");
      });
    return () => {
      active = false;
      subscription.subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (!ready || !user) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const schedule = () => {
      if (busy.current) return;
      clearTimeout(timer);
      timer = setTimeout(() => void sync(), 1500);
    };
    const refresh = () => {
      if (document.visibilityState === "visible") void sync();
    };
    const storageChanged = (event: StorageEvent) => {
      if (event.key?.startsWith("topikly:") && !event.key.includes(":sync-")) schedule();
    };
    const initial = setTimeout(() => void sync(), 0);
    const interval = setInterval(refresh, 30_000);
    window.addEventListener(LEARNING_CHANGED, schedule);
    window.addEventListener("online", refresh);
    window.addEventListener("focus", refresh);
    window.addEventListener("storage", storageChanged);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      clearTimeout(initial);
      clearTimeout(timer);
      clearInterval(interval);
      window.removeEventListener(LEARNING_CHANGED, schedule);
      window.removeEventListener("online", refresh);
      window.removeEventListener("focus", refresh);
      window.removeEventListener("storage", storageChanged);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [ready, user, sync]);

  return (
    <AuthContext.Provider value={{ ready, configured, user, status, message, lastSynced, sync }}>
      {children}
    </AuthContext.Provider>
  );
}

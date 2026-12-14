"use client";

import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { supabaseConfig } from "./config";

let client: SupabaseClient | null = null;
const timeoutFetch: typeof fetch = (input, init) =>
  fetch(input, {
    ...init,
    signal: init?.signal ?? AbortSignal.timeout(20_000),
  });
/** JWT cố định cho một lượt đồng bộ: đổi tài khoản giữa chừng không gửi dữ liệu sang chủ mới. */
export function getSyncClient(token: string): SupabaseClient {
  const config = supabaseConfig();
  if (!config) throw new Error("Đồng bộ chưa được cấu hình.");
  return createClient(config.url, config.key, {
    accessToken: async () => token,
    global: { fetch: timeoutFetch },
  });
}
export function getSupabase(): SupabaseClient | null {
  if (typeof window === "undefined") return null;
  if (client) return client;
  const config = supabaseConfig();
  if (!config) return null;
  client = createClient(config.url, config.key, {
    auth: {
      storageKey: "topikly:auth:v1",
      flowType: "pkce",
      detectSessionInUrl: true,
      persistSession: true,
      autoRefreshToken: true,
    },
    global: { fetch: timeoutFetch },
  });
  return client;
}

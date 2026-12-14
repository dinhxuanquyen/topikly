import { supabaseConfig } from "@/lib/auth/config";

// Chỉ dùng id cục bộ để chọn cache; quyền cloud luôn do JWT/RLS quyết định.
let owner: string | null = null;
let initialized = false;
export const LEARNING_CHANGED = "topikly:learning-changed";
export function getLearningOwner() {
  if (!initialized && typeof window !== "undefined") {
    initialized = true;
    try {
      if (supabaseConfig()) {
        const session = JSON.parse(localStorage.getItem("topikly:auth:v1") ?? "null");
        const id = session?.user?.id;
        if (typeof id === "string" && /^[a-f0-9-]{36}$/i.test(id)) owner = id;
      }
    } catch {
      /* Không đọc được phiên: dùng kho khách. */
    }
  }
  return owner;
}
export function setLearningOwner(value: string | null) {
  initialized = true;
  owner = value;
}
export function scopedName(name: string, user = getLearningOwner()) {
  return user ? `${name}:account:${user}` : name;
}
export function learningChanged() {
  if (typeof window !== "undefined") window.dispatchEvent(new Event(LEARNING_CHANGED));
}

import { act, render, screen, waitFor } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { beforeEach, afterEach, expect, it, vi } from "vitest";
import { AuthProvider, useAuth } from "./auth-provider";
import { setLearningOwner } from "@/lib/sync/scope";

const state = vi.hoisted(() => ({
  configured: true,
  session: null as null | { user: { id: string; email: string } },
  callback: null as null | ((event: string, session: unknown) => void),
  unsubscribe: vi.fn(),
  sync: vi.fn().mockResolvedValue(undefined),
}));
vi.mock("@/lib/auth/config", () => ({
  supabaseConfig: () =>
    state.configured ? { url: "https://example.supabase.co", key: "test" } : null,
}));
vi.mock("@/lib/auth/client", () => ({
  getSupabase: () =>
    state.configured
      ? {
          auth: {
            getSession: async () => ({ data: { session: state.session }, error: null }),
            onAuthStateChange: (callback: typeof state.callback) => {
              state.callback = callback;
              return { data: { subscription: { unsubscribe: state.unsubscribe } } };
            },
          },
        }
      : null,
}));
vi.mock("@/lib/sync/engine", () => ({ syncLearning: state.sync }));
function Consumer() {
  const auth = useAuth();
  return (
    <p>
      {auth.user?.email ?? "khách"} · {auth.status}
    </p>
  );
}
beforeEach(() => {
  state.configured = true;
  state.session = null;
  state.callback = null;
  vi.clearAllMocks();
  setLearningOwner(null);
});
afterEach(() => {
  setLearningOwner(null);
});
it("SSR vẫn có nội dung công khai khi Auth chưa khôi phục", () => {
  expect(
    renderToString(
      <AuthProvider>
        <h1>Bài học TOPIK công khai</h1>
      </AuthProvider>,
    ),
  ).toContain("Bài học TOPIK công khai");
});
it("khách không gọi đồng bộ cloud", async () => {
  render(
    <AuthProvider>
      <Consumer />
    </AuthProvider>,
  );
  expect(await screen.findByText("khách · guest")).toBeVisible();
  expect(state.sync).not.toHaveBeenCalled();
});
it("phiên đã lưu khôi phục đúng tài khoản và đồng bộ; lỗi mạng có thể thử lại", async () => {
  const id = "11111111-1111-4111-8111-111111111111";
  setLearningOwner(id);
  state.session = { user: { id, email: "learner@example.com" } };
  state.sync.mockRejectedValueOnce(new Error("Mất mạng"));
  function Retry() {
    const auth = useAuth();
    return (
      <>
        <Consumer />
        <button onClick={() => void auth.sync()}>Thử lại</button>
      </>
    );
  }
  const { getByRole } = render(
    <AuthProvider>
      <Retry />
    </AuthProvider>,
  );
  await waitFor(() => expect(screen.getByText("learner@example.com · error")).toBeVisible());
  await act(async () => {
    getByRole("button", { name: "Thử lại" }).click();
  });
  await waitFor(() => expect(screen.getByText("learner@example.com · synced")).toBeVisible());
  expect(state.sync).toHaveBeenCalledTimes(2);
});

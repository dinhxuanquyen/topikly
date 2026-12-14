import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AccountPanel } from "./account-panel";

const fake = vi.hoisted(() => ({
  state: {
    ready: true,
    configured: true,
    user: null as null | { email: string },
    status: "idle",
    message: "",
    lastSynced: null,
    sync: vi.fn(),
  },
  auth: {
    signInWithPassword: vi.fn(),
    signUp: vi.fn(),
    signOut: vi.fn(),
    signInWithOAuth: vi.fn(),
    resetPasswordForEmail: vi.fn(),
  },
}));
vi.mock("./auth-provider", () => ({ useAuth: () => fake.state }));
vi.mock("@/lib/auth/client", () => ({ getSupabase: () => ({ auth: fake.auth }) }));
beforeEach(() => {
  vi.clearAllMocks();
  Object.assign(fake.state, {
    configured: true,
    user: null,
    status: "idle",
    message: "",
    lastSynced: null,
  });
});
describe("tài khoản", () => {
  it("đăng nhập email; lỗi hiển thị để thử lại, không hiển thị lỗi thô", async () => {
    fake.auth.signInWithPassword.mockResolvedValue({ error: { message: "internal details" } });
    render(<AccountPanel />);
    fireEvent.change(screen.getByLabelText("Email"), { target: { value: "learner@example.com" } });
    fireEvent.change(screen.getByLabelText("Mật khẩu"), { target: { value: "example-password" } });
    fireEvent.submit(screen.getByRole("form", { name: "Đăng nhập bằng email" }));
    await waitFor(() =>
      expect(fake.auth.signInWithPassword).toHaveBeenCalledWith({
        email: "learner@example.com",
        password: "example-password",
      }),
    );
    expect(await screen.findByRole("alert")).toHaveTextContent("Không đăng nhập được");
    expect(screen.queryByText("internal details")).not.toBeInTheDocument();
  });
  it("đăng ký yêu cầu xác nhận email, không coi như đã đăng nhập", async () => {
    fake.auth.signUp.mockResolvedValue({ data: { session: null }, error: null });
    render(<AccountPanel />);
    fireEvent.click(screen.getByRole("button", { name: "Tạo tài khoản mới" }));
    fireEvent.change(screen.getByLabelText("Email"), { target: { value: "learner@example.com" } });
    fireEvent.change(screen.getByLabelText("Mật khẩu"), { target: { value: "example-password" } });
    fireEvent.submit(screen.getByRole("form", { name: "Tạo tài khoản" }));
    expect(await screen.findByRole("status")).toHaveTextContent("kiểm tra email");
    expect(screen.queryByRole("button", { name: "Đăng xuất" })).not.toBeInTheDocument();
  });
  it("chỉ nhập tiến độ khách khi người học bấm nút", () => {
    fake.state.user = { email: "learner@example.com" };
    render(<AccountPanel />);
    expect(fake.state.sync).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Nhập tiến độ khách trên máy này" }));
    expect(fake.state.sync).toHaveBeenCalledWith(true);
  });
  it("khi thiếu cấu hình vẫn giải thích chế độ khách", () => {
    fake.state.configured = false;
    render(<AccountPanel />);
    expect(screen.getByText(/Đăng nhập và đồng bộ chưa sẵn sàng/)).toBeVisible();
    expect(screen.queryByRole("form")).not.toBeInTheDocument();
  });
});

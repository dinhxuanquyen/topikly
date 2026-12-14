"use client";

import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { getSupabase } from "@/lib/auth/client";
import { useAuth } from "./auth-provider";

export function AccountPanel() {
  const auth = useAuth();
  const [mode, setMode] = useState<"signin" | "signup" | "reset">("signin");
  const [pending, setPending] = useState(false);
  const [notice, setNotice] = useState("");
  const [failed, setFailed] = useState(false);
  const client = getSupabase();
  async function run(action: () => Promise<void>) {
    setPending(true);
    setNotice("");
    setFailed(false);
    try {
      await action();
    } catch (error) {
      setFailed(true);
      setNotice(error instanceof Error ? error.message : "Không kết nối được. Hãy thử lại.");
    } finally {
      setPending(false);
    }
  }
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!client) return;
    const data = new FormData(event.currentTarget);
    const email = String(data.get("email")).trim();
    const password = String(data.get("password"));
    await run(async () => {
      if (mode === "reset") {
        const { error } = await client!.auth.resetPasswordForEmail(email, {
          redirectTo: `${location.origin}/tai-khoan?recovery=1`,
        });
        if (error) throw new Error("Không gửi được email đặt lại mật khẩu. Hãy thử lại sau.");
        setNotice("Nếu email có tài khoản, bạn sẽ nhận được liên kết đặt lại mật khẩu.");
      } else if (mode === "signup") {
        const { data, error } = await client!.auth.signUp({
          email,
          password,
          options: { emailRedirectTo: `${location.origin}/tai-khoan` },
        });
        if (error)
          throw new Error(
            "Chưa tạo được tài khoản. Kiểm tra email, dùng mật khẩu ít nhất 8 ký tự hoặc thử lại sau.",
          );
        if (!data.session)
          setNotice("Hãy kiểm tra email để xác nhận tài khoản, sau đó đăng nhập tại đây.");
      } else {
        const { error } = await client!.auth.signInWithPassword({ email, password });
        if (error)
          throw new Error(
            "Không đăng nhập được. Kiểm tra email, mật khẩu và xác nhận email của bạn.",
          );
      }
    });
  }
  const panel = "mx-auto w-full max-w-3xl px-4 pt-8 md:px-6";
  if (!auth.ready)
    return (
      <section className={panel} aria-label="Tài khoản">
        <p role="status">{auth.message || "Đang khôi phục tài khoản…"}</p>
      </section>
    );
  if (!auth.configured)
    return (
      <section className={panel} aria-label="Tài khoản">
        <div className="rounded-2xl border-2 border-line p-5">
          <h1 className="text-2xl font-extrabold">Tài khoản của bạn</h1>
          <p className="mt-2 text-muted-foreground">
            Đăng nhập và đồng bộ chưa sẵn sàng. Bạn vẫn có thể học và lưu tiến độ trên thiết bị này.
          </p>
        </div>
      </section>
    );
  if (auth.user)
    return (
      <section className={panel} aria-label="Tài khoản">
        <div className="space-y-4 rounded-2xl border-2 border-line p-5 md:p-6">
          <div>
            <h1 className="text-2xl font-extrabold">Tài khoản của bạn</h1>
            <p className="mt-1 break-all text-muted-foreground">{auth.user.email}</p>
          </div>
          <p role="status" aria-live="polite">
            {auth.status === "syncing"
              ? "Đang đồng bộ tiến độ…"
              : auth.message || "Tiến độ được lưu riêng cho tài khoản của bạn."}
            {auth.lastSynced && auth.status !== "syncing"
              ? ` Lần gần nhất: ${new Date(auth.lastSynced).toLocaleTimeString("vi-VN")}.`
              : ""}
          </p>
          <div className="flex flex-wrap gap-3">
            <Button
              className="min-h-11 px-4"
              disabled={auth.status === "syncing" || pending}
              onClick={() => void auth.sync()}
            >
              Đồng bộ ngay
            </Button>
            <Button
              variant="outline"
              className="min-h-11 px-4"
              disabled={auth.status === "syncing" || pending}
              onClick={() => void auth.sync(true)}
            >
              Nhập tiến độ khách trên máy này
            </Button>
            <Button
              variant="ghost"
              className="min-h-11 px-4"
              disabled={pending || auth.status === "syncing"}
              onClick={() =>
                void run(async () => {
                  const { error } = await client!.auth.signOut({ scope: "local" });
                  if (error)
                    throw new Error("Chưa đăng xuất được. Hãy kiểm tra kết nối rồi thử lại.");
                })
              }
            >
              Đăng xuất
            </Button>
          </div>
          <p className="text-sm text-muted-foreground">
            Nhập tiến độ khách sẽ bổ sung lịch sử và các mục tài khoản chưa có, giữ nguyên dữ liệu
            khách. Khi đăng xuất, bạn trở về tiến độ khách riêng trên máy này.
          </p>
          {notice && <p role={failed ? "alert" : "status"}>{notice}</p>}
          <PasswordRecovery />
        </div>
      </section>
    );
  return (
    <section className={panel} aria-label="Đăng nhập">
      <div className="grid gap-6 rounded-2xl border-2 border-line p-5 md:grid-cols-2 md:p-6">
        <div>
          <h1 className="text-2xl font-extrabold">Học tiếp trên mọi thiết bị</h1>
          <p className="mt-3 leading-7 text-muted-foreground">
            Đăng nhập để lưu lịch sử làm bài, lộ trình, từ đã thuộc, lịch ôn và bài viết nháp vào
            tài khoản.
          </p>
          <p className="mt-3 text-sm text-muted-foreground">
            Bạn vẫn có thể tiếp tục học ở chế độ khách. Sau khi đăng nhập, chọn nhập tiến độ để mang
            dữ liệu hiện có vào tài khoản.
          </p>
        </div>
        <form
          onSubmit={submit}
          className="space-y-4"
          aria-label={
            mode === "signup"
              ? "Tạo tài khoản"
              : mode === "reset"
                ? "Quên mật khẩu"
                : "Đăng nhập bằng email"
          }
        >
          <h2 className="text-lg font-bold">
            {mode === "signup"
              ? "Tạo tài khoản"
              : mode === "reset"
                ? "Đặt lại mật khẩu"
                : "Đăng nhập"}
          </h2>
          <label className="block text-sm font-bold">
            Email
            <input
              name="email"
              type="email"
              autoComplete="email"
              required
              maxLength={254}
              className="mt-1 block min-h-11 w-full rounded-xl border-2 border-line bg-background px-3 font-normal focus-visible:outline-2 focus-visible:outline-ring"
            />
          </label>
          {mode !== "reset" && (
            <label className="block text-sm font-bold">
              Mật khẩu
              <input
                name="password"
                type="password"
                required
                minLength={mode === "signup" ? 8 : 1}
                maxLength={128}
                autoComplete={mode === "signup" ? "new-password" : "current-password"}
                className="mt-1 block min-h-11 w-full rounded-xl border-2 border-line bg-background px-3 font-normal focus-visible:outline-2 focus-visible:outline-ring"
              />
            </label>
          )}
          <Button type="submit" className="min-h-11 w-full px-4" disabled={pending}>
            {pending
              ? "Đang xử lý…"
              : mode === "signup"
                ? "Tạo tài khoản"
                : mode === "reset"
                  ? "Gửi liên kết đặt lại"
                  : "Đăng nhập"}
          </Button>
          {mode === "signin" && (
            <Button
              type="button"
              variant="outline"
              className="min-h-11 w-full px-4"
              disabled={pending}
              onClick={() =>
                void run(async () => {
                  const { error } = await client!.auth.signInWithOAuth({
                    provider: "google",
                    options: { redirectTo: `${location.origin}/tai-khoan` },
                  });
                  if (error)
                    throw new Error("Không kết nối được Google. Hãy thử đăng nhập bằng email.");
                })
              }
            >
              Tiếp tục với Google
            </Button>
          )}
          <div className="flex flex-wrap gap-x-4 gap-y-2">
            <button
              type="button"
              disabled={pending}
              className="min-h-11 text-sm font-bold text-primary underline underline-offset-4"
              onClick={() => {
                setMode(mode === "signup" ? "signin" : "signup");
                setNotice("");
              }}
            >
              {mode === "signup" ? "Đã có tài khoản? Đăng nhập" : "Tạo tài khoản mới"}
            </button>
            <button
              type="button"
              disabled={pending}
              className="min-h-11 text-sm text-muted-foreground underline underline-offset-4"
              onClick={() => {
                setMode(mode === "reset" ? "signin" : "reset");
                setNotice("");
              }}
            >
              {mode === "reset" ? "Quay lại đăng nhập" : "Quên mật khẩu?"}
            </button>
          </div>
          {notice && (
            <p role={failed ? "alert" : "status"} className="text-sm leading-6">
              {notice}
            </p>
          )}
        </form>
      </div>
    </section>
  );
}

function PasswordRecovery() {
  const [notice, setNotice] = useState("");
  const [pending, setPending] = useState(false);
  if (
    typeof window === "undefined" ||
    new URLSearchParams(window.location.search).get("recovery") !== "1"
  )
    return null;
  return (
    <form
      aria-label="Đặt mật khẩu mới"
      className="space-y-3 border-t border-line pt-4"
      onSubmit={(event) => {
        event.preventDefault();
        const password = String(new FormData(event.currentTarget).get("password"));
        setPending(true);
        void getSupabase()!
          .auth.updateUser({ password })
          .then(({ error }) =>
            setNotice(error ? "Chưa đổi được mật khẩu. Hãy thử lại." : "Đã cập nhật mật khẩu."),
          )
          .catch(() => setNotice("Không kết nối được. Hãy thử lại."))
          .finally(() => setPending(false));
      }}
    >
      <label className="block font-bold">
        Mật khẩu mới
        <input
          name="password"
          type="password"
          autoComplete="new-password"
          minLength={8}
          maxLength={128}
          required
          className="mt-1 block min-h-11 w-full rounded-xl border-2 border-line bg-background px-3"
        />
      </label>
      <Button type="submit" disabled={pending} className="min-h-11 px-4">
        Lưu mật khẩu mới
      </Button>
      <p role="status">{notice}</p>
    </form>
  );
}

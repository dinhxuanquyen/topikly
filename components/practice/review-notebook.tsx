"use client";

import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { Button, buttonVariants } from "@/components/ui/button";
import type { PublicQuestion } from "@/lib/practice/types";
import { examReviewQueue, reviewQueue, type ReviewItem } from "@/lib/practice/review";
import { useLearningHistory } from "@/components/progress/use-learning-history";
import { setMarked } from "./guest-store";
import { PracticeRunner } from "./practice-runner";
import { dueQuestionReviews, questionReviewSchedule } from "@/lib/practice/review-schedule";
import { subscribeClock } from "@/components/progress/use-clock";
import { useAuth } from "@/components/auth/auth-provider";
import { matchesReviewSearch } from "@/lib/practice/review-search";

export function ReviewNotebook({ program, catalog }: { program: string; catalog: ReviewItem[] }) {
  const { user } = useAuth();
  return (
    <ReviewNotebookContent
      key={`${program}:${user?.id ?? "guest"}`}
      program={program}
      catalog={catalog}
    />
  );
}

function ReviewNotebookContent({ program, catalog }: { program: string; catalog: ReviewItem[] }) {
  const history = useLearningHistory(program);
  const [error, setError] = useState("");
  const [mode, setMode] = useState<"scheduled" | "wrong" | "marked" | "exam">("scheduled");
  const [limit, setLimit] = useState(5);
  const [skill, setSkill] = useState("");
  const [type, setType] = useState("");
  const [query, setQuery] = useState("");
  const searchInput = useRef<HTMLInputElement>(null);
  const [visible, setVisible] = useState(20);
  const [session, setSession] = useState<PublicQuestion[] | null>(null);
  const [busy, setBusy] = useState(false);
  const starting = useRef(false);
  const listHeading = useRef<HTMLHeadingElement>(null);
  const sessionContainer = useRef<HTMLDivElement>(null);
  const focusAfterAction = useRef(false);
  const now = useSyncExternalStore(
    subscribeClock,
    () => Math.floor(Date.now() / 1000) * 1000,
    () => 0,
  );
  const schedule = useMemo(
    () => questionReviewSchedule(program, catalog, history.answers, history.exams, now),
    [program, catalog, history.answers, history.exams, now],
  );
  const matchesFilter = (item: ReviewItem) =>
    (!skill || item.skill === skill) &&
    (!type || item.type_code === type) &&
    matchesReviewSearch(item, query);
  const upcoming = schedule.filter((item) => item.dueAt > now && matchesFilter(item));
  useEffect(() => {
    if (!focusAfterAction.current) return;
    focusAfterAction.current = false;
    const heading = session
      ? sessionContainer.current?.querySelector<HTMLHeadingElement>("h2")
      : listHeading.current;
    heading?.focus();
  }, [session]);
  const unsearchedQueue =
    mode === "scheduled"
      ? dueQuestionReviews(schedule, now, { skill, type }).map((item) => ({
          ...item,
          marked: history.progress.some((row) => row.questionId === item.id && row.marked),
        }))
      : mode === "exam"
        ? examReviewQueue(catalog, history, { skill, type })
        : reviewQueue(catalog, history.progress, { mode, skill, type });
  const queue = unsearchedQueue.filter((item) => matchesReviewSearch(item, query));
  const filtered = Boolean(skill || type || query.trim());
  function changeMode(next: typeof mode) {
    setMode(next);
    setVisible(20);
  }
  const types = [
    ...new Map(
      catalog.filter((q) => !skill || q.skill === skill).map((q) => [q.type_code, q.title]),
    ).entries(),
  ];
  async function start() {
    if (starting.current || !queue.length) return;
    starting.current = true;
    setBusy(true);
    setError("");
    try {
      const params = new URLSearchParams({ program });
      queue.slice(0, limit).forEach((q) => params.append("id", q.id));
      const response = await fetch(`/api/practice/review?${params}`, {
        signal: AbortSignal.timeout(15000),
      });
      if (!response.ok) throw new Error();
      const questions: PublicQuestion[] = await response.json();
      if (!questions.length) throw new Error();
      focusAfterAction.current = true;
      setSession(questions);
    } catch {
      setError("Chưa tải được câu ôn. Kiểm tra kết nối và thử lại.");
    } finally {
      starting.current = false;
      setBusy(false);
    }
  }
  if (!history.ready || !now) return <p role="status">Đang đọc sổ câu trên thiết bị…</p>;
  if (session)
    return (
      <div ref={sessionContainer} className="space-y-4">
        <Button
          variant="outline"
          className="min-h-11"
          onClick={() => {
            focusAfterAction.current = true;
            setSession(null);
          }}
        >
          Về sổ câu
        </Button>
        <PracticeRunner
          program={program}
          questions={session}
          freshAttempt
          exitHref={`/${program}/luyen-tap/on-tap`}
        />
      </div>
    );
  const selectClass =
    "min-h-11 max-w-full rounded-xl border border-input bg-background px-3 text-base";
  return (
    <div className="space-y-5">
      <div>
        <h2
          ref={listHeading}
          tabIndex={-1}
          className="rounded text-xl font-semibold focus-visible:outline-2 focus-visible:outline-ring"
        >
          Chọn phiên ôn của bạn
        </h2>
        <p className="mt-2 text-sm leading-6 text-muted-foreground">
          Ôn câu đến hạn trước, ưu tiên câu có lần trả lời gần nhất sai và lỗi lặp nhiều. Mỗi phiên
          chọn 5 hoặc 10 câu để tập trung đọc kỹ lời giải.
        </p>
      </div>
      <div className="flex flex-wrap gap-2" aria-label="Loại câu ôn">
        <Button
          className="min-h-11"
          disabled={busy}
          variant={mode === "scheduled" ? "default" : "outline"}
          aria-pressed={mode === "scheduled"}
          onClick={() => changeMode("scheduled")}
        >
          Ôn theo lịch
        </Button>
        <Button
          disabled={busy}
          className="min-h-11"
          variant={mode === "wrong" ? "default" : "outline"}
          aria-pressed={mode === "wrong"}
          onClick={() => changeMode("wrong")}
        >
          Sai khi luyện
        </Button>
        <Button
          disabled={busy}
          className="min-h-11"
          variant={mode === "exam" ? "default" : "outline"}
          aria-pressed={mode === "exam"}
          onClick={() => changeMode("exam")}
        >
          Sai trong đề thi
        </Button>
        <Button
          disabled={busy}
          className="min-h-11"
          variant={mode === "marked" ? "default" : "outline"}
          aria-pressed={mode === "marked"}
          onClick={() => changeMode("marked")}
        >
          Đã đánh dấu
        </Button>
      </div>
      <div className="grid grid-cols-2 gap-3 sm:flex sm:flex-wrap">
        <select
          disabled={busy}
          aria-label="Kỹ năng"
          className={selectClass}
          value={skill}
          onChange={(e) => {
            setSkill(e.target.value);
            setType("");
            setVisible(20);
          }}
        >
          <option value="">Nghe và Đọc</option>
          <option value="reading">Đọc</option>
          <option value="listening">Nghe</option>
        </select>
        <select
          disabled={busy}
          aria-label="Dạng câu"
          className={selectClass + " min-w-0 flex-1"}
          value={type}
          onChange={(e) => {
            setType(e.target.value);
            setVisible(20);
          }}
        >
          <option value="">Tất cả dạng câu</option>
          {types.map(([code, title]) => (
            <option key={code} value={code}>
              {code} · {title}
            </option>
          ))}
        </select>
        <select
          aria-label="Số câu mỗi phiên"
          className={selectClass + " col-span-2"}
          value={limit}
          disabled={busy}
          onChange={(event) => setLimit(Number(event.target.value))}
        >
          <option value={5}>5 câu/phiên</option>
          <option value={10}>10 câu/phiên</option>
        </select>
      </div>
      <div className="space-y-2">
        <label htmlFor="review-search" className="block text-sm font-semibold">
          Tìm trong sổ câu
        </label>
        <div className="flex items-center gap-2">
          <input
            id="review-search"
            ref={searchInput}
            type="search"
            maxLength={200}
            value={query}
            disabled={busy}
            aria-describedby="review-search-help"
            className={selectClass + " min-w-0 flex-1"}
            onChange={(event) => {
              setQuery(event.target.value);
              setVisible(20);
            }}
          />
          {filtered && (
            <Button
              variant="outline"
              disabled={busy}
              className="min-h-11 shrink-0"
              onClick={() => {
                setQuery("");
                setSkill("");
                setType("");
                setVisible(20);
                searchInput.current?.focus();
              }}
            >
              Xóa bộ lọc
            </Button>
          )}
        </div>
        <p id="review-search-help" className="text-sm text-muted-foreground">
          Tìm theo mã câu, mã dạng, tên dạng hoặc tên đề trong mục đang chọn. Có thể gõ tiếng Việt
          không dấu; chưa tìm trong nội dung câu hỏi và lời giải.
        </p>
      </div>
      {error && (
        <p role="alert" className="text-coral-700">
          {error}
        </p>
      )}
      {history.failed && (
        <p role="status" className="text-muted-foreground">
          Không đọc được một phần lịch sử trên thiết bị. Danh sách có thể chưa đầy đủ.
        </p>
      )}
      <section className="rounded-2xl bg-surface p-4 md:p-6" aria-label="Danh sách ôn tập">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <p role="status" aria-atomic="true" className="text-lg">
            <strong className="text-3xl font-normal tabular-nums">{queue.length}</strong> câu{" "}
            {mode === "marked" ? "đã đánh dấu" : mode === "scheduled" ? "đến hạn" : "cần ôn"}
          </p>
          <Button
            className="min-h-11"
            disabled={!queue.length || busy}
            onClick={() => void start()}
          >
            {busy ? "Đang tải…" : `Ôn ${Math.min(limit, queue.length)} câu`}
          </Button>
        </div>
        {!queue.length ? (
          <div className="space-y-3">
            <p>
              {filtered
                ? "Không có câu phù hợp với bộ lọc này."
                : mode === "scheduled"
                  ? "Chưa có câu đến hạn. Câu đã làm sẽ được lên lịch từ lịch sử luyện tập và đề thi còn lưu."
                  : mode === "wrong"
                    ? "Chưa có câu cần ôn. Các câu có lần trả lời gần nhất sai sẽ xuất hiện ở đây."
                    : mode === "exam"
                      ? "Chưa có câu trắc nghiệm cần ôn từ các đề đã nộp trên thiết bị này."
                      : "Chưa đánh dấu câu nào. Dùng nút đánh dấu khi luyện tập để lưu câu muốn xem lại."}
            </p>
            <Link
              className={buttonVariants({ variant: "outline", className: "min-h-11" })}
              href={`/${program}/${mode === "exam" ? "de-thi" : "luyen-tap"}`}
            >
              {mode === "exam" ? "Xem đề thi" : "Đến luyện tập"}
            </Link>
          </div>
        ) : (
          <ul className="divide-y divide-border">
            {queue.slice(0, visible).map((q) => (
              <li key={q.id} className="flex items-center justify-between gap-3 py-3">
                <div className="min-w-0">
                  <p className="font-semibold">
                    {q.type_code} · {q.title}
                  </p>
                  <p className="text-sm text-muted-foreground">
                    {q.skill === "reading" ? "Đọc" : "Nghe"} ·{" "}
                    {"examTitle" in q ? `${q.examTitle} · Câu ${q.examNumber}` : q.id}
                  </p>
                  {"dueAt" in q && (
                    <p className="mt-1 text-sm text-muted-foreground tabular-nums">
                      {q.lastCorrect
                        ? "Kiểm tra lại sau một khoảng thời gian"
                        : "Sai hoặc bỏ trống ở lần gần nhất"}{" "}
                      · {q.mistakes} lần sai trong lịch sử còn lưu
                    </p>
                  )}
                </div>
                {q.marked && (
                  <Button
                    variant="ghost"
                    className="min-h-11 shrink-0"
                    aria-label={`Bỏ đánh dấu ${q.id}`}
                    onClick={async () => {
                      const saved = await setMarked(
                        { program, questionId: q.id, type_code: q.type_code, skill: q.skill },
                        false,
                      );
                      if (!saved) setError("Chưa lưu được thay đổi đánh dấu. Hãy thử lại.");
                    }}
                  >
                    Bỏ dấu
                  </Button>
                )}
              </li>
            ))}
          </ul>
        )}
        {queue.length > 20 && (
          <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-muted-foreground tabular-nums">
              Hiển thị {Math.min(visible, queue.length)}/{queue.length} câu theo thứ tự ưu tiên.
              Phiên ôn bắt đầu từ các câu đầu danh sách phù hợp.
            </p>
            {visible < queue.length && (
              <Button
                variant="outline"
                disabled={busy}
                className="min-h-11"
                onClick={() => setVisible((count) => count + 20)}
              >
                Xem thêm {Math.min(20, queue.length - visible)} câu
              </Button>
            )}
          </div>
        )}
        {mode === "scheduled" && (
          <div className="mt-4 space-y-2 text-sm leading-6 text-muted-foreground">
            <p className="tabular-nums">
              {upcoming.length} câu chưa đến hạn
              {upcoming[0]
                ? ` · Lần ôn kế tiếp: ${new Date(upcoming[0].dueAt).toLocaleString("vi-VN")}`
                : ""}
              .
            </p>
            <p>
              Trả lời đúng khi đến hạn sẽ giãn lịch lần lượt 1, 3, 7, 14, 30 ngày. Làm lại trước hạn
              không giãn lịch; trả lời sai đưa câu về ôn ngay. Đây là lịch gợi ý, chưa phải chứng
              nhận đã thuộc.
            </p>
          </div>
        )}
      </section>
      <p className="text-sm text-muted-foreground">
        Gồm câu luyện và câu trắc nghiệm từ đề đã nộp còn lưu trong tiến độ hiện tại. Đúng lần gần
        nhất sẽ đưa câu ra khỏi mục câu sai; mục Ôn theo lịch vẫn hẹn kiểm tra lại. Lịch sử và dấu
        đánh dấu được giữ.
      </p>
    </div>
  );
}

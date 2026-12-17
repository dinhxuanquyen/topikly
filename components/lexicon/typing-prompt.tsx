"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { matchesTypedWord, normalizeTypedWord } from "@/lib/lexicon/typing-answer";

export function TypingPrompt({
  hangul,
  revealed,
  onReveal,
}: {
  hangul: string;
  revealed: boolean;
  onReveal: () => void;
}) {
  const [answer, setAnswer] = useState("");
  const [result, setResult] = useState<"correct" | "mismatch" | "skipped" | null>(null);
  const composing = useRef(false);
  const input = useRef<HTMLInputElement>(null);
  const feedback = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    input.current?.focus();
  }, []);
  useEffect(() => {
    if (revealed) feedback.current?.focus();
  }, [revealed]);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (revealed || composing.current || !normalizeTypedWord(answer)) return;
    setResult(matchesTypedWord(answer, hangul) ? "correct" : "mismatch");
    onReveal();
  }
  return (
    <form onSubmit={submit} className="mt-5 space-y-3">
      <label className="block text-sm font-semibold">
        Gõ từ tiếng Hàn
        <input
          ref={input}
          lang="ko"
          type="text"
          value={answer}
          readOnly={revealed}
          autoComplete="off"
          autoCapitalize="off"
          spellCheck={false}
          maxLength={200}
          aria-describedby="typing-help"
          onChange={(event) => setAnswer(event.target.value)}
          onCompositionStart={() => {
            composing.current = true;
          }}
          onCompositionEnd={() => {
            composing.current = false;
          }}
          onKeyDown={(event) => {
            if (event.key === "Enter" && (event.nativeEvent.isComposing || composing.current))
              event.preventDefault();
          }}
          className="mt-2 min-h-12 w-full rounded-xl border border-input bg-background px-3 py-2 text-xl outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
        />
      </label>
      <p id="typing-help" className="text-sm leading-6 text-muted-foreground">
        Nhớ từ trên thẻ qua nghĩa tiếng Việt. Bật bàn phím tiếng Hàn để gõ; từ đồng nghĩa khác có
        thể không khớp chính tả của thẻ.
      </p>
      {!revealed ? (
        <div className="flex flex-wrap gap-3">
          <Button type="submit" disabled={!normalizeTypedWord(answer)} className="min-h-11">
            Kiểm tra từ
          </Button>
          <Button
            type="button"
            variant="outline"
            className="min-h-11"
            onClick={() => {
              setResult("skipped");
              onReveal();
            }}
          >
            Xem từ để học lại
          </Button>
        </div>
      ) : (
        <p
          ref={feedback}
          tabIndex={-1}
          role="status"
          className="rounded-xl bg-background p-3 text-sm leading-6 focus-visible:outline-2 focus-visible:outline-ring"
        >
          {result === "correct"
            ? "Khớp chính tả của thẻ."
            : result === "mismatch"
              ? "Chưa khớp chính tả của thẻ. So sánh từ bạn gõ với từ tiếng Hàn phía trên."
              : "Bạn đã xem từ để học lại."}{" "}
          Tự đánh giá mức nhớ bên dưới để lưu lượt ôn và đặt lịch tiếp theo.
        </p>
      )}
    </form>
  );
}

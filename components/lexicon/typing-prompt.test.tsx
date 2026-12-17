import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { TypingPrompt } from "./typing-prompt";

describe("nhập từ tiếng Hàn", () => {
  it("không nộp trống hoặc nộp khi IME đang ghép, nhận Enter sau khi ghép xong", () => {
    const reveal = vi.fn();
    render(<TypingPrompt hangul="경제" revealed={false} onReveal={reveal} />);
    const input = screen.getByRole("textbox", { name: "Gõ từ tiếng Hàn" });
    expect(input).toHaveFocus();
    expect(screen.getByRole("button", { name: "Kiểm tra từ" })).toBeDisabled();
    fireEvent.submit(input.closest("form")!);
    expect(reveal).not.toHaveBeenCalled();
    fireEvent.change(input, { target: { value: "경제" } });
    fireEvent.compositionStart(input);
    expect(fireEvent.keyDown(input, { key: "Enter", isComposing: true })).toBe(false);
    fireEvent.submit(input.closest("form")!);
    expect(reveal).not.toHaveBeenCalled();
    fireEvent.compositionEnd(input);
    fireEvent.submit(input.closest("form")!);
    expect(reveal).toHaveBeenCalledOnce();
  });
});

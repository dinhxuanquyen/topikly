import { describe, expect, it } from "vitest";
import { matchesTypedWord, normalizeTypedWord } from "./typing-answer";

describe("so khớp từ Hàn đã gõ", () => {
  it("chấp nhận Hangul ghép/tách Unicode và khoảng trắng thừa", () => {
    expect(matchesTypedWord(`  ${"경제".normalize("NFD")}  `, "경제")).toBe(true);
    expect(matchesTypedWord("마음\u00a0  먹다", "마음 먹다")).toBe(true);
    expect(normalizeTypedWord(" 경제\n ")).toBe("경제");
  });
  it("không bỏ khoảng cách trong cụm từ hoặc nhận sai chính tả/từ đồng nghĩa", () => {
    expect(matchesTypedWord("마음먹다", "마음 먹다")).toBe(false);
    expect(matchesTypedWord("경재", "경제")).toBe(false);
    expect(matchesTypedWord("휴지", "쓰레기")).toBe(false);
    expect(matchesTypedWord("경제!", "경제")).toBe(false);
  });
  it("không coi câu rỗng hoặc Jamo chưa ghép xong là đúng", () => {
    expect(matchesTypedWord("   ", "")).toBe(false);
    expect(matchesTypedWord("ㄱㅕㅇㅈㅔ", "경제")).toBe(false);
  });
});

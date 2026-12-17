/** Chỉ bỏ khoảng trắng thừa và chuẩn hóa Unicode; giữ nguyên khoảng cách giữa các từ. */
export function normalizeTypedWord(value: string): string {
  return value.normalize("NFC").trim().replace(/\s+/gu, " ");
}

/** So khớp chính tả của thẻ, không suy luận từ đồng nghĩa hoặc chấm khả năng dùng từ. */
export function matchesTypedWord(answer: string, hangul: string): boolean {
  const normalized = normalizeTypedWord(answer);
  return normalized.length > 0 && normalized === normalizeTypedWord(hangul);
}

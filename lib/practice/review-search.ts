import type { ReviewItem } from "./review";

function normalize(value: string): string {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .normalize("NFC");
}

/** Tìm metadata được công khai trong sổ câu; giữ nguyên thứ tự ưu tiên của hàng đợi. */
export function matchesReviewSearch(
  item: ReviewItem & { examTitle?: string; examNumber?: number },
  query: string,
): boolean {
  const terms = normalize(query).trim().split(/\s+/).filter(Boolean);
  const text = normalize(
    [
      item.id,
      item.type_code,
      item.title,
      item.skill === "reading" ? "Đọc" : "Nghe",
      item.examTitle ?? "",
      item.examNumber === undefined ? "" : `Câu ${item.examNumber}`,
    ].join(" "),
  );
  return terms.every((term) => text.includes(term));
}

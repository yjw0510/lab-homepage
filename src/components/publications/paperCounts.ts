export function formatPaperCount(count: number, lang: string): string {
  if (lang === "ko") return `${count}편`;
  return `${count} ${count === 1 ? "paper" : "papers"}`;
}

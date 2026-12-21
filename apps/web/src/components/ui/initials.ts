const LEGAL_PREFIXES = new Set(["PT", "CV", "UD", "PD", "PERUM", "PERSERO", "YAYASAN"]);
const LEGAL_SUFFIXES = new Set(["TBK"]);

export function extractInitials(name: string, fallback = "LK"): string {
  const rawWords = name
    .trim()
    .split(/\s+/)
    .map((part) => part.replace(/[^a-zA-Z0-9]/g, ""))
    .filter((part) => part.length > 0);

  let words = rawWords;
  while (words.length > 1 && LEGAL_PREFIXES.has((words[0] ?? "").toUpperCase())) {
    words = words.slice(1);
  }
  while (words.length > 1 && LEGAL_SUFFIXES.has((words[words.length - 1] ?? "").toUpperCase())) {
    words = words.slice(0, -1);
  }

  const first = words[0];
  const second = words[1];

  if (first && second) {
    return `${first.charAt(0)}${second.charAt(0)}`.toUpperCase();
  }
  if (first) {
    return first.slice(0, 2).toUpperCase();
  }
  return fallback;
}

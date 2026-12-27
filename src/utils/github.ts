/** Literal highlighting: provider text is always rendered as React text, never HTML. */
export function highlightParts(message: string, word: string) {
  const text = message.slice(0, 300);
  const needle = word.trim().toLowerCase();
  const suffix = message.length > 300 ? '…' : '';
  if (!needle) return [{ text: text + suffix, match: false }];

  const lowerText = text.toLowerCase();
  const parts: { text: string; match: boolean }[] = [];
  let start = 0;

  while (start < text.length) {
    const at = lowerText.indexOf(needle, start);
    if (at === -1) break;
    if (at > start) parts.push({ text: text.slice(start, at), match: false });
    parts.push({ text: text.slice(at, at + needle.length), match: true });
    start = at + needle.length;
  }

  parts.push({ text: text.slice(start) + suffix, match: false });
  return parts;
}

import { Fragment } from "react";

const MAX_HIGHLIGHTS = 1000;

export function HighlightText({
  text,
  query,
}: {
  text: string;
  query: string;
}) {
  const needle = query.trim();
  if (!needle) return text;

  // Search lowercases without a locale, so highlights must not follow one.
  const source = text.toLowerCase();
  const target = needle.toLowerCase();
  // Lowercasing expands "İ" (U+0130) into two code units. Folded indexes after
  // such a character no longer address the original text, so map them back.
  const expansions: number[] = [];
  if (source.length !== text.length)
    for (
      let at = text.indexOf("\u0130");
      at >= 0;
      at = text.indexOf("\u0130", at + 1)
    )
      expansions.push(at + expansions.length);
  // A match starting inside an expansion belongs to the expanded character,
  // while one ending inside it covers the whole character.
  const toText = (index: number, end: boolean) => {
    let mapped = index;
    for (const start of expansions) {
      if (start + (end ? 1 : 0) >= index) break;
      mapped--;
    }
    return mapped;
  };
  const parts: { text: string; hit: boolean }[] = [];
  let cursor = 0;
  let folded = 0;
  let count = 0;

  while (count < MAX_HIGHLIGHTS) {
    const index = source.indexOf(target, folded);
    if (index < 0) break;
    const from = Math.max(cursor, toText(index, false));
    const to = toText(index + target.length, true);
    if (from > cursor)
      parts.push({ text: text.slice(cursor, from), hit: false });
    parts.push({ text: text.slice(from, to), hit: true });
    cursor = to;
    folded = index + target.length;
    count++;
  }

  if (!parts.length) return text;
  if (cursor < text.length)
    parts.push({ text: text.slice(cursor), hit: false });

  return (
    <>
      {parts.map((part, index) =>
        part.hit ? (
          <mark className="search-mark" key={index}>
            {part.text}
          </mark>
        ) : (
          <Fragment key={index}>{part.text}</Fragment>
        ),
      )}
    </>
  );
}

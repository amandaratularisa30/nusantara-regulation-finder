import { useMemo } from "react";

import { buildSnippet } from "@/lib/snippet";

/** Cuplikan teks dokumen dengan kata query di-highlight. */
export function SnippetText({
  teks,
  terms,
  maxWords = 45,
  className,
}: {
  teks: string;
  terms: ReadonlySet<string>;
  maxWords?: number;
  className?: string;
}) {
  const snippet = useMemo(() => buildSnippet(teks, terms, maxWords), [teks, terms, maxWords]);
  return (
    <p className={className}>
      {snippet.truncatedStart ? "… " : null}
      {snippet.parts.map((part, i) =>
        part.hit ? (
          <mark key={i} className="rounded-xs bg-highlight px-0.5 text-highlight-foreground">
            {part.text}
          </mark>
        ) : (
          <span key={i}>{part.text}</span>
        ),
      )}
      {snippet.truncatedEnd ? " …" : null}
    </p>
  );
}

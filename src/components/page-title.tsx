import type { ReactNode } from "react";

export function PageTitle({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="mb-6 max-w-3xl">
      <h1 className="font-serif text-3xl font-semibold tracking-tight text-foreground">{title}</h1>
      {children ? <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{children}</p> : null}
    </div>
  );
}

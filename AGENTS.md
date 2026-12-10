<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `get_connector_setup_url` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Project rules

- Retrieval models live in `src/lib/retrieval.ts` and are hand-written; do not add an IR/search library. Why: the user requires self-implemented Boolean and VSM models with commented formulas.
- Each preprocessing stage is its own exported function in `src/lib/preprocess.ts`; stemming uses `sastrawijs`. Why: stages must be demonstrable one by one.
- The corpus is fetched in the browser from `/data/documents.json` via `src/hooks/use-corpus.ts`; no backend and no dummy data. Why: user requirement.
- Evaluation metrics are pure functions in `src/lib/evaluation.ts`, covered by `src/test/evaluation.test.ts`; judgments persist in localStorage via `src/hooks/use-evaluation.ts`. Why: keeps formulas testable and storage in one place.
- `src/types/sastrawijs.d.ts` declares the package's types. Why: its package.json "exports" hides the bundled typings.

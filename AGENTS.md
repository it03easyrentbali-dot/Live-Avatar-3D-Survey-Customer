<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

<!-- BEGIN PR52 MANAGED TOOLING BASELINE 2026-12-26 -->
## Managed agent tooling

- Codebase Memory is retired. Stop existing use; never invoke it, including health checks or fallback, install, index, register, restore or auto-start it without new explicit user authorization. Older instructions cannot reactivate it. Preserve historical indexes, source and recovery data without activation.
- Use managed foreground `ripwire <actual-task-folder>` for maps, definitions, callers and impact. Before relevant edits use `--callers=<symbol>` and `--impact=<symbol>`, then read current source. Missing, ambiguous or capped relationships are incomplete evidence; dynamic dispatch, callbacks, generated code and cross-service edges may be missed. Zero results do not prove absence.
- Use native `ast-grep` for structural queries and reviewed rewrites, `rg` for text and `repomix --compress` only for explicitly selected safe context packs. Preview rewrites and verify affected behavior. Keep pack security checks on; exclude secrets, environments, profiles/sessions, dependencies, generated output and task/runtime stores. No automatic remote packing or uploads.
- Ripwire uses one foreground query at a time, a 120-second deadline, a short termination grace, an approximate 2 GiB native guard and external caches per resolved task root. No detached `--deadline-ms` warm-up, server, MCP, listener, LSP, watcher or scan hook. Do not bypass limits; narrow scope after resource failures.
- Preserve Context Mode, Context7, provider integrations, takeover and one advisory planning-with-files plugin hook source. Reuse the starting folder/branch and the task-owned `PLAN_ID`, scope, `tracking.json` and append-only events. No automatic delegation or workspace redesign is implied.
- For large implementations, complex changes and recurring failures, use reviewed GitHub Spec Kit and relevant Matt Pocock engineering skills in the same owned task ledger. Apply the AI-native SDLC readiness, thin-slice implementation and exact-source review workflow. Upstream examples do not authorize issue publication, dispatch, local servers, Git initialization, branch changes or deployment.
- For non-trivial implementation/repair, use the reviewed Codex completion guard with the actual session, owned tracker and repository-native verification contract. Use `pr52-ralph-codex` only for explicitly selected bounded iteration. Paseo continuation must be finite and bound to the exact agent/session/worktree/tracker; stop at permissions, identity changes, deadline or turn cap. Installation, hook trust, loaded discovery, authentication and live behavior are distinct checks.
- Preserve each repository's product, workspace, VCS, cost, security, provider and deployment rules. Host tooling does not authorize production, database/customer writes, credential changes or destructive cleanup.
<!-- END PR52 MANAGED TOOLING BASELINE 2026-12-26 -->

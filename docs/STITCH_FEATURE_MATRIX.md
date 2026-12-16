# UI UX Enhancer (Google Stitch) + Gemini backup: feature matrix and audit

Date: 2026-12-02. Scope: local workspace `D:\HCI`, uncommitted.

## How to read the status column

| Status | Meaning |
|---|---|
| **Built, mock-tested** | Implemented; unit and/or browser E2E tests pass against an in-memory mock of the Stitch MCP server or a mocked `/api/stitch`. **Not yet run against the live Stitch service** (no `STITCH_API_KEY` was configured in `.env.local` during this work). |
| **Built, tested (app only)** | Runs entirely inside ProtoForge; covered by unit or E2E tests. |
| **Not available** | The official Stitch API does not offer it; nothing was faked. |
| **Not exposed** | Supported by the API and the backend, but no UI button, with the reason given. |

**Live update 2026-12-17:** with the owner's key in `.env.local`, these ran against the real Stitch service: `list_projects`, project creation, `generate_screen_from_text` (about 112 s per screen, returned in one call locally, no polling needed), `download_file` (HTML and screenshot), and the full in-app flow (Dashboard "UI UX Enhancer" button, conversion to 126 editable elements, Enhancer tab report). Edit, variants, sync-back, design systems and project rename/delete have not yet been run live and remain mock-tested.

## Sources used (Phase 2)

- The 19 official Stitch MCP tool schemas as delivered by the Stitch MCP server to the Antigravity client (`~/.gemini/antigravity/mcp/stitch_stitch/*.json`, captured 2026-12-02).
- The official `@google/stitch-sdk` 0.3.5 source (Apache-2.0), found in the local npm cache: transport (`StreamableHTTPClientTransport`, MCP `initialize` handshake), auth headers (`X-Goog-Api-Key`, or Bearer + `X-Goog-User-Project`), response types (`outputComponents[].design.screens`, `designSystem`, `suggestion`, `screenMetadata.status`), and the REST upload endpoint `POST /v1/projects/{id}/screens:batchCreate`.
- The SDK README states it is "not an officially supported Google product"; Stitch is a Google Labs experiment with no published quota tables.

## Architecture

```
Browser (no keys)                       Server (keys from .env.local / host env)
-----------------                       ----------------------------------------
Dashboard prompt  --->  design-engine.ts  ---> /api/stitch ---> stitch-server.ts ---> stitch/mcp.ts ---> stitch.googleapis.com/mcp
 (engine: Auto |        Stitch first, then                       (actions, validation,   (MCP handshake, session,
  Stitch only |         Gemini chain backup                       guarded writes)          SSE/JSON parsing, redaction)
  Gemini only)          ---> generate-site.ts ---> /api/generate or browser provider chain (Gemini, Groq, ...)

Stitch HTML ---> stitch/import.ts (html-parser + tailwind resolver + material-icons) ---> editable composition sections
```

Files: `src/lib/stitch/{types,mcp,html-parser,tailwind,tailwind-palette,material-icons,import,theme-sync}.ts`, `src/lib/stitch-server.ts`, `src/lib/stitch-client.ts`, `src/lib/design-engine.ts`, `src/editor/{StitchPanel,CompareModal,GenerationOverlay}.tsx`, `api/stitch.ts`, `netlify/functions/stitch.mts`, `vite.config.ts` (local `/api/stitch`).

## Feature matrix

| Feature | Native Stitch | Gemini | App implementation | Status |
|---|---|---|---|---|
| Text-to-UI | Yes, `generate_screen_from_text` (deviceType, modelId, designSystem) | Yes, composition JSON | Dashboard button labelled **UI UX Enhancer**; result converted to editable sections; device and model selectable | **Verified live** 2026-12-17 |
| On/off switch | n/a | n/a | Settings > General: UI UX Enhancer on (default) or off; when on, choose Gemini backup or Stitch only. Whole-page redesigns in the AI tab go to Stitch (`edit_screens`) for Stitch pages | Built, tested (app only) |
| Default engine + automatic fallback | n/a | n/a | Auto mode: Stitch first; Gemini chain if Stitch is not set up, errors, hits a limit, or cannot do the task. Fallback only for new designs, never mid-edit | Built, mock-tested |
| Manual engine choice | n/a | n/a | Auto / UI UX Enhancer only / Gemini only, saved per browser | Built, mock-tested |
| Honest provenance | n/a | n/a | Every page stores `provenance` (engine, model, fallback reason); toasts, AI tab ("Engine attempts, in order") and Enhancer tab show who made it | Built, mock-tested |
| Long generations | Tool docs: may take minutes, do not retry, poll `get_screen` | n/a | Server reports `pending` before the host time limit; browser polls `pollScreens` (up to 12 checks); generation is never re-sent; only a request that never reached our backend is retried once | Built, mock-tested |
| Image-to-UI | **No** image input in the generation tools | Yes (`inlineData`) | Reference image goes to Gemini (browser chain, env key, or `/api/generate`); other providers are skipped with a clear error; no synthesizer fallback for images | Built, mock-tested (Gemini mocked) |
| Upload an image or HTML as a Stitch screen | REST `screens:batchCreate` (used by the official SDK; no MCP tool) | n/a | Backend action `uploadScreen` exists | Not exposed: whether Stitch can then turn an image screen into UI via `edit_screens` is undocumented, so no button promises it |
| Multi-screen projects | Yes, screens in a project, shared design system | Pages | "Add a screen to this Stitch project" uses the linked project and saved design system; each screen becomes a page | Built, mock-tested |
| Prompt edit of a screen | Yes, `edit_screens` | n/a (Gemini edits are per element/section/theme) | Enhancer tab: result added as a new page by default, or replaces the page after confirmation (undoable) | Built, mock-tested |
| Variations | Yes, `generate_variants` 1-5, REFINE/EXPLORE/REIMAGINE, aspects | Seeds and directions | Enhancer tab: options, Stitch screenshots side by side, "Add as page" per variant | Built, mock-tested |
| Compare engines | n/a | n/a | "Compare both engines" runs Stitch and Gemini in parallel; modal with live previews; nothing applied until chosen; "Keep both" adds labelled pages | Built, mock-tested |
| Element-level editing | **No** (Stitch returns HTML + screenshot) | n/a | ProtoForge converter turns HTML into composition nodes: text, headings, buttons, links, images, background images, icons, inputs, dividers, groups, grids; then the existing inspector, layers, drag, resize, duplicate, delete, context menu and AI element edits work on them | Built, tested (app only) |
| Unsupported content | n/a | n/a | Inline SVG kept as an image of the original markup; video/iframe/canvas shown as labelled placeholders; original markup listed in the import report; hidden-everywhere elements skipped and counted | Built, tested (app only) |
| Source snapshot and recovery | n/a | n/a | Original Stitch HTML (up to 250 KB) and its SHA-256 are stored with the page; "View original" and "Restore original import" (undoable) | Built, tested (app only) |
| Sync edits back | Yes, `update_screen` (replaces HTML) | n/a | Page exported to HTML; confirmation required (server refuses without `confirmOverwrite`); conflict check against the import hash (409 with the remote HTML); choices: import remote as page, overwrite anyway, cancel; previous remote HTML kept and restorable | Built, mock-tested |
| Responsive | `deviceType` per generation; HTML uses Tailwind breakpoints | Breakpoint overrides | Converter maps mobile-first `sm/md/lg/xl` classes to ProtoForge desktop/tablet/mobile overrides, including per-breakpoint visibility (new `hidden` style, toggle in the inspector) | Built, tested (app only, E2E checks nav hidden on phone) |
| Typography, colour, spacing fidelity | n/a | n/a | Tailwind config colours/fonts/radii, Stitch's named type scale (`text-label-lg` etc.) and spacing tokens read without evaluating page JS; palette from installed Tailwind (v4, close to Stitch's v3); per-side padding (new style fields); `whitespace-nowrap`; hover colours | Built, tested (app only) |
| Design systems | Yes: list, create, update, apply, DESIGN.md upload, create-from-DESIGN.md | Theme AI edits | Enhancer tab: save theme as design system (create then update, as the tool docs require), optionally apply to this screen, list, use for new screens, apply; DESIGN.md upload; font/radius approximations reported | Built, mock-tested |
| Project management | Yes: list (owned/shared, paged), get, create, rename, delete | Local projects | Enhancer tab: list, page through, open screens, import selected screens, rename; delete needs typed `DELETE <id>` (server enforces) | Built, mock-tested |
| Asset retrieval | Yes, `download_file` (HTML, screenshot) | n/a | Used for every import; screenshots shown for variants | Built, mock-tested |
| `download_assets` tool | Writes to a local directory (client-side SDK helper) | n/a | Not used: ProtoForge has no server filesystem; `download_file` covers it | Not exposed |
| `update_project` canvas layout (positions, groups) | Yes | n/a | Only title and visibility are sent | Not exposed: ProtoForge has its own canvas |
| Code export | HTML only (`download_file`) | n/a | Existing React TSX / HTML / JSON export works on imported pages | Built, tested (app only) |
| Usage and quota handling | Errors only (no quota API) | Provider cooldowns | Rate-limit errors classified (`RATE_LIMITED`), shown, and trigger fallback in Auto | Built, mock-tested |
| Security | Key in `X-Goog-Api-Key` | Key server-side via `/api/generate` | `STITCH_API_KEY` read only on the server; never echoed (redaction of the key and `AIza...` strings in errors); bundle scanned, no key; inputs validated; delete/overwrite need explicit confirmation | Built, tested |
| Skeleton loaders | n/a | n/a | Generation overlay (real phases only, no timed fake steps), Enhancer lists, Dashboard status | Built |
| Terms and Privacy | n/a | n/a | `src/routes/Legal.tsx` updated for Stitch, reference images and sync-back | Built |

## Known limitations (honest list)

1. **Partly live-verified.** Generation, project listing/creation and download work live (2026-12-17). Edit, variants, sync-back, design systems and project management are still mock-tested only.
2. **Conversion is approximate.** Not mapped: gradients (a gradient image overlay becomes a flat overlay), focus/peer/group variants other than hover, animations, partial-side radius, `divide-*`, table row/col spans, inline formatting inside a sentence (bold words are merged into the text), form field box styling (uses the theme field style), Material icons with no Phosphor match (placeholder circle, listed). The import report counts each.
3. **Tailwind palette version.** Stitch pages load the Tailwind v3 CDN; the converter uses the installed v4 palette, so named palette colours can differ by a point or two (custom config colours are exact).
4. **Button icons render after the text** (ProtoForge button layout), even when Stitch put the icon first.
5. **Hosted time limits.** Netlify ends functions at about 30 s and Vercel at 60 s here; long Stitch jobs therefore always go through polling when deployed. Local dev waits up to 290 s.
6. **Image-to-UI needs Gemini.** Without a Gemini key the app refuses image requests instead of faking them.
7. **Large originals.** Stitch HTML over 250 KB is not stored in the browser; re-import it from Stitch instead.
8. **Two pre-existing E2E failures** (`canvas.spec.ts`: "drag an element into another container…", "Edit with AI from the context menu…") also fail on the untouched baseline snapshot in this environment, so they are not caused by this work; they are not fixed here.

## Test evidence (2026-12-02, local Windows, installed Google Chrome via `PW_CHROMIUM_PATH`)

| Suite | Result | Live or mocked |
|---|---|---|
| `npx vitest run` | 150/150 pass (100 existing + 50 new: importer 18, backend 19, engine routing 13) | Mocked Stitch MCP server and mocked Gemini |
| `npx playwright test stitch` | 6/6 pass | Mocked `/api/stitch` and `/api/generate` |
| `npx playwright test editor canvas` | 22/24 pass; the 2 failures are pre-existing (see limitation 8) | Mocked `/api/generate` |
| `npm run build` (tsc + vite) | Pass | n/a |
| Server typecheck (`api/`, `netlify/functions/`) | Pass | n/a |
| Bundle secret scan (`dist/`) | No keys; only the `AIza...` placeholder text from Settings | n/a |

## Running it live

1. Add `STITCH_API_KEY=...` (and `GEMINI_API_KEY=...` for the backup) to `D:\HCI\.env.local`. Do not use the `VITE_` prefix.
2. `npm run dev`, open the Dashboard: the engine row should say "UI UX Enhancer ready".
3. Generate with **UI UX Enhancer**, then try the Enhancer tab (edit, variants, design system). Report any error text; the backend passes Stitch's own messages through (with keys redacted).

# Google Stitch integration: assessment and recommendation

> **Superseded on 2026-12-02.** The project owner decided to integrate Stitch as the primary engine ("UI UX Enhancer") with Gemini as backup. The implementation, its verified scope and its limitations are in [STITCH_FEATURE_MATRIX.md](./STITCH_FEATURE_MATRIX.md). This file is kept as the earlier assessment.

Date: 2026-12-01. Status at the time: **researched, not implemented** (see recommendation).

## What was checked
Public documentation only. No Stitch API key was available, so no Stitch call was made and nothing below was verified by running it.

Sources read:
- Stitch SDK README, https://github.com/google-labs-code/stitch-sdk (Apache-2.0, `@google/stitch-sdk`)
- Unofficial MCP setup guide, https://stitchprompt.com/docs/mcp/setup/
- Third-party blog, https://sotaaz.com/post/stitch-mcp-api-en

## Capabilities (as documented)
- SDK: `project.generate(prompt, deviceType)`, `screen.edit(prompt)`, `screen.variants(prompt, { variantCount 1-5, creativeRange, aspects })`, `getHtml()` (download URL for HTML), `getImage()` (screenshot URL), design-system methods.
- MCP endpoint `https://stitch.googleapis.com/mcp` with tools such as `generate_screen_from_text`, `edit_screens`, `generate_variants`.
- Auth: API key (`X-Goog-Api-Key`, SDK env `STITCH_API_KEY`) or OAuth access token plus a Google Cloud project; OAuth tokens expire after about an hour.

## Constraints
- The SDK README states it is **not an officially supported Google product**; Stitch is a Google Labs experiment.
- No official quotas are published. A third-party blog cites free-tier monthly generation limits but says they are not officially documented.
- Output is **HTML plus a screenshot**, not structured design data. ProtoForge's editor, inspector, AI edits and exports all work on its own JSON schema (composition node trees). Using Stitch output would need an HTML-to-node converter, and anything the converter cannot map would become uneditable.
- It would add a second external dependency and a second secret to the Netlify functions, on top of a free-tier Gemini key that already runs out of quota during benchmarks.

## Possible benefit
- Concept exploration: `generate_variants` with `creativeRange` could show several directions side by side, as screenshots, before the user picks one to build in ProtoForge.
- Reference critique: a Stitch screenshot could serve as a visual reference for the user. It would not be ProtoForge's design.

## Recommendation
Do **not** integrate Stitch now. The main problem (repetitive output) was caused by ProtoForge's own schema and prompt, and it is addressed internally: compositions, design directions and variation seeds. Stitch output cannot enter the editable canvas without a lossy conversion, the API is experimental and unofficial, and it cannot be tested without a key.

If it is added later, it should be an **optional "explore references" panel**:
1. A Netlify function `/api/stitch-variants` that holds `STITCH_API_KEY` server-side only (never a `VITE_` variable), has its own rate limit, and returns screenshot URLs and Stitch's text description.
2. The UI shows the screenshots as references and lets the user pass one description to ProtoForge's own generator as extra guidance.
3. When the key is missing or the call fails, the panel says so and nothing else changes. Rendering, editing, storage and export never depend on it.

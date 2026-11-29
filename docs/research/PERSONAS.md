# ProtoForge: Target User Personas & Academic Research Framework

> **Academic Rigor Note**: The personas described in this document represent **Proposed User Archetypes (Proto-Personas)** formulated from target audience analysis (University Students, Junior Developers, and Early-Stage Startup Founders) to guide software architecture. In accordance with university research integrity standards, these archetypes are documented as **hypotheses and assumptions to be validated**, not as fabricated empirical study participants.

---

## 1. Persona Classification Framework

| Persona Archetype | Academic/Professional Role | Technical Proficiency | Primary Use Case | Assumption Status |
| :--- | :--- | :--- | :--- | :--- |
| **Maya Chen** | University CS / HCI Student | Intermediate (React basics, Git) | Course projects, hackathons, capstones | Proposed Archetype (Pre-Study) |
| **Alex Rivera** | Junior Frontend Developer | Advanced Beginner (TypeScript, CSS) | Client agency landing page variations | Proposed Archetype (Pre-Study) |
| **David O'Connor** | Non-Technical Startup Founder | Novice (No code, visual mental model) | Rapid MVP validation and investor pitches | Proposed Archetype (Pre-Study) |

---

## 2. Proposed Archetypes (Hypotheses)

### Archetype 1: Maya Chen — The Computer Science Student
* **Demographics:** Age 21 | 3rd Year B.S. in Computer Science | Minor in HCI
* **Context:** Builds multiple full-stack and frontend course assignments per semester. Participates in weekend hackathons.
* **Hypothesized Pain Points:**
  - Starting from a blank `create-react-app` or Vite canvas consumes 3–5 hours before any business logic can be written.
  - Figma prototypes do not produce production-grade React components, requiring redundant manual re-coding.
  - Generic LLM code generation (monolithic 1,000-line prompt responses) frequently produces syntax errors and hallucinated libraries.
* **Target Value Proposition:** Prompt-to-UI scaffolding that outputs modular, clean React TSX components with Tailwind CSS mapped to an inspectable JSON schema.
* **Empirical Validation Questions for Study:**
  1. How many hours do you typically spend scaffolding UI vs. coding logic for coursework?
  2. What is your failure rate when using commercial LLMs to generate frontend code?

---

### Archetype 2: Alex Rivera — The Junior Frontend Developer
* **Demographics:** Age 24 | Junior Software Engineer at Digital Agency | 1.5 Years Professional Experience
* **Context:** Works on fast-paced client projects requiring multiple layout explorations (e.g., hero split vs. centered, pricing tiers vs. feature comparison).
* **Hypothesized Pain Points:**
  - Clients and designers request surgical text or layout edits; regenerating whole pages via AI prompts frequently destroys previous styling adjustments.
  - Lack of reversible state history in generative AI tools makes rapid design reviews stressful.
* **Target Value Proposition:** Targeted element-level AI prompt refinement, visual drag-and-drop layer reordering, and instant undo/version restoration.
* **Empirical Validation Questions for Study:**
  1. When using AI generation tools, how often does regenerating an element unexpectedly corrupt surrounding sections?
  2. How essential is version rollback when presenting iterations to stakeholders?

---

### Archetype 3: David O'Connor — The Non-Technical Startup Founder
* **Demographics:** Age 34 | B2B SaaS Founder / Small Business Owner | Background in Business Operations
* **Context:** Validates new market ideas with prospective customers and angel investors before committing capital to full development teams.
* **Hypothesized Pain Points:**
  - Professional UI design agency retainers exceed \$5,000–\$15,000.
  - Traditional no-code builders (e.g., Webflow, Framer) have steep learning curves with hundreds of nested CSS layout controls.
* **Target Value Proposition:** Plain English conversational UI generation, instant interactive preview, and one-click self-contained HTML export that runs in any browser.
* **Empirical Validation Questions for Study:**
  1. Can a user with zero CSS/HTML background customize copy and colors within 5 minutes?
  2. Does the exported standalone prototype serve investor presentation needs?

---

## 3. Persona-to-Requirement Traceability Matrix

| Persona Need | Addressed By Feature | Architectural Component | Verification Test Case |
| :--- | :--- | :--- | :--- |
| Modular React component export | React TSX Exporter | `src/lib/export-react.ts` | `tests/export-react.test.ts` (TC-09) |
| Layout scaffolding without broken syntax | Schema Validator & Repair | `src/lib/schema-validator.ts` | `tests/schema-validator.test.ts` (TC-01, TC-02) |
| Non-destructive element edits | Targeted AI Editing | `src/editor/AgentPanel.tsx` | Manual Test (TC-04) |
| Rapid visual block reordering | Drag-and-Drop Layers | `src/editor/LayersPanel.tsx` | Manual Test (TC-05) |
| Reversible exploration | Undo/Redo & Version History | `src/store/configStore.ts`, `src/editor/VersionHistory.tsx` | Manual Test (TC-06, TC-07) |
| Zero-setup standalone prototype | Self-Contained HTML Export | `src/lib/export-html.ts` | `tests/export-html.test.ts` (TC-08) |

---

## 4. Participant Recruitment Screener for Future User Study

When conducting the empirical usability evaluation (Phase 3), participants must satisfy the following criteria:
1. **Student Cohort ($n = 5$):** Currently enrolled in undergraduate or graduate computing/design courses; has completed at least one course involving React or HTML/CSS.
2. **Developer Cohort ($n = 3$):** 0–2 years of professional software development experience; actively writes modern JavaScript/TypeScript.
3. **Product/Founder Cohort ($n = 2$):** Non-developer product managers, founders, or business analysts with experience creating software mockups.

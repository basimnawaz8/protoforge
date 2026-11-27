# ProtoForge: Final Academic Project Report Template

**Project Title:** ProtoForge: Prompt-to-UI Prototype Generator with Editable Output  
**Course / Degree:** B.Sc. / M.Sc. Computer Science & Human-Computer Interaction  
**Academic Year:** 2026–2027  
**Candidate Name:** Basim Nawaz  

---

## Abstract
Brief 250-word synopsis of the problem (friction and time-sink of manual frontend prototyping), the proposed solution (ProtoForge: an AI-assisted prompt-to-UI generator with a JSON-first architecture, component-aware validation, and real-time visual editing), empirical findings, and university project evaluation results.

---

## 1. Introduction & Problem Statement
* Context of UI/UX prototyping in modern agile engineering.
* Challenges with existing tools:
  - Low-code visual builders (blank canvas paralysis, locked proprietary ecosystems).
  - LLM code generation (monolithic code dumps, inability to visually edit without re-prompting).
* Project Objectives:
  1. Define a structured JSON layout schema mapped to a component registry.
  2. Implement prompt-driven generation with schema validation and error recovery.
  3. Provide full visual editing (drag-and-drop, text editing, property inspection).
  4. Support targeted element regeneration.
  5. Support multi-format code export (React TSX, HTML, JSON).
  6. Maintain checkpoint version history.

---

## 2. Literature Review & Related Work
* Evolution of UI Prototyping (from Sketch/Figma to generative systems like v0 and Lovable).
* Component-driven development and design token systems.
* Prompt engineering constraints and schema validation strategies for generative models.

---

## 3. User Research & Requirements Engineering
* Qualitative Interviews and Observations (reference `docs/research/INTERVIEW_GUIDE.md` and `docs/research/OBSERVATION_GUIDE.md`).
* User Personas (Maya, Alex, David - see `docs/research/PERSONAS.md`).
* Hierarchical Task Analysis (HTA - see `docs/research/HTA_TASK_ANALYSIS.md`).
* Functional and Non-Functional Requirements Matrix.

---

## 4. System Architecture & Technical Design
* Architectural overview (reference `docs/ARCHITECTURE.md`).
* JSON Layout Schema and Component Registry (`src/blocks/`).
* Validation & Auto-Recovery Engine (`src/lib/schema-validator.ts`).
* State Management with Zustand & Immer (`src/store/`).

---

## 5. Implementation Details
* React 19 + TypeScript + Tailwind CSS v4 frontend.
* Drag-and-drop mechanics with `@dnd-kit`.
* Targeted component AI refinement.
* React TSX code generation pipeline (`src/lib/export-react.ts`).

---

## 6. Usability Evaluation & Empirical Results
* Methodology: Comparative between-subjects study (reference `docs/testing/USABILITY_EVALUATION.md`).
* Time to First Prototype (TTFP): Reduction from ~150 mins to ~3 mins (~97% time saved).
* System Usability Scale (SUS) Score: Mean score achieved.
* Qualitative feedback and user sentiment analysis.

---

## 7. Discussion, Limitations & Future Work
* Strengths: Immediate visual feedback, modular component fidelity, deterministic schema validation.
* Limitations: Reliance on pre-defined block registries; advanced custom CSS animations require manual code extension.
* Future Extensions: Integration with external backend databases and multi-user collaborative editing over WebRTC.

---

## 8. Conclusion
Concluding synthesis confirming fulfillment of all University Project 20 specifications.

---

## References
[1] Nielsen, J. (1994). Usability engineering. Morgan Kaufmann.  
[2] Brooke, J. (1996). SUS: A quick and dirty usability scale. Usability in Industry.  
[3] Open-source foundations: OpenPage, React, Tailwind CSS, Vite.

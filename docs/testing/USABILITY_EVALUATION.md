# ProtoForge: Usability Evaluation Protocol & Benchmark Study Design

> **Academic Rigor & Ethics Notice**: In compliance with university academic integrity requirements, all numerical metrics presented in the comparative evaluation table represent **Hypothesized Target Benchmarks (H1–H4)** formulated for the empirical evaluation protocol. No empirical participant data or SUS survey results are fabricated. This document provides the complete, ethically sound protocol ready for human participant testing.

---

## 1. Research Objectives & Hypotheses

The evaluation protocol addresses **University Project Requirement #10**: *"Evaluate the system's quality and time saved compared with manual prototyping."*

### Hypotheses:
* **H1 (Efficiency):** Participants using ProtoForge will achieve at least a **75% reduction** in Time to First Prototype (TTFP) compared to manual UI assembly.
* **H2 (Error Rate):** AI-assisted generation with schema validation will result in significantly fewer layout syntax errors and broken component dependencies than manual boilerplate coding.
* **H3 (Task Completion):** Novice and student participants will achieve a higher task completion rate for multi-section responsive pages using ProtoForge.
* **H4 (System Usability):** ProtoForge will achieve a System Usability Scale (SUS) score exceeding **80/100 (Grade A, High Acceptability)**.

---

## 2. Experimental Design

* **Design Type:** Between-Subjects Controlled Laboratory Study.
* **Participants:** Target $N = 10$ to $20$ participants partitioned into two balanced cohorts:
  - **Cohort A (Control Group):** Traditional prototyping using manual component libraries (Figma / Create-React-App boilerplate).
  - **Cohort B (Experimental Group):** ProtoForge AI prompt-to-UI generator and visual canvas editor.
* **Independent Variable:** Prototyping methodology (Manual vs. ProtoForge).
* **Dependent Variables:** Task Completion Time (seconds), Task Completion Rate (%), Error / Correction Incidents, Single Ease Question (SEQ), System Usability Scale (SUS).

---

## 3. Evaluation Benchmark Target Framework

| Metric | Measurement Operationalization | Control Group Target (Manual Prototyping) | ProtoForge Target (Hypothesized Benchmark) | Expected Effect |
| :--- | :--- | :--- | :--- | :--- |
| **Time to First Prototype (TTFP)** | Elapsed time from prompt/brief reading to viewable 4-section responsive page | 90–150 minutes | 3–6 minutes | $\ge 90\%$ time reduction |
| **Task Completion Rate** | Percentage of participants completing all 5 standardized tasks | $60\% - 75\%$ | $\ge 90\%$ | Significant increase |
| **Layout Syntax Errors** | Count of unhandled compile errors, broken HTML tags, or invalid CSS | High ($> 5$ per participant) | 0 (Schema auto-repair) | Elimination of syntax breakage |
| **Single Ease Question (SEQ)** | Post-task 7-point Likert scale (1 = Very Difficult, 7 = Very Easy) | $3.5 \pm 0.8$ | $\ge 6.0 \pm 0.6$ | Statistically significant ease |
| **System Usability Scale (SUS)** | Standardized 10-item post-study questionnaire | $\sim 65$ (Average) | $\ge 80.0$ (Grade A) | Superior usability rating |

---

## 4. Standardized Participant Task Script

Researchers should read the following standardized instructions to each participant:

### Task 1: Scaffolding Generation (2 minutes)
> *"Using the prompt input, generate a landing page for an AI-powered personal finance assistant called 'FinPulse'. It must include a Hero section, Features grid, and Call to Action."*

### Task 2: Targeted Component Customization (3 minutes)
> *"Select the Hero section. Use the property inspector to change the headline to 'Master Your Money with Autonomous AI', and modify the CTA button label to 'Start Free Trial'."*

### Task 3: Section Reordering & Layout Variation (2 minutes)
> *"Using the Layers panel, reorder the page so that the Features section appears above the Content section. Then, change the Hero layout to a split variant."*

### Task 4: AI Regeneration (2 minutes)
> *"Target the Call to Action block. Use the AI Assistant to regenerate the copy for high-conversion marketing."*

### Task 5: Multi-Format Export (1 minute)
> *"Open the Export dialog. Verify and download the prototype as both a standalone HTML file and a React TypeScript component."*

---

## 5. Participant Data Collection Log (Blank Template)

Researchers must record participant performance using the table below:

```markdown
Participant ID: [P-01 to P-10]
Cohort: [Control / ProtoForge]
Date & Time: _______________

| Task # | Success (Y/N) | Completion Time (sec) | Error / Assistance Count | SEQ Score (1-7) | Researcher Notes |
| :---: | :---: | :---: | :---: | :---: | :--- |
| Task 1 | | | | | |
| Task 2 | | | | | |
| Task 3 | | | | | |
| Task 4 | | | | | |
| Task 5 | | | | | |
```

---

## 6. System Usability Scale (SUS) Scoring Guide

Upon task completion, administer the 10-item SUS questionnaire (1 = Strongly Disagree, 5 = Strongly Agree):
1. I think that I would like to use ProtoForge frequently.
2. I found ProtoForge unnecessarily complex.
3. I thought ProtoForge was easy to use.
4. I think that I would need the support of a technical person to be able to use ProtoForge.
5. I found the various functions in ProtoForge were well integrated.
6. I thought there was too much inconsistency in ProtoForge.
7. I would imagine that most people would learn to use ProtoForge very quickly.
8. I found ProtoForge very cumbersome to use.
9. I felt very confident using ProtoForge.
10. I needed to learn a lot of things before I could get going with ProtoForge.

### Calculation Formula:
$$\text{Score}_i = \begin{cases} R_i - 1 & \text{for odd items } (1, 3, 5, 7, 9) \\ 5 - R_i & \text{for even items } (2, 4, 6, 8, 10) \end{cases}$$
$$\text{SUS Total} = \left(\sum_{i=1}^{10} \text{Score}_i\right) \times 2.5$$
*SUS scores range from 0 to 100, where $\ge 68$ is above average and $\ge 80.3$ represents the top 10th percentile (Grade A).*

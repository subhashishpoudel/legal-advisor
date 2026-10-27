# Nepal Legal Adviser — Project Report

## File Structure

```
report/
├── main.tex                        ← Root document (compile this)
├── ref.bib                         ← BibTeX bibliography (natbib/unsrt)
├── appendix.tex                    ← Appendix A (tech stack, RLS, env vars)
├── chapters/
│   ├── introduction.tex            ← Chapter 1
│   ├── literature_review.tex       ← Chapter 2
│   ├── methodology.tex             ← Chapter 3
│   ├── experimental_setup.tex      ← Chapter 4
│   ├── system_design.tex           ← Chapter 5
│   ├── results_discussion.tex      ← Chapter 6
│   ├── conclusion.tex              ← Chapter 7
│   └── limitations_future.tex      ← Chapter 8
└── Images/                         ← Place all figures here
    ├── logo.jpg                    ← College/TU logo
    ├── arch.png                    ← Three-tier architecture diagram
    ├── rag.png                     ← RAG pipeline flowchart
    ├── auth-seq.png                ← Auth sequence diagram
    ├── er-diagram.png              ← ER diagram (7 tables)
    ├── system-overview.png         ← Component overview diagram
    ├── user-flow.png               ← User role screen flow
    ├── admin-flow.png              ← Admin role screen flow
    ├── screen-home.png             ← Home screen screenshot
    ├── screen-chat.png             ← Chat screen screenshot
    ├── screen-admin.png            ← Admin dashboard screenshot
    └── screen-lawyer.png           ← Lawyer dashboard screenshot
```

## How to Compile

```bash
cd Major_App/report
pdflatex main.tex
bibtex main
pdflatex main.tex
pdflatex main.tex      # third pass resolves all cross-references
```

Or with latexmk (recommended):

```bash
latexmk -pdf main.tex
```

## Cover Page Blanks to Fill

Open `main.tex` and replace all tokens that start with `[YOUR` or `[NAME`:

| Token | Example value |
|-------|--------------|
| `[YOUR COLLEGE NAME]` | National College of Engineering |
| `[YOUR COLLEGE LOCATION]` | Talchhikhel, Lalitpur |
| `[YOUR DEPARTMENT]` | Electronics \& Computer Engineering |
| `[YOUR DEGREE]` | Electronics \& Computer Engineering |
| `[NAME 1] ([ROLL NO 1])` | DILIP LAMICHHANE (NCE079BCT011) |
| `[NAME 2] ([ROLL NO 2])` | ... |
| `[NAME 3] ([ROLL NO 3])` | ... |
| `[NAME 4] ([ROLL NO 4])` | ... |
| `[Supervisor Name]` | Er. Yatru Harsha Hiski |
| `[Supervisor Title]` | Lecturer |
| `[External Examiner Name]` | Er. Anup KC |
| `[External Examiner Title]` | Senior Lecturer |
| `[External College]` | Kantipur Engineering College |
| `[MONTH], [YEAR]` | March, 2026 |

The same tokens appear in the Page of Approval, Copyright, and Acknowledgments chapters — replace them all consistently.

## Diagram Checklist

Each `\includegraphics` in the source expects a file in `report/Images/`.
Create these diagrams in draw.io, Lucidchart, or any tool and export as PNG:

| File | What to draw |
|------|-------------|
| `arch.png` | Three boxes: React Native Client ↔ OpenRouter API + Supabase |
| `rag.png` | Five-step flowchart: Intent → Embed → Retrieve → Prompt → Generate |
| `auth-seq.png` | Sequence: User → Clerk → JWT → App → Supabase RLS |
| `er-diagram.png` | ER diagram of the 7 Supabase tables |
| `system-overview.png` | Component diagram: screens, contexts, utils, Supabase |
| `user-flow.png` | Screen flow for regular user (Landing → Home → Chat → Save) |
| `admin-flow.png` | Screen flow for admin (Login → Admin Dashboard → Approve) |
| `screen-*.png` | Screenshots from the running app |

# Blockers and Limitations Log

This file records genuine technical, environmental, or external blockers along with their status and mitigations.

## Active Items

### BLK-01: Vercel CLI Not Installed Globally
- **Observed:** `which vercel` returned not found during Phase A inspection (`node` v26.13.1 and `npm` 11.20.0 are available).
- **Impact:** Direct `vercel` CLI deployment in Phase I will either use the Vercel dashboard via browser automation (if authenticated) or an explicit authorized `npx vercel` / user login step.
- **Status:** Open (will be addressed in Phase I after MVP and release checks pass).

### BLK-02: Original Proposal PDF Not Present in Projects Directory
- **Observed:** `WebTech Project Proposal.pdf` was not present in `/Users/alinawaz/Developer/Projects`.
- **Resolution:** User explicitly confirmed on 2026-12-07 to proceed using the attached master prompt (`Islamabad_Hospital_Explorer_Core_Prompt_GitHub_Vercel.md`), which incorporates the full academic proposal metadata and requirements.
- **Status:** Resolved.

## Resolved Items

*(Additional items will be logged here with exact commands, dates, and outcomes as work progresses.)*

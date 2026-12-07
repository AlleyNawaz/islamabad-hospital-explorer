# Blockers and Limitations Log

This file records genuine technical, environmental, or external blockers along with their status and mitigations.

## Active Items

None. All deployment, verification, and scope blockers identified during development have been resolved.

## Resolved Items

### BLK-01: Vercel CLI Not Installed Globally (Resolved via Authorized Vercel Dashboard Git Import)
- **Observed:** `which vercel` returned not found during Phase A inspection (`node` v26.13.1 and `npm` 11.20.0 were available).
- **Resolution:** Imported `AlleyNawaz/islamabad-hospital-explorer` into the user's authorized Vercel account (`ali-nawazs-projects`) via `https://vercel.com/new` with user 2FA verification. Fixed `.vercelignore` (commit `78209a2`) so `scripts/build-static.mjs` runs during Vercel's build phase while `outputDirectory: "dist"` excludes `scripts/` from published static files. Verified live deployment at `https://islamabad-hospital-explorer.vercel.app/` and confirmed automatic production redeployment on push to `main` (commit `281716a`).
- **Status:** Resolved (2026-12-07).

### BLK-02: Original Proposal PDF Not Present in Projects Directory
- **Observed:** `WebTech Project Proposal.pdf` was not present in `/Users/alinawaz/Developer/Projects`.
- **Resolution:** User explicitly confirmed on 2026-12-07 to proceed using the attached master prompt (`Islamabad_Hospital_Explorer_Core_Prompt_GitHub_Vercel.md`), which incorporates the full academic proposal metadata and requirements.
- **Status:** Resolved (2026-12-07).

### BLK-03: Overpass API Rate-Limiting / Gateway Timeouts During Phase C Acquisition
- **Observed:** Public Overpass mirrors returned HTTP 502/504 and non-JSON responses during initial hospital verification.
- **Resolution:** Switched cleanly to the OpenStreetMap Nominatim API (`search` + `lookup` with polite 1.1s request interval and identifying User-Agent) paired with official hospital website verification, yielding 23 verified ICT hospital campuses (`data/SOURCES.md`).
- **Status:** Resolved (2026-12-07).

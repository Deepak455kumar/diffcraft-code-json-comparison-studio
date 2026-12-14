# DiffCraft — GitHub & Vercel Deployment Guide (`DEPLOYMENT.md`)

DiffCraft is a 100% static browser application with zero server-side dependencies, environment variables, or external API keys.

---

## 1. GitHub Repository Readiness

- **Suggested Repository Name:** `diffcraft-code-json-comparison-studio`
- **Suggested Description:** *"A privacy-first code, text, and JSON comparison studio with side-by-side diffs, structural JSON analysis, and a modern responsive interface."*
- **Topics:** `diff-tool`, `json-diff`, `codemirror-6`, `react`, `vite`, `developer-tools`, `privacy-first`

### Pre-Commit Checklist

Before initializing Git and creating your first commit, confirm:

1. `.gitignore` excludes `node_modules/`, `dist/`, `coverage/`, `test-results/`, `playwright-report/`, `.env*`, and temporary `*.diff` / `*.patch` exports.
2. `docs/design-reference.png` is present if you wish to include the approved visual reference in `README.md`.
3. `npm test`, `npm run build`, and `npm run test:e2e` all pass locally.

### Manual Git Initialization (When Approved)

```bash
git init
git branch -M main
git add .
git status
git commit -m "feat: release DiffCraft v0.1.0 Code & JSON Comparison Studio"
```

---

## 2. Vercel Static Deployment

`vercel.json` is preconfigured for standard static Vite deployment with hardened security headers (`X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: no-referrer`, and `Permissions-Policy`).

### Vercel Project Settings

| Setting | Value |
| --- | --- |
| **Framework Preset** | `Vite` |
| **Root Directory** | `./` |
| **Install Command** | `npm ci` |
| **Build Command** | `npm run build` |
| **Output Directory** | `dist` |
| **Environment Variables** | *None required* |

### Post-Deployment Smoke Check

1. Open the deployed HTTPS URL and verify Light Mode renders the DiffCraft studio.
2. Toggle Dark Mode and refresh to confirm `localStorage` theme persistence.
3. Test `Text`, `Code`, and `JSON` modes, `Ignore Whitespace`, `Unified Diff`, and `Export Diff`.
4. Confirm in browser DevTools → **Network** tab that clicking **Compare** and **Export Diff** generates **zero** network requests.

# Shaikh Abdul Baset — Personal Platform & LifeOS Command Center

[![Next.js](https://img.shields.io/badge/Next.js-16%20App%20Router-000000?logo=nextdotjs&logoColor=white)](https://nextjs.org/)
[![React](https://img.shields.io/badge/React-19-149ECA?logo=react&logoColor=white)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind%20CSS-v4-06B6D4?logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)
[![Apps Script](https://img.shields.io/badge/Apps%20Script-v2.2.0-4285F4?logo=google&logoColor=white)](#system-architecture--tech-stack)
[![License](https://img.shields.io/badge/License-All%20Rights%20Reserved-B91C1C)](./LICENSE.md)

> **Executive Personal Platform, Multilingual Editorial Showcase, and Hardened Private Life & Business Operating System** engineered and owned by **Shaikh Abdul Baset**.

---

## 1. System Overview & Current Status

**Version:** `2.2.0` · **Status:** Production-Ready · **Architecture:** Serverless Full-Stack (Next.js on Vercel + Google Apps Script Bridge + Google Sheets & Google Drive)

This repository powers **two strictly isolated surfaces** inside a single Next.js App Router application, engineered with **zero hardcoded personal or dummy records**:

| Surface | Route | Visibility | Purpose |
| :--- | :--- | :--- | :--- |
| **Public Editorial & Venture Showcase** | `/` | Public (ISR cached, 60s + on-demand revalidation) | Personal brand identity, ventures/projects portfolio, professional & academic timeline, Markdown essays/articles, and contact links across **20 global languages** with automatic RTL support. |
| **Private LifeOS Command Center** | `/admin` | Unlisted & Search-Engine Blocked (`noindex, nofollow`) | End-to-end private operating system for dynamic life & business workspaces, daily discipline & habits, multi-currency finance & portfolio accounting, Google Drive media vault, public CMS, system diagnostics, and multi-layer step-up security. |

---

## 2. Current Feature Set

### Public Editorial & Venture Showcase (`/`)
- **20-Language Reader Interface**: Supports English (default), Bengali, Chinese, Hindi, Spanish, Arabic, French, Portuguese, Indonesian, Urdu, Russian, German, Japanese, Turkish, Persian, Malay, Pashto, Uzbek, Swahili, and Vietnamese — with automatic `dir="rtl"` switching for right-to-left scripts.
- **Dynamic Content Delivery**: Profile bio, active ventures/projects, work & education timeline, and full Markdown essays (rendered safely via `marked`) load live from Google Sheets through a server-side ISR cache with instant invalidation whenever edits are published in `/admin`.
- **Dual-Theme Typography**: Refined light and dark modes (`@custom-variant dark`) with automatic system-preference detection and zero-flicker hydration.
- **Strict Surface Isolation**: Zero administrative links, zero private endpoints, and zero credentials are ever exposed in public bundles.

### Dynamic Workspaces & Modular Schema Engine (`/admin`)
- **Zero-Default Clean Architecture**: Starts completely empty with no hardcoded domains—every life domain, business, or project space is created on demand.
- **Customizable Sidebar Section Groups**: Create, rename, reorder, and delete custom sidebar groups (`_Sidebar_Groups`) to organize any number of workspaces.
- **One-Click Cloud Provisioning**: Creating a workspace automatically generates a dedicated Google Sheet tab, registers its schema, and creates a synced subfolder inside `LifeOS_Master_Storage` in Google Drive.
- **Live Schema Field Builder**: Add, edit, rename (updating live Sheet column headers), reorder, or drop custom columns per workspace supporting `text`, `textarea`, `number`, `date`, `select`, `url`, and `currency` field types.
- **Full Workspace Lifecycle & Drive Sync**: Editing a workspace renames or relocates its Google Drive folder in place; workspaces can be soft-archived, restored from Settings, or permanently purged (removing Sheet tab + trashing Drive folder).

### Discipline, Habits, Routine & Goals Suite
- **Daily & Weekly Habit Tracker**: 7-day interactive completion matrix, domain linkage, and full create/edit/delete controls.
- **Time-Blocked Routine Planner**: Daily scheduling blocks with customizable priority levels (`discipline_priorities_json`), status tracking (`planned`, `in_progress`, `done`), and bulk status updates.
- **Reviews & Mood Journal**: Structured weekly and monthly reflections covering highlights, lessons, improvements, and mood scores.
- **Goals & Milestones**: Progress percentage tracking, target dates, milestone checklists, and search/domain/status filtering with multi-select bulk operations.

### Multi-Currency Finance & Portfolio Accounting
- **Multi-Currency Engine**: Base `BDT` ledger with configurable custom currencies and live exchange rates (`USD`, `EUR`, `SAR`, `GBP`, or any user-defined currency) synced across Overview KPIs and Finance reports.
- **Four-Pillar Accounting**:
  - **Accounts (`Finance_Accounts`)**: Bank, mobile banking, cash, business wallet, investment, or custom account types (protected by Step-Up verification).
  - **Ledger (`Finance_Ledger`)**: Income, expense, and inter-account transfers with dynamic category suggestions, receipt links, search, filters, and bulk delete.
  - **Monthly Budgets (`Finance_Budgets`)**: Category spending limits with real-time utilization tracking.
  - **Portfolio (`Finance_Portfolio`)**: Assets, liabilities, loans, and investments with principal, current valuation, return percentage, due dates, and bulk settlement.

### Google Drive Media Vault
- **Direct Cloud Upload**: Upload files (up to 7 MB via the Apps Script bridge with strict MIME-type filtering) directly into workspace-specific Google Drive folders.
- **Two-Way Drive Metadata Sync**: Rename files, reassign workspaces (moving the file across Drive folders), update tags, and toggle public/private Drive sharing links inline.
- **Bulk Management**: Filter by workspace, visibility, or search terms and perform single or multi-select Drive-trash deletions.

### Public Profile CMS & Social Drafts Hub
- **Live Public Website Control**: Manage headline, bio, social links, featured projects, career/education timeline, and Markdown writings directly from `/admin` with instant cache revalidation on `/`.
- **Social Content Pipeline**: Draft, edit, filter, and bulk-update posts for Facebook, Instagram, Threads, WhatsApp, YouTube, and LinkedIn (`idea`, `draft`, `ready`, `published`).

### Settings Command Center & Global Search (`Ctrl+K` / `Cmd+K`)
- **Global Command Search**: Press `Ctrl+K` / `Cmd+K` from anywhere in `/admin` to search across all workspaces, dynamic records, habits, schedules, reviews, goals, accounts, ledger entries, portfolio items, media files, writings, and social drafts.
- **6-Tab Settings Command Center**:
  1. **General & Layout**: Bilingual app title, default language, default display currency, configurable inactivity auto-logout timer (1–240 min), and drag-free ordering for Sidebar navigation & Overview sections.
  2. **Currencies & Taxonomies**: Manage multi-currency rates, finance categories, account types, and discipline priority labels dynamically.
  3. **Archived Workspaces**: Restore soft-archived spaces or execute step-up-verified permanent deletion.
  4. **Drive & Sheet Sync Diagnostics**: Audit `LifeOS_Master_Storage` folders and Spreadsheet tabs to detect name mismatches, orphaned folders, or extra tabs—and sync or trash them in one step.
  5. **Security, 6-Digit PIN & Audit Log**: Configure/rotate/remove the 6-digit Security PIN, manage 5-minute elevation lock, trigger the global Session Kill-Switch, and search/filter the live `_Security_Audit_Log`.
  6. **Backup & Export**: Step-up-authorized full database JSON snapshot export and per-module or per-workspace CSV exports.
- **On-Demand Setup Guide**: The `Code.gs` deployment helper stays tucked inside a clean modal button in Settings once connected (and displays automatically only during initial unconfigured setup).

---

## 3. System Architecture & Tech Stack

### High-Level Architecture

```text
┌────────────────────────────────────────────────────────────────────────────┐
│                           Client Browser (UI)                              │
│  ┌──────────────────────────────────┐  ┌─────────────────────────────────┐ │
│  │ Public Editorial & Portfolio (/) │  │ Private Command Center (/admin) │ │
│  │ • 20 Languages + Auto RTL        │  │ • Bilingual (BN / EN) + Theme   │ │
│  │ • ISR Cached (60s revalidate)    │  │ • Dynamic Workspaces & Schemas  │ │
│  │ • Zero Admin Links / Secrets     │  │ • Discipline, Finance, Media    │ │
│  │ • Markdown Reader (marked)       │  │ • Settings, Audit Log, Search   │ │
│  └────────────────┬─────────────────┘  └────────────────┬────────────────┘ │
└───────────────────┼─────────────────────────────────────┼──────────────────┘
                    │ HTTPS                               │ HTTPS + Bearer
                    ▼                                     │ + X-StepUp-Token
┌─────────────────────────────────────────────────────────┴──────────────────┐
│                 Next.js 16 App Router Server (Vercel)                      │
│  • Server-Rendered Public Showcase + On-Demand Cache Revalidation          │
│  • Security Engine: Timing-Safe Password, Salted Scrypt 6-Digit PIN,       │
│    HMAC Session Tokens, 5-Min Step-Up Gate, 5-Attempt/15-Min IP Lockout    │
│  • Authenticated GAS Proxy (/api/gas) injecting server-only secrets        │
│  • Crawler Isolation (robots.ts + X-Robots-Tag: noindex, nofollow)         │
└─────────────────────────────────────┬──────────────────────────────────────┘
                                      │ Server-to-Server POST + Shared Secret
                                      ▼
┌────────────────────────────────────────────────────────────────────────────┐
│           Google Apps Script Web App Bridge (Code.gs v2.2.0)               │
│  • Idempotent setupSystem() Provisioning (20 Core Tabs, Zero Dummy Data)   │
│  • Dynamic Workspace Lifecycle (Auto Sheet Tab + Drive Folder Sync/Purge)  │
│  • Storage Audit, Orphan Cleanup & Immutable _Security_Audit_Log           │
└──────────────────┬──────────────────────────────────────┬──────────────────┘
                   ▼                                      ▼
    ┌──────────────────────────────┐       ┌──────────────────────────────┐
    │      Google Sheets DB        │       │    Google Drive Storage      │
    │ • _System_Config & Audit Log │       │ • LifeOS_Master_Storage/     │
    │ • _Sidebar_Groups & Schemas  │       │   ├─ Life_Domains/           │
    │ • Discipline & Finance Tabs  │       │   ├─ Businesses_Projects/    │
    │ • Public Showcase & Media    │       │   └─ General_Uploads/        │
    │ • Dynamic Workspace Tabs     │       │                              │
    └──────────────────────────────┘       └──────────────────────────────┘
```

### Technology Stack

| Layer | Technology |
| :--- | :--- |
| **Frontend & Routing** | Next.js `16.5` (App Router), React `19`, TypeScript |
| **Styling & Typography** | Tailwind CSS `v4` (`@tailwindcss/typography`, Plus Jakarta Sans, Hind Siliguri, JetBrains Mono) |
| **Icons & Markdown** | `lucide-react`, `marked` |
| **Backend & Auth Proxy** | Next.js Route Handlers (`node:crypto` HMAC-SHA256 & `scrypt`) |
| **Database & File Bridge** | Google Apps Script (`apps-script/Code.gs` `v2.2.0`) |
| **Primary Data Store** | Google Sheets (20 structured system tabs + unlimited dynamic workspace tabs) |
| **Object / File Storage** | Google Drive (`LifeOS_Master_Storage` hierarchical folder engine) |
| **Hosting & CI/CD** | GitHub + Vercel |

### Server API Endpoints

| Endpoint | Auth Requirement | Purpose |
| :--- | :--- | :--- |
| `GET /api/public` | Public (cached) | Serves sanitized public profile, projects, experience, and published writings. |
| `GET /api/health` | Public | Lightweight runtime health check. |
| `GET /api/auth/status` | Optional Bearer | Returns authentication state, PIN status, and environment readiness (never exposes secrets). |
| `POST /api/auth/login` | Public (IP rate-limited) | Verifies `ADMIN_PASSWORD`, enforces 5-attempt/15-min lockout, issues 12h HMAC session token. |
| `POST /api/auth/step-up` | Bearer Session | Re-verifies `ADMIN_PASSWORD` + optional 6-digit PIN; issues 5-minute `X-StepUp-Token`. |
| `POST /api/auth/security` | Bearer / Step-Up | Manages 6-digit PIN (`setPin`/`removePin`), Session Kill-Switch (`revokeAllSessions`), and audited data exports (`authorizeExport`). |
| `POST /api/gas` | Bearer (+ Step-Up on critical actions) | Authenticated proxy forwarding allowlisted actions to Google Apps Script with server-side secret injection and cache revalidation. |
| `GET /api/setup/apps-script` | Bearer Session | Returns the generic `apps-script/Code.gs` template for the in-app Setup Guide modal. |

### Repository Structure

```text
.
├── apps-script/
│   └── Code.gs                     # Generic, idempotent Google Apps Script v2.2.0 backend bridge
├── src/
│   ├── app/
│   │   ├── page.tsx                # Public Editorial & Venture Showcase (ISR cached)
│   │   ├── layout.tsx              # Root layout, fonts, theme initializer, SEO metadata
│   │   ├── robots.ts               # Search engine rules disallowing /admin and /api
│   │   ├── admin/page.tsx          # Unlisted Private Command Center entry (noindex, nofollow)
│   │   └── api/
│   │       ├── auth/               # login, status, step-up, and security control routes
│   │       ├── gas/                # Authenticated & step-up-gated Apps Script proxy
│   │       ├── public/             # Sanitized public showcase API
│   │       ├── setup/apps-script/  # Authenticated Code.gs template loader
│   │       └── health/             # Health check endpoint
│   ├── components/                 # Modular views (Overview, Discipline, Finance, Media,
│   │                               # Public/Social Hub, Dynamic Domain, Settings, Step-Up,
│   │                               # Global Search, AuthGate, Modals, PublicShowcase)
│   ├── i18n/                       # 20-language public dictionary & BN/EN admin translations
│   ├── lib/
│   │   ├── server/                 # Server-only HMAC/scrypt auth engine & GAS HTTP client
│   │   ├── api.ts                  # Client memory-only token & API transport layer
│   │   ├── systemConfig.ts         # Dynamic multi-currency, taxonomy & layout parsers
│   │   └── workspaceIcons.tsx      # Dynamic workspace icon registry
│   └── types/lifeos.ts             # Shared TypeScript interfaces for all entities
├── .env.example                    # Safe placeholder template for required env vars
├── next.config.ts                  # Security headers & noindex enforcement
├── vercel.json                     # Vercel Next.js build configuration
├── LICENSE.md                      # Strict Proprietary License (All Rights Reserved)
└── README.md                       # Project documentation
```

---

## 4. Security & Privacy Protocol

Because this repository is publicly pinned on GitHub as an architectural portfolio piece, privacy and defense-in-depth are enforced at every boundary:

| Security Control | Implementation Details |
| :--- | :--- |
| **Zero Secrets in Repository** | No passwords, tokens, Spreadsheet IDs, Drive Folder IDs, or personal records exist in git. `apps-script/Code.gs` is a 100% generic template that dynamically binds to the owner's spreadsheet and stores its shared secret inside Apps Script `PropertiesService`. |
| **Server-Only Credential Boundary** | `APPS_SCRIPT_URL`, `APPS_SCRIPT_SECRET`, `ADMIN_PASSWORD`, and `SESSION_SECRET` are read strictly inside Next.js server routes and are never bundled into client JavaScript. |
| **Crawler & Cache Isolation** | `robots.ts` blocks `/admin` and `/api`; `next.config.ts` injects `X-Robots-Tag: noindex, nofollow, noarchive` and `Cache-Control: no-store` on `/admin` and `/api`, alongside `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, and `poweredByHeader: false`. |
| **Memory-Only Sessions & Auto-Lock** | Signed HMAC-SHA256 Bearer tokens live exclusively in browser memory (never in `localStorage` or `sessionStorage`), expire automatically, and lock immediately on inactivity (configurable 1–240 minutes, default 15 min) or via the header Lock button. |
| **Brute-Force Rate Limiting** | Both `/api/auth/login` and `/api/auth/step-up` enforce strict per-IP tracking: **5 consecutive failures trigger an automatic 15-minute lockout** (`HTTP 429` with `Retry-After`). |
| **Multi-Layer Step-Up Authorization** | High-impact mutations—permanent workspace deletion, bulk row/media deletes, orphan Drive folder cleanup, system config & currency updates, public profile changes, financial account edits/deletes, schema changes, and full data exports—are **enforced server-side** via a 5-minute `X-StepUp-Token` requiring `ADMIN_PASSWORD` + optional **salted `scrypt` 6-digit Security PIN** + exact **Type-to-Confirm** phrases (`DELETE`, `REVOKE`, or workspace name). The PIN hash is stripped from all client bootstrap payloads. |
| **Session Epoch Kill-Switch** | Clicking **Revoke All Active Sessions** increments the server-backed `session_epoch` stored in `_System_Config`, instantaneously invalidating all active sessions and step-up tokens across every device. |
| **Immutable Security Audit Log** | Every successful login, failed password attempt, IP lockout, PIN modification, export authorization, session revocation, and critical mutation is recorded chronologically in the `_Security_Audit_Log` Google Sheet tab and viewable inside Settings. |

---

## 5. Fresh Setup & Deployment Guide

> **Note:** The instructions below are documented for the repository owner (**Shaikh Abdul Baset**) to provision or redeploy the system cleanly on a fresh Google account and Vercel project. Third parties are not licensed to deploy or reuse this software (see [Copyright & License](#6-copyright--proprietary-license)).

### Step 1: Provision Google Sheets & Apps Script (`v2.2.0`)
1. Create a new blank **Google Spreadsheet** in your Google Account.
2. Navigate to **Extensions → Apps Script**.
3. Replace the default editor code with the full contents of [`apps-script/Code.gs`](./apps-script/Code.gs) and save.
4. Select `setupSystem` in the toolbar function dropdown and click **Run**.
5. Approve the requested Google Sheets and Google Drive permissions.
   - `setupSystem()` is **idempotent**: it creates all 20 core tabs (with zero dummy rows), initializes `LifeOS_Master_Storage` in Google Drive, and auto-generates a cryptographically strong `APPS_SCRIPT_SECRET` inside **Project Settings → Script Properties**.
6. Open the **Execution Log** (or **Project Settings → Script Properties**) and copy the generated `APPS_SCRIPT_SECRET` value.
7. Click **Deploy → New deployment → Web app**:
   - **Execute as:** `Me`
   - **Who has access:** `Anyone`
8. Copy the resulting Web App URL (`https://script.google.com/macros/s/YOUR_DEPLOYMENT_ID/exec`).

> **Upgrading an existing deployment:** Paste the latest `Code.gs`, run `setupSystem()` once to safely migrate any new tabs/columns without touching existing data, then go to **Deploy → Manage deployments → Edit → New version → Deploy**.

### Step 2: Configure Server Environment Variables
For local development, copy `.env.example` to `.env.local`. For production, add the following variables in **Vercel → Project Settings → Environment Variables**:

```bash
# Google Apps Script Web App Deployment URL
APPS_SCRIPT_URL=https://script.google.com/macros/s/YOUR_DEPLOYMENT_ID/exec

# Shared secret matching APPS_SCRIPT_SECRET in Apps Script Project Properties
APPS_SCRIPT_SECRET=your_generated_shared_secret_token

# Strong administrator password required to unlock /admin and step-up verification
ADMIN_PASSWORD=your_strong_admin_password

# Optional 32-byte hex HMAC signing key for session & step-up tokens
SESSION_SECRET=optional_64_char_hex_signing_key
```

### Step 3: Local Development & Production Deployment

```bash
# Install dependencies
npm install

# Run local development server (http://localhost:3000)
npm run dev

# Type-check codebase
npm run lint

# Build production bundle
npm run build
```

For Vercel deployment, connect this repository to Vercel (configured via `vercel.json`), set the environment variables from Step 2, and trigger a production deployment.

### Step 4: Post-Deployment Security Hardening
1. Open `/admin` and sign in using your `ADMIN_PASSWORD`.
2. Navigate to **Settings → Security & Audit Log** and configure your **6-Digit Security PIN**.
3. In **Settings → General & Layout**, configure your preferred inactivity auto-logout duration, default currency, and navigation order.
4. Use **Settings → Drive & Sheet Sync** periodically to verify Drive folder and Spreadsheet tab alignment.

---

## 6. Copyright & Proprietary License

**Copyright © 2026 Shaikh Abdul Baset. All Rights Reserved.**

This repository and all associated source code, architecture, backend scripts, UI designs, and documentation are **strictly proprietary**. **No license or permission of any kind is granted** to copy, clone for reuse, modify, distribute, host, deploy, sublicense, or use any part of this project for personal, educational, commercial, or AI-training purposes without prior explicit written authorization from **Shaikh Abdul Baset**.

Public visibility on GitHub is provided strictly for viewing and portfolio evaluation under GitHub's Terms of Service. See [`LICENSE.md`](./LICENSE.md) for the complete legal notice.

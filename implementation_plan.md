# Technical Implementation Plan: QuerySure × Paytm B2B Insurance & WhatsApp Service Agent

## Core Hackathon Thesis
Paytm Insurance Broking is primarily B2C today. This build opens **Paytm's B2B POSP channel** alongside **B2C policy servicing** (replacing email-based endorsements and call-center claims with instant WhatsApp workflows) on a **single WhatsApp Business number**, backed by:
- **FastAPI Backend (`backend/`)**: WhatsApp Cloud API webhook, master `reset` command, `B2B | B2C` flow router, Gemini `gemini-3.5-flash-lite` conversational/KYC extraction, `policy_ai_engine.py` PDF ingestion, Cloudflare R2 storage, and MongoDB (`paytm` database).
- **Next.js App Router Frontend (`frontend/`)**: Paytm B2B Ops & Finance Dashboard styled with the **QuerySure brand theme & UI blocks** from `/home/rehaan/Desktop/projects/QuerySure-Website` (`--color-ink: #0f0b1e`, `--color-brand: #6b21ff`, `--color-paper: #f4f3f7`, Inter + Geist Mono, Tailwind v4 + shadcn/ui + Lucide icons).

---

## 1. Backend Architecture (`backend/`)

### 1.1 Environment & Services (`backend/.env` + `backend/app/config.py`)
- **WhatsApp Cloud API**: `WHATSAPP_SYSTEM_USER_ACCESS_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID`, `WHATSAPP_BUSINESS_ACCOUNT_ID`, `WHATSAPP_VERIFY_TOKEN` (from root `.env`).
- **MongoDB (`mongodb://localhost:27017`, db: `paytm`)**:
  - `policies` (already seeded with 5 active Motor/Health records for `ClientMobile: "8118895059"`).
  - `posps` (New POSP applicants + Approved/Old POSPs with `posp_id`, `posp_code`, `mobile`, `name`, `email`, `kyc_docs`, `training_status`, `status`).
  - `wa_sessions` (per-phone conversation state machine, selected flow `B2B | B2C`, collected slots).
  - `endorsements` (B2C endorsement requests + generated insurer format + status).
  - `claims` (B2C claim intakes + `location` lat/lng + nearest garages + Google Maps links + status).
- **Cloudflare R2 (`querysure` bucket)**: Upload all inbound WhatsApp media (policy PDFs, Aadhaar, PAN, cancelled cheque, endorsement proofs, claim docs) and serve via `R2_PUBLIC_PROXY_URL` (`https://vault.querysure.com/...`).
- **AI & Ingestion**:
  - **Gemini (`gemini-3.5-flash-lite`)** via `google-genai` for natural-language intent detection, KYC document extraction (Aadhaar, PAN, cancelled cheque), and endorsement/claim slot extraction.
  - **QuerySure Policy AI Engine** (`/home/rehaan/Desktop/projects/QuerySure-Platform/app/backend/cloud_services/policy_ai_engine.py`, `extract_all_details_from_policy`) for Old POSP policy PDF ingestion into the exact `paytm.policies` schema (including `DynamicFields`, `PremiumDetails`, `payin`, `payout`, `savings`, `incentive`, `DocumentURLs`).

### 1.2 FastAPI Routes (`backend/app/main.py`)
- `GET /webhook/whatsapp` & `POST /webhook/whatsapp`: Meta webhook verification + inbound text/interactive/location/document/image handler.
- `GET /api/policies`: List POSP-ingested and customer policies from `paytm.policies` (with `POSPId`, `POSPCode`, `PremiumDetails`, `payin`, `payout`, `savings`, `incentive` for the Finance & Commissioning UI).
- `GET /api/posps` & `POST /api/posps/{id}/approve`: List New/Old POSPs, inspect KYC R2 links, update training/exam status, and approve/issue `posp_code` (triggers WhatsApp notification).
- `GET /api/endorsements` & `PATCH /api/endorsements/{id}`: List B2C endorsement requests, view generated insurer format, update status (triggers WhatsApp notification).
- `GET /api/claims` & `PATCH /api/claims/{id}`: List B2C claim intakes, view incident location, nearest garages, and update status (triggers WhatsApp notification).
- `POST /api/simulate/whatsapp`: Local simulation endpoint so every WhatsApp flow (including `reset`, `B2B | B2C` dropdowns, native location share, and PDF upload) can be tested end-to-end.

### 1.3 WhatsApp Workflows (`backend/app/workflows/`)
1. **Master Reset & Flow Selector (`router.py`)**:
   - **`reset` command**: Any message equal to `reset` (case-insensitive) wipes `wa_sessions` for that mobile number and immediately sends Step 1.
   - **Step 1 (`B2B | B2C` Selector)**: *"Hey! Which flow are you looking for?"* with interactive **B2B** and **B2C** options.
2. **B2C — Claims Workflow (`b2c_claims.py` — documented in `claims.md`)**:
   - Lookup active policies in `paytm.policies` by sender mobile number -> *"You have X policies active with Paytm. Which policy to initiate claim for?"*
   - Ask *"Where did the damage happen?"* with native WhatsApp **Send Location** button (`location_request_message`).
   - On receiving `latitude`/`longitude` -> compute nearest cashless garages -> reply with garage list + **Google Maps links** + automated *"Your claim has been initiated"* confirmation (`CLM-2026-XXXX`).
3. **B2C — Endorsements Workflow (`b2c_endorsements.py`)**:
   - Replaces Paytm's email-based endorsement flow directly on WhatsApp.
   - Lookup active policies by mobile -> choose policy -> select endorsement type (*Nominee Change*, *Address Update*, *Contact/Vehicle Correction*) -> collect new value + supporting proof (uploaded to R2) -> generate insurer format -> save to `paytm.endorsements` -> reply with Endorsement Ref ID.
4. **B2B — New POSP Onboarding (`posp_onboarding.py`)**:
   - Collect: **Name**, **Mobile** (pre-filled from WhatsApp), **Email**, **Aadhaar** (image/PDF -> R2 + Gemini verify), **PAN** (image/PDF -> R2 + Gemini verify), **Cancelled Cheque** (image/PDF -> R2 + Gemini bank/IFSC verify).
   - Confirm 18+ / 10th pass / single-intermediary declaration.
   - Save to `paytm.posps` (`status: "kyc_submitted"`), show IRDAI 15-hour training & exam step, notify when Ops approves in the Next.js UI.
5. **B2B — Old POSP Policy Ingestion (`posp_policy_ingestion.py`)**:
   - Recognize Old POSP by mobile number -> greet with `POSPCode`.
   - POSP sends policy PDF on WhatsApp -> download media -> upload to Cloudflare R2 -> run `policy_ai_engine.extract_all_details_from_policy(...)` -> map into `paytm.policies` schema tagged with `POSPId`, `POSPCode`, `POSPName`, `POSPPhone`, `DocumentURLs`, and `payin`/`payout`/`savings` commission structure.
   - Reply on WhatsApp with extracted summary for 1-tap *Confirm Booking* -> immediately appears in the **Next.js Paytm Finance & Commissioning Dashboard**.

---

## 2. Frontend Architecture (`frontend/` — Next.js App Router)

### 2.1 Theme & UI Blocks (from `/home/rehaan/Desktop/projects/QuerySure-Website`)
- Copy QuerySure's Tailwind v4 `@theme inline` tokens from `QuerySure-Website/app/globals.css`:
  - `--color-ink: #0f0b1e`, `--color-ink-2: #1b1531`, `--color-brand: #6b21ff`, `--color-brand-600: #5a12ea`, `--color-paper: #f4f3f7`, `--color-line: #e4e2ea`, `--color-ok: #16a34a`, `Inter` + `Geist Mono`.
- Reuse QuerySure's clean card, badge, navbar/sidebar, and data-table aesthetic (`LogoMark`, crisp hairline borders, purple accent pills, status badges).

### 2.2 Pages & Views (`frontend/app/`)
- **`/` — Paytm B2B Ops & Finance Overview**: KPI cards (Total POSP Policies Booked, Gross Premium, Net Commission / Payin–Payout, Active/Pending POSPs, Open B2C Endorsements & Claims) + live activity feed.
- **`/policies` — POSP Policy Ingestion & Commissioning Ledger**: Table of `paytm.policies` showing POSP attribution (`POSPCode`, `POSPName`), Insurer, Policy No, LOB (`Motor` / `Health`), Net/GST/Gross Premium, `payin`/`payout`/`savings`, and R2 PDF viewer link.
- **`/posp` — POSP Onboarding & Network**: Queue of New POSP applicants with R2 previews for Aadhaar, PAN, Cancelled Cheque, Gemini KYC validation status, 15h training status, and **Approve & Issue POSP Code** action (sends WhatsApp confirmation).
- **`/service` — B2C Endorsements & Claims Desk**: Review customer endorsement & claim requests (e.g., from `8118895059`), inspect nearest-garage/location data and generated insurer formats, and update status (pushes WhatsApp status update).
- **`/simulator` — WhatsApp Workflow Tester**: Interactive split-screen WhatsApp chat simulator wired to `/api/simulate/whatsapp` supporting `reset`, `B2B | B2C`, location sharing, and PDF upload.

---

## 3. Execution Order
1. Scaffold `backend/` (FastAPI, MongoDB `paytm` client, R2 uploader, Gemini 3.5 Flash Lite client, `policy_ai_engine.py` bridge, WhatsApp Cloud API client + all workflows + `/api/simulate/whatsapp`).
2. Scaffold `frontend/` (Next.js 16 + Tailwind v4 + QuerySure theme tokens + `/`, `/policies`, `/posp`, `/service`, `/simulator`).
3. Verify end-to-end: test `reset`, B2C Claims (with location -> nearest garages -> Google Maps link), B2C Endorsement on `8118895059`, New POSP onboarding, and Old POSP PDF ingestion -> verify records in `paytm` MongoDB and Next.js UI.

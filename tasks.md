# QuerySure × Paytm Insurance Broking — WhatsApp Workflows Tasks

> **Configured Decisions:**
> - **Stack:** Next.js (App Router, TypeScript) frontend + FastAPI (Python) backend (`backend/` and `frontend/`)
> - **Database:** MongoDB (`paytm` db — `paytm.policies` seeded with 5 records for `ClientMobile: 8118895059`)
> - **Storage:** Cloudflare R2 (`querysure` bucket)
> - **AI / Ingestion:** Gemini (`gemini-3.5-flash-lite`) + QuerySure `policy_ai_engine.py` (`/home/rehaan/Desktop/projects/QuerySure-Platform/app/backend/cloud_services/policy_ai_engine.py`)
> - **WhatsApp Credentials:** Already configured in `.env` (`WHATSAPP_SYSTEM_USER_ACCESS_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID`, `WHATSAPP_BUSINESS_ACCOUNT_ID`, `WHATSAPP_VERIFY_TOKEN`)
> - **Scope Note:** Quote flows are handled separately; this build focuses on **Paytm's B2B POSP journey** (New POSP onboarding + Old POSP policy ingestion/commissioning UI) and **B2C service workflows** (Endorsements & Claims).

## 1. Foundation, Webhook & DPDP Compliance
- [ ] **1.1 Project & Dependencies Setup**: Initialize project structure, environment config loader (`.env`), and WhatsApp Cloud API client.
- [ ] **1.2 Webhook Ingress & Media Pipeline**: Implement `GET` webhook verification (`WHATSAPP_VERIFY_TOKEN`), `POST` inbound message receiver, and media download/upload helpers (PDFs, images).
- [ ] **1.3 Conversation State & Session Store**: Persist per-user session state, active workflow step, collected slots, and reset/navigation commands (`menu`, `cancel`, `help`).
- [ ] **1.4 DPDP Consent Gate**: First-touch consent prompt before collecting PII/KYC/policy documents, storing timestamped consent and purpose in India-hosted storage.

## 2. Identity & Role Router (Single Number, Two Directions)
- [ ] **2.1 Mobile Number Lookup**: Normalize `wa_id` (`+91...`) and resolve role against Existing POSP registry, Customer Policy store, and In-progress POSP Prospects.
- [ ] **2.2 Role-Based Greeting & Menu**:
  - Existing POSP → Greet with `posp_id` + B2B menu (Book Policy, Quote, Status/Doc).
  - Verified Customer → Greet + B2C menu (File Claim, Endorsement, Quote, Status/Doc).
  - New/Unknown User → Quote, Link Policy, or Become a POSP Partner.
- [ ] **2.3 Intent & Interactive Message Router**: Support both natural-language intent detection and WhatsApp interactive buttons/lists.

## 3. AI Document Extraction & Partner Insurer Formats
- [ ] **3.1 Policy & KYC PDF/Image Extractor**: Extract policy fields (insurer, policy no, line, insured, dates, IDV/SI, premium, vehicle/member details) and KYC docs (PAN, Aadhaar, 10th marksheet, bank proof) with validation and page-cited answers.
- [ ] **3.2 Confidence & Clarification Loop**: Prompt user on WhatsApp to re-upload/clarify low-confidence or missing fields before ops escalation.
- [ ] **3.3 Partner Insurer Formatters (1–2 Pilot Insurers)**: Map extracted + user-confirmed data into insurer-specific claim intimation and endorsement formats.

## 4. B2C Workflows (Health, Two-Wheeler, Private Car)
- [ ] **4.1 Claim Intake & Status**:
  - Verify customer by registered mobile number & match policy.
  - Collect line-specific evidence (motor: incident details, damage photos, RC, DL; health: hospital, admission date, bills/discharge docs).
  - Present extracted summary for 1-tap confirmation, generate insurer intimation, log in Claims Tracker, and send status updates.
- [ ] **4.2 Endorsement Requests**:
  - Classify request (nominee change, address update, contact/vehicle correction).
  - Collect new details + supporting proof, validate, generate insurer endorsement format, log in Endorsements Tracker, and send status updates.
- [ ] **4.3 Motor Quote Flow (2W & 4W)**:
  - Accept vehicle registration number → fetch vehicle details from public source → confirm NCB/expiry → return live premiums from public sources.
- [ ] **4.4 Health Quote Flow (New for Pilot)**:
  - Collect city/pincode, members & ages, sum insured, PED flag → fetch live premiums from public sources across pilot insurers → return comparison card.
- [ ] **4.5 Swappable Quote Adapter**: Abstract public-source quote fetchers behind a provider interface ready for Paytm's insurer-panel APIs.

## 5. B2B Workflows (POSP Pipeline)
- [ ] **5.1 Prospective POSP Onboarding**:
  - Eligibility & single-intermediary check (18+ years, ≥10th pass, not registered with another insurer/intermediary).
  - Guided KYC collection (PAN, Aadhaar, photo, 10th marksheet, bank proof) with AI validation.
  - Hand-off for PIBPL approval, 15-hour IRDAI training tracking, exam coordination, and `posp_id` activation.
- [ ] **5.2 Existing POSP Policy Booking**:
  - Recognize POSP by mobile number and greet with `posp_id`.
  - Accept uploaded policy PDF → AI extract & validate → 1-tap confirm → book record under `posp_id` (with reconciliation/commission tracking hooks).
- [ ] **5.3 POSP Self-Serve Flows**: Allow recognized POSPs to run quotes, fetch policy documents, and check claim/endorsement/booking status on WhatsApp.

## 6. Next.js Paytm B2B Ops & Finance UI (`frontend/`)
- [ ] **6.1 POSP Policy Ingestion & Commissioning View**: Display policies uploaded by Old POSPs via WhatsApp (`paytm.policies` with `POSPId`, `POSPCode`, `payin`, `payout`, `savings`, `incentive`, `DocumentURLs`) for finance/commission tracking.
- [ ] **6.2 POSP Onboarding Queue**: View New POSP applicants (name, mobile, email, Aadhaar, PAN, cancelled cheque in R2), KYC validation status, 15-hour training/exam status, and 1-click `posp_id` approval.
- [ ] **6.3 Claims & Endorsements Tracker**: View B2C claim & endorsement requests submitted via WhatsApp, generated partner insurer formats, and push status updates back to WhatsApp.

## 7. Pilot Telemetry & Verification (45-Day Pilot)
- [ ] **7.1 Pilot Metrics Instrumentation**: Track no-manual-retype completion rate (target 95%, kill line <50%), median time to claim registered, live quote response rate, POSP onboarding completion, and POSP booking accuracy.
- [ ] **7.2 Automated & Sandbox Testing**: Webhook simulation tests for all journeys + dry-run with pilot insurer formats and sandbox policy records.

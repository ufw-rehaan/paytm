# Paytm Insurance App — UI & Design System (`style.md`)

## 1. Brand & Color Tokens
Inspired by the **Paytm Consumer App** (clean, high-trust fintech aesthetic with deep navy authority and bright cyan action highlights):

| Token | Hex | Usage |
| :--- | :--- | :--- |
| `--paytm-navy` | `#002E6E` | Primary headers, active tab text, primary headings, hero card accents |
| `--paytm-navy-dark` | `#001F4D` | Deep contrast surfaces, hover states on dark buttons |
| `--paytm-cyan` | `#00BAF2` | Primary CTAs, active pills, icon highlights, focus rings |
| `--paytm-cyan-hover` | `#00A3D6` | Hover state for primary cyan buttons |
| `--paytm-ice` | `#EBF8FE` | Soft tint for selected cards, info banners, icon badges |
| `--paytm-bg` | `#F4F7FB` | App canvas background (Paytm light cool-grey) |
| `--paytm-surface` | `#FFFFFF` | Elevated cards, policy tiles, modals |
| `--paytm-border` | `#E2EAF2` | Subtle hairline borders (`1px solid`) |
| `--paytm-ink` | `#0F172A` | Body copy & primary values |
| `--paytm-muted` | `#64748B` | Secondary labels, policy subtitles |
| `--paytm-success` | `#16A34A` | Active policy badges, claim initiated confirmations |
| `--paytm-warning` | `#D97706` | Pending TPA / Ops review badges |

---

## 2. Typography & Spacing
- **Font Family:** `Inter` (clean sans-serif for headings and UI) + `Geist Mono` (for policy numbers, vehicle plates like `DL10CA4821`, and Claim Refs like `CLM-20261219-XXXXX`).
- **Border Radius:**
  - App Cards & Containers: `16px` (`rounded-2xl`)
  - Action Tiles & Policy Rows: `12px` (`rounded-xl`)
  - Pills, Badges & Primary Buttons: `9999px` (`rounded-full`) or `12px`
- **Elevation:** Soft fintech shadows (`0 2px 10px rgba(0, 46, 110, 0.05)`) rather than heavy drop shadows.

---

## 3. Paytm App Layout Patterns
1. **Top Paytm App Bar:**
   - Sticky white header with `Paytm` (Navy) + `Insurance` (Cyan) wordmark, subtle hairline bottom border, mobile/session badge (`8118895059`), and a **Reset Flow** pill.
2. **Home Screen Quick-Action Grid (B2B | B2C):**
   - Hero banner in Paytm Navy-to-Cyan gradient (`#002E6E` → `#0082C8`) welcoming the user + Language selector pill.
   - Two prominent Paytm-style cards:
     - **B2C — Customer Service** (*Claims* & *Endorsements*)
     - **B2B — POSP Partner** (*New POSP Onboarding* & *Old POSP Policy Upload*)
3. **Step-by-Step Claims Screens:**
   - **Step 1 (Policy Lookup):** Mobile number bar + *"You have X active policies with Paytm"* list with Motor (`DL10...` + make/model) and Health cards.
   - **Step 2 (Health Member / Incident Location):** Member selector (Father / Mother / Son for Health) + Location picker (city presets or GPS coordinates).
   - **Step 3 (Nearest Cashless Garages / Hospitals):** Distance-sorted cards with **Open in Google Maps** buttons.
   - **Step 4 (Claim Initiated + Policy Copy):** Success banner (*"Paytm has your back!"* / *"TPA Executive call"*), Claim Ref, and 1-click **View / Download Policy PDF** card.

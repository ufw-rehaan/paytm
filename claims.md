# B2C Claims Workflow — WhatsApp Service Agent

## Global Entry & Reset Controls

1. **Master Reset (`reset`)**
   - Sending `reset` (case-insensitive) at **any** point in any conversation immediately clears the user's `wa_sessions` state in MongoDB (`paytm.wa_sessions`) and restarts from Step 1 so the full demo can be replayed cleanly.
2. **Step 1 — Flow Selector (`B2B | B2C`)**
   - On first message (or after `reset`), the bot sends an interactive WhatsApp message:
     > *"Hey! Which flow are you looking for?"*
     - **B2B** *(POSP Onboarding & Policy Booking)*
     - **B2C** *(Claims & Endorsements)*

---

## B2C Claims Flow (Step-by-Step)

1. **B2C Sub-Menu (`Claims | Endorsements`)**
   - When the user selects **B2C**, the bot presents:
     - **Claims** *(Initiate a claim & find nearest cashless garages)*
     - **Endorsements** *(Update nominee, address, or policy details on WhatsApp — no email required)*

2. **Policy Lookup by Mobile Number (`paytm.policies`)**
   - When the user selects **Claims**, the backend normalizes the sender's WhatsApp mobile number (e.g. `8118895059`) and queries `paytm.policies` where `ClientMobile == <mobile>` and `Status == "Active"`.
   - The bot replies:
     > *"You have {X} policies active with Paytm. Which policy would you like to initiate a claim for?"*
   - Displays an interactive WhatsApp list of the user's active policies (showing Policy Number, Insurer, LOB/Vehicle/Plan name — e.g. *Private Car / Miscellaneous Vehicle - National Insurance*, *Health - ICICI Lombard*).

3. **Damage / Incident Location (Native WhatsApp Location Request)**
   - Once the user selects a policy (e.g., Private Car / Motor):
     - Bot asks: *"Where did the damage happen? Please share your location so we can find the nearest cashless network garages."*
     - Uses WhatsApp's native **`location_request_message`** interactive type (renders the native *"Send Location"* button in WhatsApp).

4. **Nearest Garages Lookup & Google Maps Links**
   - When WhatsApp delivers the user's `location` payload (`latitude`, `longitude`):
     - Backend computes the nearest partner/cashless garages for that insurer/LOB (using Haversine distance from `(latitude, longitude)`).
     - Sends a list of the **nearest garages** (name, distance in km, address, cashless badge) with direct **Google Maps links**:
       `https://www.google.com/maps/search/?api=1&query=<lat>,<lng>` (or `dir/?api=1&destination=<lat>,<lng>`).

5. **Automated Claim Initiation Confirmation**
   - Backend creates a claim record in `paytm.claims` with:
     - `claim_id` (e.g. `CLM-2026-XXXX`)
     - `policy_number`, `insurer_name`, `client_mobile`, `client_name`
     - `incident_location` (`latitude`, `longitude`, `address`)
     - `recommended_garages`
     - `status: "Initiated"`
   - Bot sends the automated confirmation message:
     > *"Your claim has been initiated and we have informed {Insurer} about this — don't worry! Paytm has your back! Claim Ref: **CLM-2026-XXXX** for Policy **#...**."*

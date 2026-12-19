# B2C Endorsements Workflow — WhatsApp Service Agent

## Global Entry & Reset Controls

1. **Master Reset (`reset`)**
   - Sending `reset` (case-insensitive) at **any** point in any conversation immediately clears the user's `wa_sessions` state in MongoDB (`paytm.wa_sessions`) and restarts from Language Selection -> Step 1 (`B2B | B2C`) so the full demo can be replayed cleanly.
2. **B2C Sub-Menu (`Claims | Endorsements`)**
   - When the user selects **B2C**, the bot presents:
     - **Claims** *(Initiate a claim & find nearest cashless garages/hospitals)*
     - **Endorsements** *(Update policy details, NCB recovery, or health declarations on WhatsApp — no email required)*

---

## B2C Endorsements Flow (Step-by-Step)

### 1. Policy Lookup & Selection (`paytm.policies`)
- When the user selects **Endorsements**, the backend normalizes the sender's WhatsApp mobile number (e.g. `8118895059`) and queries `paytm.policies` where `ClientMobile == <mobile>` and `Status == "Active"`.
- The bot replies:
  > *"You have {X} policies active with Paytm. Which policy would you like to issue an endorsement against?"*
- Displays an interactive WhatsApp list of the user's active policies (showing Policy Number, Insurer, LOB — **Motor** or **Health**, and Vehicle/Plan name).
- Once the user selects a policy, the session stores `selected_policy` (including `policy_number`, `insurer_name`, and `lob`: `"Motor"` | `"Health"`).

---

### 2. Free-Text Intent Input & Gemini AI Category Allocation
- Instead of rigid upfront menus or exact-string matching, the bot prompts the user to type their request naturally (in any phrasing or selected Indian language):
  > *"What endorsement or change would you like to make to Policy **#{policy_number}**? Please type your request."*
- **Gemini AI Intent Translation & Classification (`gemini-3.5-flash-lite` via `google-genai`):**
  - The backend sends the user's raw free-text message + selected policy LOB (`Motor` or `Health`) to Gemini AI to **translate (if non-English) and semantically classify** the request into one of the supported scenarios—**never relying on exact keyword or phrase matches**:
    - e.g. *"transfer RC name to my wife"*, *"spelling mistake in owner name"*, *"गाड़ी का नाम बदलना है"* → `name_correction`
    - e.g. *"my NCB shows 25% wrongly after claim"*, *"claimed last year so NCB needs recovery"* → `ncb_recovery`
    - e.g. *"I started smoking recently"*, *"need to update tobacco habit"* → `declare_smoking`
  - **Scoped Scenarios Only:**
    - **Motor Policies** route **only** to these 2 scenarios:
      1. `name_correction` — Name Correction / Name Transfer
      2. `ncb_recovery` — NCB (No Claim Bonus) Recovery
    - **Health Policies** route **only** to:
      1. `declare_smoking` — Smoking Habit Declaration
  - If Gemini AI determines the message does not match the supported scenarios for that LOB (e.g. `unsupported`), the bot politely informs the user of the available endorsement options for their policy and asks them to rephrase.

---

### 3. Category-Specific Mock Scenarios

#### A. Motor Policy — Scenario 1: Name Correction (`name_correction`)
- **Example User Input:**
  > *"i want to change the name transfer of this vehicle"*
- **Category Allocation:** Allocated to **`name_correction` (Name Correction)**.
- **Slot Collection:**
  - Bot replies:
    > *"Got it — I've categorized this under **Name Correction**. Please enter the updated name for this policy."*
  - User replies with the updated name (e.g. *"Rahul Sharma"*).
- **Processing & Confirmation:**
  - Backend creates an endorsement record in `paytm.endorsements` with `category: "name_correction"`, `updated_name`, and `status: "Initiated"`.
  - Bot confirms:
    > *"Your Name Correction request to **{updated_name}** has been processed and initialised with {Insurer}! Endorsement Ref: **END-2026-XXXX**."*

---

#### B. Motor Policy — Scenario 2: NCB Recovery (`ncb_recovery`)
- **Example User Input:**
  > *"ncb is incorrect - it says 25% but I did take a claim"*
- **Category Allocation:** Allocated to **`ncb_recovery` (NCB Recovery)**.
- **Recovery Calculation & Payment Prompt:**
  - Bot explains the NCB recovery and premium difference:
    > *"Since you took a claim, there has to be an **NCB Recovery**. Your premium will increase by **₹2,568**, which you need to pay to process this endorsement."*
  - Bot sends an interactive **Pay Now** button / CTA linking to the payment gateway:
    - **Button Label:** `Pay Now`
    - **Payment Gateway URL:** `https://rzp.io/rzp/DpLKTFlc`
- **Pay on Paytm (Mock UI Screen):**
  - Clicking **Pay Now** routes to the payment gateway (`https://rzp.io/rzp/DpLKTFlc`) / **Mock Paytm Payment UI** screen:
    - Displays Paytm-branded checkout UI (`Pay on Paytm`) showing:
      - Endorsement Type: **NCB Recovery**
      - Policy Number & Insurer
      - Amount Payable: **₹2,568**
      - Payment options (Paytm UPI / Wallet / Card — mock UI) and a simulated **Pay ₹2,568** confirmation state.
  - Once payment is completed/confirmed, backend records `payment_amount: 2568`, `payment_gateway_url: "https://rzp.io/rzp/DpLKTFlc"`, `payment_status: "Paid"`, and `status: "Initiated"` in `paytm.endorsements`.
  - Bot sends final confirmation:
    > *"Payment of **₹2,568** received! Your NCB Recovery endorsement has been processed and initialised on the company end with {Insurer}. Endorsement Ref: **END-2026-XXXX**."*

---

#### C. Health Policy — Scenario 1: Declare Smoking (`declare_smoking`)
- **Example User Input:**
  > *"I want to declare smoking"* (or *"declare smoking"*)
- **Category Allocation:** Allocated to **`declare_smoking` (Declare Smoking)**.
- **Slot Collection (2-Step Follow-up):**
  1. **Quantity / Frequency:**
     > *"Got it — I've categorized this under **Declare Smoking**. How much do you smoke? (e.g., 3 cigarettes a day)"*
  2. **Duration:**
     > *"And what is the duration of smoking? (e.g., 2 years, 6 months)"*
- **Processing & Confirmation:**
  - Backend creates an endorsement record in `paytm.endorsements` with `category: "declare_smoking"`, `smoking_frequency`, `smoking_duration`, and `status: "Initiated"`.
  - Bot confirms:
    > *"Thank you for the declaration. We have processed this and **initialised this on the company end** with {Insurer}! Endorsement Ref: **END-2026-XXXX**."*

---

## Session States & Data Model Reference

### `paytm.wa_sessions` States (Endorsements)
| State | Trigger / Prompt | Next State |
| :--- | :--- | :--- |
| `endorsement_awaiting_policy` | User selects **Endorsements**; bot lists active policies | `endorsement_awaiting_intent` |
| `endorsement_awaiting_intent` | User selects policy; bot asks user to type their request | `endorsement_awaiting_name` / `endorsement_awaiting_payment` / `endorsement_awaiting_smoking_qty` |
| `endorsement_awaiting_name` | (`name_correction`) Bot asks for updated name | Completed (`Initiated`) |
| `endorsement_awaiting_payment` | (`ncb_recovery`) Bot shows ₹2,568 recovery + **Pay Now** (`https://rzp.io/rzp/DpLKTFlc` / Mock Paytm UI) | Completed (`Paid` & `Initiated`) |
| `endorsement_awaiting_smoking_qty` | (`declare_smoking`) Bot asks *"How much?"* | `endorsement_awaiting_smoking_duration` |
| `endorsement_awaiting_smoking_duration` | (`declare_smoking`) Bot asks *"Duration of smoking?"* | Completed (`Initiated`) |

### `paytm.endorsements` Document Schema
```json
{
  "endorsement_id": "END-2026-XXXX",
  "policy_number": "POL-...",
  "insurer_name": "National Insurance",
  "lob": "Motor | Health",
  "client_mobile": "8118895059",
  "client_name": "Customer Name",
  "raw_request": "ncb is incorrect - it says 25% but I did take a claim",
  "category": "name_correction | ncb_recovery | declare_smoking",
  "details": {
    "updated_name": null,
    "ncb_recovery_amount": 2568,
    "payment_gateway_url": "https://rzp.io/rzp/DpLKTFlc",
    "payment_status": "Paid",
    "smoking_frequency": null,
    "smoking_duration": null
  },
  "status": "Initiated",
  "created_at": "2026-12-19T11:23:49Z"
}
```

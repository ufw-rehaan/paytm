export const API_BASE = process.env.NEXT_PUBLIC_API_BASE || "http://127.0.0.1:8000";

const DEFAULT_HEADERS: Record<string, string> = {
  "ngrok-skip-browser-warning": "true",
};

export interface PolicyDoc {
  _id: string;
  PolicyNumber: string;
  ClientName: string;
  ClientMobile: string;
  InsurerName: string;
  InsurerShortName?: string;
  SelectedPolicyLineOfBusiness: string;
  SelectedPolicyName: string;
  SelectedPolicyType?: string;
  SumInsured?: number;
  StartDate?: string;
  EndDate?: string;
  DynamicFields?: {
    vehicle_no?: string;
    make_model?: string;
    rto_name?: string;
    fuel_type?: string;
    PremiumDetails?: {
      grossPremium?: number;
      netPremium?: number;
    };
  };
  DocumentURLs?: Array<{ url: string; originalFilename?: string }>;
}

export interface NearbyPlace {
  name: string;
  address: string;
  lat: number;
  lng: number;
  distance_km: number;
  maps_url: string;
}

export interface ClaimRecord {
  _id?: string;
  claim_id: string;
  lob: string;
  mobile: string;
  policy_id: string;
  policy_number: string;
  insurer_name: string;
  client_name: string;
  member?: string | null;
  nearest_places?: NearbyPlace[];
  nearest_garages?: NearbyPlace[];
  nearest_hospitals?: NearbyPlace[];
  document_url?: string;
  status: string;
  created_at: string;
}

export async function fetchPolicies(mobile = "8118895059"): Promise<{ count: number; policies: PolicyDoc[] }> {
  const res = await fetch(`${API_BASE}/api/policies?mobile=${encodeURIComponent(mobile)}`, {
    cache: "no-store",
    headers: DEFAULT_HEADERS,
  });
  if (!res.ok) throw new Error("Failed to fetch policies");
  return res.json();
}

export async function createClaim(payload: {
  mobile: string;
  policy_id: string;
  latitude: number;
  longitude: number;
  member?: string | null;
  language?: string;
}): Promise<ClaimRecord> {
  const res = await fetch(`${API_BASE}/api/claims`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error("Failed to create claim");
  return res.json();
}

export async function fetchClaims(mobile?: string): Promise<{ claims: ClaimRecord[] }> {
  const qs = mobile ? `?mobile=${encodeURIComponent(mobile)}` : "";
  const res = await fetch(`${API_BASE}/api/claims${qs}`, {
    cache: "no-store",
    headers: DEFAULT_HEADERS,
  });
  if (!res.ok) throw new Error("Failed to fetch claims");
  return res.json();
}

export interface EndorsementRecord {
  _id?: string;
  endorsement_id: string;
  policy_id: string;
  policy_number: string;
  insurer_name: string;
  lob: string;
  client_mobile: string;
  client_name: string;
  raw_request: string;
  category: "name_correction" | "ncb_recovery" | "declare_smoking" | string;
  details: {
    updated_name?: string;
    ncb_recovery_amount?: number;
    payment_gateway_url?: string;
    payment_status?: string;
    smoking_frequency?: string;
    smoking_duration?: string;
  };
  status: string;
  created_at: string;
  paid_at?: string;
}

export async function classifyEndorsementIntent(
  rawText: string,
  lob: string
): Promise<{ category: string; lob: string }> {
  const res = await fetch(`${API_BASE}/api/endorsements/classify`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ raw_text: rawText, lob }),
  });
  if (!res.ok) throw new Error("Failed to classify endorsement");
  return res.json();
}

export async function createEndorsement(payload: {
  mobile: string;
  policy_id: string;
  category: string;
  raw_request?: string;
  updated_name?: string;
  smoking_frequency?: string;
  smoking_duration?: string;
}): Promise<EndorsementRecord> {
  const res = await fetch(`${API_BASE}/api/endorsements`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error("Failed to create endorsement");
  return res.json();
}

export async function fetchEndorsements(mobile?: string): Promise<{ endorsements: EndorsementRecord[] }> {
  const qs = mobile ? `?mobile=${encodeURIComponent(mobile)}` : "";
  const res = await fetch(`${API_BASE}/api/endorsements${qs}`, {
    cache: "no-store",
    headers: DEFAULT_HEADERS,
  });
  if (!res.ok) throw new Error("Failed to fetch endorsements");
  return res.json();
}

export async function markEndorsementPaid(endorsementId: string): Promise<EndorsementRecord> {
  const res = await fetch(`${API_BASE}/api/endorsements/${encodeURIComponent(endorsementId)}/pay`, {
    method: "POST",
  });
  if (!res.ok) throw new Error("Failed to confirm payment");
  return res.json();
}

export interface PospRecord {
  _id?: string;
  posp_id: string;
  posp_code: string;
  name: string;
  mobile: string;
  email: string;
  kyc_docs: {
    aadhaar?: string;
    pan?: string;
    marksheet?: string;
    cancelled_cheque?: string;
  };
  training_status: string;
  status: string;
  created_at: string;
}

export interface PospBookingRecord {
  _id?: string;
  booking_id: string;
  posp_code: string;
  posp_name: string;
  policy_number: string;
  customer_name: string;
  insurer: string;
  lob: string;
  vehicle_or_plan: string;
  gross_premium: number;
  net_premium: number;
  payin_pct: number;
  payout_pct: number;
  payout_amount: number;
  payout_status: "Paid" | "Processing" | string;
  utr: string;
  policy_url?: string;
  month: string;
  created_at: string;
}

export interface PospBookingsResponse {
  posp_code: string;
  posp_name: string;
  summary: {
    policies_count: number;
    total_business_month: number;
    total_earnings: number;
    paid_earnings: number;
    pending_earnings: number;
  };
  bookings: PospBookingRecord[];
}

export async function fetchPosps(): Promise<{ posps: PospRecord[] }> {
  const res = await fetch(`${API_BASE}/api/posps`, {
    cache: "no-store",
    headers: DEFAULT_HEADERS,
  });
  if (!res.ok) throw new Error("Failed to fetch POSPs");
  return res.json();
}

export async function createPospApplication(payload: {
  name: string;
  mobile: string;
  email: string;
  aadhaar_filename: string;
  pan_filename: string;
  marksheet_filename: string;
  cheque_filename: string;
}): Promise<PospRecord> {
  const res = await fetch(`${API_BASE}/api/posps`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error("Failed to submit POSP application");
  return res.json();
}

export async function approvePosp(pospId: string): Promise<PospRecord> {
  const res = await fetch(`${API_BASE}/api/posps/${encodeURIComponent(pospId)}/approve`, {
    method: "POST",
  });
  if (!res.ok) throw new Error("Failed to approve POSP");
  return res.json();
}

export async function fetchPospBookings(pospCode = "PTM-POSP-1042"): Promise<PospBookingsResponse> {
  const res = await fetch(
    `${API_BASE}/api/posp/bookings?posp_code=${encodeURIComponent(pospCode)}`,
    { cache: "no-store", headers: DEFAULT_HEADERS }
  );
  if (!res.ok) throw new Error("Failed to fetch POSP bookings");
  return res.json();
}

export async function createPospBooking(payload: {
  posp_code?: string;
  customer_name: string;
  insurer: string;
  lob: string;
  vehicle_or_plan: string;
  gross_premium: number;
  policy_filename: string;
}): Promise<PospBookingRecord> {
  const res = await fetch(`${API_BASE}/api/posp/bookings`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error("Failed to book policy");
  return res.json();
}

export async function settlePospBooking(bookingId: string): Promise<PospBookingRecord> {
  const res = await fetch(
    `${API_BASE}/api/posp/bookings/${encodeURIComponent(bookingId)}/settle`,
    { method: "POST" }
  );
  if (!res.ok) throw new Error("Failed to settle payout");
  return res.json();
}

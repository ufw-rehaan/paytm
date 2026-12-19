"use client";

import { useEffect, useState } from "react";
import {
  Car,
  HeartPulse,
  ExternalLink,
  CheckCircle2,
  FileText,
  PhoneCall,
  Search,
  UserCheck,
  RotateCcw,
} from "lucide-react";
import { GoogleLocationPicker } from "@/components/GoogleLocationPicker";
import {
  PolicyDoc,
  ClaimRecord,
  fetchPolicies,
  createClaim,
  fetchClaims,
} from "@/lib/api";

const LOCATION_PRESETS = [
  { label: "New Delhi (Connaught Place)", lat: 28.6139, lng: 77.209 },
  { label: "Noida (Sector 18)", lat: 28.5355, lng: 77.391 },
  { label: "Mumbai (BKC)", lat: 19.076, lng: 72.8777 },
  { label: "Bengaluru (MG Road)", lat: 12.9716, lng: 77.5946 },
  { label: "Indore (AB Road)", lat: 22.7196, lng: 75.8577 },
];

export default function ClaimsPage() {
  const [mobile, setMobile] = useState("8118895059");
  const [policies, setPolicies] = useState<PolicyDoc[]>([]);
  const [loadingPolicies, setLoadingPolicies] = useState(false);
  const [selectedPolicy, setSelectedPolicy] = useState<PolicyDoc | null>(null);
  const [selectedMember, setSelectedMember] = useState<string>("");
  const [coords, setCoords] = useState<{ lat: number; lng: number; label: string }>(
    LOCATION_PRESETS[0]
  );
  const [submitting, setSubmitting] = useState(false);
  const [createdClaim, setCreatedClaim] = useState<ClaimRecord | null>(null);
  const [recentClaims, setRecentClaims] = useState<ClaimRecord[]>([]);
  const [error, setError] = useState("");

  async function loadAll(num: string) {
    setLoadingPolicies(true);
    setError("");
    try {
      const [polRes, clmRes] = await Promise.all([fetchPolicies(num), fetchClaims(num)]);
      setPolicies(polRes.policies);
      setRecentClaims(clmRes.claims);
    } catch {
      setError("Could not reach FastAPI backend on port 8000.");
    } finally {
      setLoadingPolicies(false);
    }
  }

  useEffect(() => {
    loadAll("8118895059");
  }, []);

  function resetWizard() {
    setSelectedPolicy(null);
    setSelectedMember("");
    setCreatedClaim(null);
    setError("");
  }

  function getHealthMembers(pol: PolicyDoc) {
    const parts = (pol.ClientName || "Sah").trim().split(/\s+/);
    const surname = parts[parts.length - 1] || "Sah";
    return [
      { id: "father", name: `Rajesh ${surname}`, relation: "Father", age: 56 },
      { id: "mother", name: `Sunita ${surname}`, relation: "Mother", age: 52 },
      { id: "son", name: `Aarav ${surname}`, relation: "Son", age: 24 },
    ];
  }

  async function handleInitiateClaim() {
    if (!selectedPolicy) return;
    setSubmitting(true);
    setError("");
    try {
      const res = await createClaim({
        mobile,
        policy_id: selectedPolicy._id,
        latitude: coords.lat,
        longitude: coords.lng,
        member: selectedMember || null,
      });
      setCreatedClaim(res);
      const clmRes = await fetchClaims(mobile);
      setRecentClaims(clmRes.claims);
    } catch {
      setError("Failed to initiate claim.");
    } finally {
      setSubmitting(false);
    }
  }

  const isHealth =
    selectedPolicy?.SelectedPolicyLineOfBusiness?.toLowerCase() === "health";
  const needsMember = isHealth && !selectedMember;

  return (
    <div className="space-y-6">
      {/* Header + Mobile Lookup Bar */}
      <div className="bg-white rounded-2xl border border-[#E2EAF2] p-5 shadow-[0_2px_10px_rgba(0,46,110,0.04)] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <span className="text-xs font-semibold uppercase tracking-wider text-[#00BAF2]">
            B2C Claims Journey
          </span>
          <h1 className="text-xl font-bold text-[#002E6E]">
            Initiate a Cashless Claim
          </h1>
        </div>

        <div className="flex items-center gap-2">
          <div className="relative">
            <Search className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={mobile}
              onChange={(e) => setMobile(e.target.value)}
              placeholder="Mobile number"
              className="pl-9 pr-3 py-2 rounded-xl border border-[#E2EAF2] text-sm font-mono text-[#0F172A] focus:border-[#00BAF2] outline-none w-44"
            />
          </div>
          <button
            onClick={() => {
              resetWizard();
              loadAll(mobile);
            }}
            className="px-4 py-2 rounded-xl bg-[#002E6E] hover:bg-[#001F4D] text-white text-sm font-semibold transition"
          >
            Lookup
          </button>
          {(selectedPolicy || createdClaim) && (
            <button
              onClick={resetWizard}
              className="p-2 rounded-xl border border-[#E2EAF2] text-[#002E6E] hover:bg-[#F4F7FB]"
              title="Reset claim wizard"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {error && (
        <div className="rounded-xl bg-red-50 border border-red-200 text-red-700 px-4 py-3 text-sm">
          {error}
        </div>
      )}

      {/* STEP 1: Select Active Policy */}
      {!selectedPolicy && (
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-[#002E6E]">
              {loadingPolicies
                ? "Checking active policies..."
                : `You have ${policies.length} policies active with Paytm`}
            </h2>
            <span className="text-xs text-[#64748B]">
              Select a policy to initiate claim
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {policies.map((pol) => {
              const motor =
                pol.SelectedPolicyLineOfBusiness?.toLowerCase() === "motor";
              const vehNo = pol.DynamicFields?.vehicle_no;
              const makeModel = pol.DynamicFields?.make_model;

              return (
                <button
                  key={pol._id}
                  onClick={() => {
                    setSelectedPolicy(pol);
                    setSelectedMember("");
                  }}
                  className="text-left bg-white rounded-2xl border border-[#E2EAF2] p-5 hover:border-[#00BAF2] hover:shadow-[0_4px_16px_rgba(0,186,242,0.12)] transition flex flex-col gap-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-3">
                      <div className="w-11 h-11 rounded-xl bg-[#EBF8FE] flex items-center justify-center shrink-0">
                        {motor ? (
                          <Car className="w-5 h-5 text-[#002E6E]" />
                        ) : (
                          <HeartPulse className="w-5 h-5 text-[#002E6E]" />
                        )}
                      </div>
                      <div>
                        <span className="text-[11px] font-semibold uppercase tracking-wider text-[#00BAF2]">
                          {pol.SelectedPolicyLineOfBusiness} •{" "}
                          {pol.InsurerShortName || pol.InsurerName}
                        </span>
                        <h3 className="font-bold text-[#002E6E] font-mono text-sm">
                          {motor && vehNo ? `${vehNo} • ` : ""}
                          {pol.PolicyNumber}
                        </h3>
                      </div>
                    </div>
                    <span className="px-2.5 py-0.5 rounded-full bg-[#DCFCE7] text-[#16A34A] text-[11px] font-semibold">
                      Active
                    </span>
                  </div>

                  {motor && makeModel ? (
                    <p className="text-xs text-[#64748B] line-clamp-1">
                      {makeModel}
                    </p>
                  ) : (
                    <p className="text-xs text-[#64748B]">
                      {pol.SelectedPolicyName} • Insured: {pol.ClientName}
                    </p>
                  )}

                  <div className="flex items-center justify-between pt-2 border-t border-[#F4F7FB] text-xs font-semibold text-[#00BAF2]">
                    <span>Select for Claim</span>
                    <span>→</span>
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* STEP 2A: Health Member Selector */}
      {selectedPolicy && needsMember && !createdClaim && (
        <section className="bg-white rounded-2xl border border-[#E2EAF2] p-6 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <span className="text-xs font-semibold text-[#00BAF2] uppercase">
                Health Policy • {selectedPolicy.PolicyNumber}
              </span>
              <h2 className="text-lg font-bold text-[#002E6E]">
                You have 3 members in your policy. Who is this claim for?
              </h2>
            </div>
            <button
              onClick={resetWizard}
              className="text-xs font-semibold text-[#64748B] hover:text-[#002E6E]"
            >
              Change Policy
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {getHealthMembers(selectedPolicy).map((m) => (
              <button
                key={m.id}
                onClick={() => setSelectedMember(`${m.name} (${m.relation})`)}
                className="p-4 rounded-xl border border-[#E2EAF2] hover:border-[#00BAF2] hover:bg-[#EBF8FE]/40 text-left transition space-y-1"
              >
                <div className="flex items-center gap-2 text-[#002E6E] font-bold text-sm">
                  <UserCheck className="w-4 h-4 text-[#00BAF2]" />
                  <span>{m.name}</span>
                </div>
                <p className="text-xs text-[#64748B]">
                  {m.relation} • Age {m.age}
                </p>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* STEP 2B: Interactive Google Map Location Picker */}
      {selectedPolicy && !needsMember && !createdClaim && (
        <section className="bg-white rounded-2xl border border-[#EAECEF] p-4 sm:p-6 space-y-4 shadow-[0_2px_8px_rgba(0,46,110,0.03)]">
          <div className="flex items-start justify-between gap-3">
            <div>
              <span className="text-xs font-semibold text-[#00BAF2] uppercase">
                {isHealth
                  ? `Health Claim • ${selectedMember}`
                  : `Motor Claim • ${selectedPolicy.DynamicFields?.vehicle_no || selectedPolicy.PolicyNumber}`}
              </span>
              <h2 className="text-lg font-bold text-[#0F172A]">
                {isHealth
                  ? "Where is the hospital / patient located?"
                  : "Where did the damage happen?"}
              </h2>
              <p className="text-xs text-[#64748B]">
                Search an address, tap the map, or use GPS to find nearest cashless{" "}
                {isHealth ? "hospitals" : "garages"}.
              </p>
            </div>
            <button
              onClick={resetWizard}
              className="text-xs font-semibold text-[#004299] hover:underline shrink-0"
            >
              Change
            </button>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {LOCATION_PRESETS.map((preset) => (
              <button
                key={preset.label}
                type="button"
                onClick={() => setCoords(preset)}
                className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition ${
                  coords.label === preset.label
                    ? "bg-[#004299] text-white border-[#004299]"
                    : "bg-[#F5F6F8] text-[#334155] border-[#E2E8F0] hover:border-[#004299]"
                }`}
              >
                {preset.label.split(" (")[0]}
              </button>
            ))}
          </div>

          <GoogleLocationPicker
            lat={coords.lat}
            lng={coords.lng}
            label={coords.label}
            onChange={setCoords}
          />

          <button
            onClick={handleInitiateClaim}
            disabled={submitting}
            className="w-full py-3.5 rounded-full bg-[#004299] hover:bg-[#002E6E] disabled:opacity-60 text-white text-sm font-semibold transition shadow-sm"
          >
            {submitting
              ? "Finding Nearest & Initiating..."
              : `Find Cashless ${isHealth ? "Hospitals" : "Garages"} & Initiate Claim`}
          </button>
        </section>
      )}

      {/* STEP 3: Claim Initiated + Nearest Garages/Hospitals + Supportive Policy Copy */}
      {createdClaim && (
        <section className="space-y-5">
          {/* Confirmation Banner */}
          <div className="rounded-2xl bg-[#DCFCE7]/60 border border-[#16A34A]/30 p-6 space-y-2">
            <div className="flex items-center gap-2 text-[#16A34A] font-bold text-sm">
              <CheckCircle2 className="w-5 h-5" />
              <span>Claim Initiated • Ref: {createdClaim.claim_id}</span>
            </div>
            {createdClaim.lob.toLowerCase() === "health" ? (
              <p className="text-[#0F172A] font-semibold text-base">
                Your health claim has been initiated for{" "}
                <span className="text-[#002E6E]">{createdClaim.member}</span>.
                We&apos;ll have an executive call you shortly to guide you through
                the hospital TPA process.
              </p>
            ) : (
              <p className="text-[#0F172A] font-semibold text-base">
                Your claim has been initiated and we have informed{" "}
                <span className="text-[#002E6E]">{createdClaim.insurer_name}</span>{" "}
                about this — don&apos;t worry! Paytm has your back!
              </p>
            )}
            {createdClaim.lob.toLowerCase() === "health" && (
              <div className="inline-flex items-center gap-1.5 text-xs font-medium text-[#002E6E] bg-white/80 px-3 py-1 rounded-full">
                <PhoneCall className="w-3.5 h-3.5 text-[#00BAF2]" />
                <span>TPA Assistance Executive Callback Scheduled</span>
              </div>
            )}
          </div>

          {/* Nearest Garages / Hospitals with Google Maps & Map Pins */}
          <div className="bg-white rounded-2xl border border-[#EAECEF] p-4 sm:p-5 space-y-4">
            <h3 className="font-bold text-[#0F172A]">
              Nearest Cashless{" "}
              {createdClaim.lob.toLowerCase() === "health"
                ? "Hospitals"
                : "Garages"}
            </h3>
            <GoogleLocationPicker
              lat={coords.lat}
              lng={coords.lng}
              label={coords.label}
              onChange={setCoords}
              markers={createdClaim.nearest_places || []}
            />
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {(createdClaim.nearest_places || []).map((place, idx) => (
                <div
                  key={idx}
                  className="rounded-xl border border-[#E2EAF2] p-4 flex flex-col justify-between gap-3"
                >
                  <div className="space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-[#00BAF2]">
                        #{idx + 1} • {place.distance_km} km
                      </span>
                    </div>
                    <h4 className="font-bold text-sm text-[#002E6E]">
                      {place.name}
                    </h4>
                    <p className="text-xs text-[#64748B]">{place.address}</p>
                  </div>
                  <a
                    href={place.maps_url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-[#EBF8FE] text-[#002E6E] hover:bg-[#00BAF2] hover:text-white text-xs font-semibold transition"
                  >
                    <span>Open Google Maps</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                </div>
              ))}
            </div>
          </div>

          {/* Supportive Policy Copy Offer */}
          <div className="bg-white rounded-2xl border border-[#E2EAF2] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-[#EBF8FE] flex items-center justify-center">
                <FileText className="w-5 h-5 text-[#002E6E]" />
              </div>
              <div>
                <h4 className="font-bold text-sm text-[#002E6E]">
                  Would you like your insurance policy copy?
                </h4>
                <p className="text-xs text-[#64748B]">
                  Keep Policy <span className="font-mono">{createdClaim.policy_number}</span> handy for the{" "}
                  {createdClaim.lob.toLowerCase() === "health" ? "hospital TPA desk" : "garage"}.
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              {createdClaim.document_url && (
                <a
                  href={createdClaim.document_url}
                  target="_blank"
                  rel="noreferrer"
                  className="px-4 py-2 rounded-full bg-[#00BAF2] hover:bg-[#00A3D6] text-white text-xs font-semibold transition"
                >
                  Download Policy PDF
                </a>
              )}
              <button
                onClick={resetWizard}
                className="px-4 py-2 rounded-full border border-[#E2EAF2] text-[#002E6E] text-xs font-semibold hover:bg-[#F4F7FB]"
              >
                New Claim
              </button>
            </div>
          </div>
        </section>
      )}

      {/* Recent Claims Log */}
      {recentClaims.length > 0 && (
        <section className="bg-white rounded-2xl border border-[#E2EAF2] p-5 space-y-3">
          <h3 className="text-sm font-bold text-[#002E6E]">
            Recent Claims ({recentClaims.length})
          </h3>
          <div className="divide-y divide-[#F4F7FB]">
            {recentClaims.slice(0, 5).map((c) => (
              <div
                key={c.claim_id}
                className="py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
              >
                <div>
                  <span className="font-mono font-bold text-[#002E6E]">
                    {c.claim_id}
                  </span>{" "}
                  • <span className="text-[#64748B]">{c.lob}</span> •{" "}
                  <span className="font-mono">{c.policy_number}</span>
                  {c.member ? ` • ${c.member}` : ""}
                </div>
                <span className="inline-flex w-fit px-2.5 py-0.5 rounded-full bg-[#DCFCE7] text-[#16A34A] font-semibold">
                  {c.status}
                </span>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

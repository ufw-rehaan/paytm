"use client";

import { useEffect, useState } from "react";
import {
  Car,
  HeartPulse,
  Search,
  RotateCcw,
  Sparkles,
  ExternalLink,
  CreditCard,
  Smartphone,
  Wallet,
  ShieldCheck,
  X,
  ChevronDown,
} from "lucide-react";
import { EndorsementSuccessCard } from "@/components/EndorsementSuccessCard";
import {
  PolicyDoc,
  EndorsementRecord,
  fetchPolicies,
  fetchEndorsements,
  classifyEndorsementIntent,
  createEndorsement,
  markEndorsementPaid,
} from "@/lib/api";

const PAYMENT_GATEWAY_URL = "https://rzp.io/rzp/DpLKTFlc";
const NCB_RECOVERY_AMOUNT = 2568;

const MOTOR_CATEGORIES = [
  {
    id: "name_correction",
    label: "Name Correction / Transfer",
    description: "Update or transfer policyholder / RC owner name",
  },
  {
    id: "ncb_recovery",
    label: "NCB Recovery",
    description: "Adjust No Claim Bonus after a previous claim (₹2,568)",
  },
];

const HEALTH_CATEGORIES = [
  {
    id: "declare_smoking",
    label: "Declare Smoking",
    description: "Declare smoking habit, quantity & duration",
  },
];

export default function EndorsementsPage() {
  const [mobile, setMobile] = useState("8118895059");
  const [policies, setPolicies] = useState<PolicyDoc[]>([]);
  const [loadingPolicies, setLoadingPolicies] = useState(false);
  const [selectedPolicy, setSelectedPolicy] = useState<PolicyDoc | null>(null);

  const [rawRequest, setRawRequest] = useState("");
  const [classifying, setClassifying] = useState(false);
  const [category, setCategory] = useState<string>("");
  const [showDropdown, setShowDropdown] = useState(false);

  // Scenario inputs
  const [updatedName, setUpdatedName] = useState("");
  const [smokingQty, setSmokingQty] = useState("");
  const [smokingDuration, setSmokingDuration] = useState("");

  // Submission & Mock Paytm Payment UI
  const [submitting, setSubmitting] = useState(false);
  const [activeEndorsement, setActiveEndorsement] = useState<EndorsementRecord | null>(null);
  const [showPaytmModal, setShowPaytmModal] = useState(false);
  const [paytmMethod, setPaytmMethod] = useState<"upi" | "wallet" | "card">("upi");
  const [paying, setPaying] = useState(false);

  const [recentEndorsements, setRecentEndorsements] = useState<EndorsementRecord[]>([]);
  const [error, setError] = useState("");

  async function loadAll(num: string) {
    setLoadingPolicies(true);
    setError("");
    try {
      const [polRes, endRes] = await Promise.all([fetchPolicies(num), fetchEndorsements(num)]);
      setPolicies(polRes.policies);
      setRecentEndorsements(endRes.endorsements);
    } catch {
      setError("Could not reach FastAPI backend on port 8000.");
    } finally {
      setLoadingPolicies(false);
    }
  }

  useEffect(() => {
    loadAll("8118895059");
  }, []);

  function resetFlow() {
    setSelectedPolicy(null);
    setRawRequest("");
    setCategory("");
    setShowDropdown(false);
    setUpdatedName("");
    setSmokingQty("");
    setSmokingDuration("");
    setActiveEndorsement(null);
    setShowPaytmModal(false);
    setError("");
  }

  function selectPolicy(pol: PolicyDoc) {
    setSelectedPolicy(pol);
    setRawRequest("");
    setCategory("");
    setShowDropdown(false);
    setActiveEndorsement(null);
    setError("");
  }

  async function handleClassifyIntent(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedPolicy || !rawRequest.trim()) return;
    setClassifying(true);
    setError("");
    setShowDropdown(false);
    try {
      const lob = selectedPolicy.SelectedPolicyLineOfBusiness || "Motor";
      const res = await classifyEndorsementIntent(rawRequest.trim(), lob);
      if (res.category === "unsupported") {
        setCategory("");
        setShowDropdown(true);
      } else {
        setCategory(res.category);
        if (res.category === "ncb_recovery") {
          // Immediately create Awaiting Payment endorsement record
          const created = await createEndorsement({
            mobile,
            policy_id: selectedPolicy._id,
            category: "ncb_recovery",
            raw_request: rawRequest.trim(),
          });
          setActiveEndorsement(created);
          const endRes = await fetchEndorsements(mobile);
          setRecentEndorsements(endRes.endorsements);
        }
      }
    } catch {
      setError("Failed to classify endorsement request.");
    } finally {
      setClassifying(false);
    }
  }

  async function handleDropdownSelect(catId: string) {
    if (!catId || !selectedPolicy) return;
    setCategory(catId);
    setShowDropdown(false);
    setError("");

    if (catId === "ncb_recovery") {
      setSubmitting(true);
      try {
        const created = await createEndorsement({
          mobile,
          policy_id: selectedPolicy._id,
          category: "ncb_recovery",
          raw_request: rawRequest.trim() || "NCB Recovery selected",
        });
        setActiveEndorsement(created);
        const endRes = await fetchEndorsements(mobile);
        setRecentEndorsements(endRes.endorsements);
      } catch {
        setError("Failed to initialise NCB Recovery.");
      } finally {
        setSubmitting(false);
      }
    }
  }

  async function handleSubmitNameCorrection(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedPolicy || !updatedName.trim()) return;
    setSubmitting(true);
    setError("");
    try {
      const created = await createEndorsement({
        mobile,
        policy_id: selectedPolicy._id,
        category: "name_correction",
        raw_request: rawRequest.trim() || "Name Correction",
        updated_name: updatedName.trim(),
      });
      setActiveEndorsement(created);
      const endRes = await fetchEndorsements(mobile);
      setRecentEndorsements(endRes.endorsements);
    } catch {
      setError("Failed to process Name Correction.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleSubmitSmoking(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedPolicy || !smokingQty.trim() || !smokingDuration.trim()) return;
    setSubmitting(true);
    setError("");
    try {
      const created = await createEndorsement({
        mobile,
        policy_id: selectedPolicy._id,
        category: "declare_smoking",
        raw_request: rawRequest.trim() || "Declare Smoking",
        smoking_frequency: smokingQty.trim(),
        smoking_duration: smokingDuration.trim(),
      });
      setActiveEndorsement(created);
      const endRes = await fetchEndorsements(mobile);
      setRecentEndorsements(endRes.endorsements);
    } catch {
      setError("Failed to process smoking declaration.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleMockPaytmConfirm() {
    if (!activeEndorsement) return;
    setPaying(true);
    setError("");
    try {
      const updated = await markEndorsementPaid(activeEndorsement.endorsement_id);
      setActiveEndorsement(updated);
      setShowPaytmModal(false);
      const endRes = await fetchEndorsements(mobile);
      setRecentEndorsements(endRes.endorsements);
    } catch {
      setError("Failed to confirm Paytm payment.");
    } finally {
      setPaying(false);
    }
  }

  const isHealth = (selectedPolicy?.SelectedPolicyLineOfBusiness || "").toLowerCase() === "health";
  const dropdownOptions = isHealth ? HEALTH_CATEGORIES : MOTOR_CATEGORIES;

  return (
    <div className="space-y-6">
      {/* Header & Mobile Lookup */}
      <div className="bg-white rounded-2xl border border-[#EAECEF] p-5 shadow-[0_2px_8px_rgba(0,46,110,0.04)] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <p className="text-xs font-semibold text-[#00BAF2] uppercase tracking-wider">
            B2C Policy Servicing • No Email Required
          </p>
          <h1 className="text-xl sm:text-2xl font-bold text-[#0F172A]">
            Instant Policy Endorsements
          </h1>
          <p className="text-xs text-[#64748B] mt-0.5">
            Select a policy, describe your change in plain words, or pick from the endorsement dropdown.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex items-center bg-[#F5F6F8] border border-[#E2E8F0] rounded-full px-3.5 py-2">
            <Search className="w-4 h-4 text-[#004299] mr-2" />
            <input
              type="text"
              value={mobile}
              onChange={(e) => setMobile(e.target.value)}
              placeholder="10-digit mobile"
              className="bg-transparent text-sm font-semibold text-[#0F172A] outline-none w-28"
            />
          </div>
          <button
            onClick={() => {
              resetFlow();
              loadAll(mobile);
            }}
            className="px-4 py-2 rounded-full bg-[#004299] text-white text-xs sm:text-sm font-semibold hover:bg-[#002E6E] transition"
          >
            Lookup
          </button>
          {selectedPolicy && (
            <button
              onClick={resetFlow}
              className="p-2 rounded-full border border-[#E2E8F0] text-[#334155] hover:bg-[#F5F6F8] transition"
              title="Reset"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 text-red-700 text-sm rounded-xl px-4 py-3">
          {error}
        </div>
      )}

      {/* Step 1: Select Active Policy */}
      <section className="bg-white rounded-2xl border border-[#EAECEF] p-5 shadow-[0_2px_8px_rgba(0,46,110,0.04)] space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold text-[#0F172A]">
            1. Select Policy to Issue Endorsement Against
          </h2>
          <span className="text-xs font-semibold text-[#004299]">
            {loadingPolicies ? "Loading..." : `${policies.length} Active Policies`}
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {policies.map((pol) => {
            const isSelected = selectedPolicy?._id === pol._id;
            const health = pol.SelectedPolicyLineOfBusiness.toLowerCase() === "health";
            return (
              <button
                key={pol._id}
                onClick={() => selectPolicy(pol)}
                className={`text-left p-4 rounded-xl border transition flex items-start gap-3.5 ${
                  isSelected
                    ? "border-[#004299] bg-[#004299]/[0.04] ring-1 ring-[#004299]"
                    : "border-[#E2E8F0] hover:border-[#00BAF2] bg-white"
                }`}
              >
                <div
                  className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${
                    health ? "bg-[#00BAF2]/15 text-[#004299]" : "bg-[#004299]/10 text-[#004299]"
                  }`}
                >
                  {health ? <HeartPulse className="w-5 h-5" /> : <Car className="w-5 h-5" />}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold uppercase tracking-wide text-[#00BAF2]">
                      {pol.SelectedPolicyLineOfBusiness}
                    </span>
                    <span className="text-[11px] font-mono text-[#64748B]">
                      {pol.PolicyNumber}
                    </span>
                  </div>
                  <p className="text-sm font-bold text-[#0F172A] truncate mt-0.5">
                    {pol.DynamicFields?.make_model || pol.SelectedPolicyName}
                  </p>
                  <p className="text-xs text-[#64748B] truncate">
                    {pol.InsurerShortName || pol.InsurerName}
                    {pol.DynamicFields?.vehicle_no ? ` • ${pol.DynamicFields.vehicle_no}` : ""}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Step 2: Free-Text Request (Gemini AI) or Dropdown */}
      {selectedPolicy && !activeEndorsement && (
        <section className="bg-white rounded-2xl border border-[#EAECEF] p-5 shadow-[0_2px_8px_rgba(0,46,110,0.04)] space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-[#0F172A]">
                2. Describe Your Endorsement Request
              </h2>
              <p className="text-xs text-[#64748B]">
                Gemini AI interprets your message automatically and routes it to the right category.
              </p>
            </div>
            <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold bg-[#00BAF2]/10 text-[#004299] px-3 py-1 rounded-full self-start">
              <Sparkles className="w-3.5 h-3.5" />
              Gemini AI Intent Router
            </span>
          </div>

          <form onSubmit={handleClassifyIntent} className="flex flex-col sm:flex-row gap-2.5">
            <input
              type="text"
              value={rawRequest}
              onChange={(e) => setRawRequest(e.target.value)}
              placeholder={
                isHealth
                  ? 'e.g. "I want to declare smoking on my health policy"'
                  : 'e.g. "i want to change the name transfer of this vehicle" or "ncb is incorrect 25% but I took a claim"'
              }
              className="flex-1 bg-[#F5F6F8] border border-[#E2E8F0] rounded-xl px-4 py-2.5 text-sm text-[#0F172A] outline-none focus:border-[#004299]"
            />
            <button
              type="submit"
              disabled={classifying || !rawRequest.trim()}
              className="px-5 py-2.5 rounded-xl bg-[#004299] text-white text-sm font-semibold hover:bg-[#002E6E] disabled:opacity-50 transition"
            >
              {classifying ? "Analysing..." : "Continue"}
            </button>
          </form>

          {/* Dropdown Fallback when Gemini returns unsupported */}
          {showDropdown && (
            <div className="bg-[#F8FAFC] border border-[#00BAF2]/40 rounded-xl p-4 space-y-3">
              <div className="flex items-center justify-between">
                <p className="text-sm font-semibold text-[#0F172A]">
                  Couldn&apos;t auto-match that request. Select an endorsement from the dropdown:
                </p>
                <ChevronDown className="w-4 h-4 text-[#004299]" />
              </div>
              <select
                value={category}
                onChange={(e) => handleDropdownSelect(e.target.value)}
                className="w-full bg-white border border-[#CBD5E1] rounded-xl px-3.5 py-2.5 text-sm font-semibold text-[#0F172A] outline-none focus:border-[#004299]"
              >
                <option value="">-- Choose an Endorsement Category --</option>
                {dropdownOptions.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.label} — {opt.description}
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Scenario A: Motor Name Correction */}
          {category === "name_correction" && (
            <form
              onSubmit={handleSubmitNameCorrection}
              className="bg-[#F5F6F8] border border-[#E2E8F0] rounded-xl p-4 space-y-3"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-[#004299]">
                  Category: Name Correction
                </span>
              </div>
              <p className="text-sm text-[#334155]">
                Please enter the <strong>updated name</strong> as per your RC / KYC:
              </p>
              <div className="flex flex-col sm:flex-row gap-2.5">
                <input
                  type="text"
                  value={updatedName}
                  onChange={(e) => setUpdatedName(e.target.value)}
                  placeholder="Enter updated full name"
                  required
                  className="flex-1 bg-white border border-[#E2E8F0] rounded-xl px-4 py-2.5 text-sm text-[#0F172A] outline-none focus:border-[#004299]"
                />
                <button
                  type="submit"
                  disabled={submitting || !updatedName.trim()}
                  className="px-5 py-2.5 rounded-xl bg-[#004299] text-white text-sm font-semibold hover:bg-[#002E6E] disabled:opacity-50 transition"
                >
                  {submitting ? "Processing..." : "Process Name Correction"}
                </button>
              </div>
            </form>
          )}

          {/* Scenario C: Health Declare Smoking */}
          {category === "declare_smoking" && (
            <form
              onSubmit={handleSubmitSmoking}
              className="bg-[#F5F6F8] border border-[#E2E8F0] rounded-xl p-4 space-y-3"
            >
              <span className="text-xs font-bold uppercase tracking-wider text-[#004299]">
                Category: Declare Smoking
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[#334155] mb-1">
                    How much do you smoke?
                  </label>
                  <input
                    type="text"
                    value={smokingQty}
                    onChange={(e) => setSmokingQty(e.target.value)}
                    placeholder="e.g. 3 cigarettes a day"
                    required
                    className="w-full bg-white border border-[#E2E8F0] rounded-xl px-3.5 py-2.5 text-sm text-[#0F172A] outline-none focus:border-[#004299]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#334155] mb-1">
                    Duration of smoking
                  </label>
                  <input
                    type="text"
                    value={smokingDuration}
                    onChange={(e) => setSmokingDuration(e.target.value)}
                    placeholder="e.g. 2 years"
                    required
                    className="w-full bg-white border border-[#E2E8F0] rounded-xl px-3.5 py-2.5 text-sm text-[#0F172A] outline-none focus:border-[#004299]"
                  />
                </div>
              </div>
              <button
                type="submit"
                disabled={submitting || !smokingQty.trim() || !smokingDuration.trim()}
                className="px-5 py-2.5 rounded-xl bg-[#004299] text-white text-sm font-semibold hover:bg-[#002E6E] disabled:opacity-50 transition"
              >
                {submitting ? "Processing..." : "Submit Declaration"}
              </button>
            </form>
          )}
        </section>
      )}

      {/* Step 3: Active Endorsement Result / NCB Recovery Payment */}
      {activeEndorsement &&
        (activeEndorsement.category === "ncb_recovery" &&
        activeEndorsement.details?.payment_status !== "Paid" ? (
          <section className="bg-white rounded-2xl border border-[#EAECEF] p-5 shadow-[0_2px_8px_rgba(0,46,110,0.04)] space-y-4">
            <div className="space-y-4">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <span className="text-xs font-bold uppercase tracking-wider text-amber-600">
                    NCB Recovery Required • {activeEndorsement.endorsement_id}
                  </span>
                  <h3 className="text-lg font-bold text-[#0F172A] mt-0.5">
                    Premium Increase: ₹{NCB_RECOVERY_AMOUNT.toLocaleString("en-IN")}
                  </h3>
                  <p className="text-sm text-[#475569] mt-1">
                    Since a claim was taken, there has to be an NCB Recovery. Your premium will
                    increase by <strong>₹{NCB_RECOVERY_AMOUNT.toLocaleString("en-IN")}</strong>,
                    which you need to pay to complete this endorsement.
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <a
                  href={PAYMENT_GATEWAY_URL}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#004299] text-white text-sm font-semibold hover:bg-[#002E6E] transition"
                >
                  <span>Pay Now (Gateway)</span>
                  <ExternalLink className="w-4 h-4" />
                </a>

                <button
                  onClick={() => setShowPaytmModal(true)}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#00BAF2] text-white text-sm font-semibold hover:bg-[#0099CC] transition"
                >
                  <Wallet className="w-4 h-4" />
                  <span>Pay on Paytm (Mock UI)</span>
                </button>
              </div>
            </div>
          </section>
        ) : (
          <EndorsementSuccessCard
            endorsement={activeEndorsement}
            ncbRecoveryAmount={NCB_RECOVERY_AMOUNT}
            onReset={resetFlow}
          />
        ))}

      {/* Recent Endorsements */}
      <section className="bg-white rounded-2xl border border-[#EAECEF] p-5 shadow-[0_2px_8px_rgba(0,46,110,0.04)] space-y-3">
        <h2 className="text-base font-bold text-[#0F172A]">Recent Endorsements</h2>
        {recentEndorsements.length === 0 ? (
          <p className="text-sm text-[#64748B]">No endorsement requests yet for {mobile}.</p>
        ) : (
          <div className="divide-y divide-[#EAECEF]">
            {recentEndorsements.map((item) => (
              <div key={item.endorsement_id} className="py-3 flex items-center justify-between gap-4">
                <div>
                  <p className="text-sm font-bold text-[#0F172A]">
                    {item.endorsement_id} •{" "}
                    <span className="text-[#004299] uppercase text-xs">{item.category}</span>
                  </p>
                  <p className="text-xs text-[#64748B]">
                    {item.insurer_name} • {item.policy_number}
                  </p>
                </div>
                <span
                  className={`text-xs font-semibold px-3 py-1 rounded-full ${
                    item.status === "Initiated"
                      ? "bg-green-100 text-green-700"
                      : "bg-amber-100 text-amber-700"
                  }`}
                >
                  {item.status}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Mock Paytm Payment UI Modal */}
      {showPaytmModal && activeEndorsement && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full overflow-hidden shadow-2xl border border-[#EAECEF]">
            {/* Paytm Blue Top Bar */}
            <div className="bg-[#002E6E] text-white px-5 py-4 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="text-lg font-extrabold tracking-tight">
                  pay<span className="text-[#00BAF2]">tm</span>
                </span>
                <span className="text-xs bg-white/15 px-2 py-0.5 rounded-full">
                  Secure Checkout
                </span>
              </div>
              <button
                onClick={() => setShowPaytmModal(false)}
                className="text-white/80 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Order Summary */}
            <div className="bg-[#F5F8FD] px-5 py-3.5 border-b border-[#EAECEF] flex items-center justify-between">
              <div>
                <p className="text-xs text-[#64748B]">Paytm Insurance • NCB Recovery</p>
                <p className="text-sm font-bold text-[#0F172A]">
                  {activeEndorsement.policy_number}
                </p>
              </div>
              <div className="text-right">
                <p className="text-xs text-[#64748B]">Amount Payable</p>
                <p className="text-lg font-extrabold text-[#002E6E]">
                  ₹{NCB_RECOVERY_AMOUNT.toLocaleString("en-IN")}
                </p>
              </div>
            </div>

            {/* Payment Options */}
            <div className="p-5 space-y-3">
              <p className="text-xs font-bold uppercase tracking-wider text-[#64748B]">
                Select Payment Method
              </p>

              <button
                onClick={() => setPaytmMethod("upi")}
                className={`w-full flex items-center gap-3 p-3.5 rounded-xl border text-left transition ${
                  paytmMethod === "upi"
                    ? "border-[#00BAF2] bg-[#00BAF2]/5"
                    : "border-[#E2E8F0]"
                }`}
              >
                <Smartphone className="w-5 h-5 text-[#004299]" />
                <div>
                  <p className="text-sm font-bold text-[#0F172A]">Paytm UPI</p>
                  <p className="text-xs text-[#64748B]">Instant bank transfer via @paytm</p>
                </div>
              </button>

              <button
                onClick={() => setPaytmMethod("wallet")}
                className={`w-full flex items-center gap-3 p-3.5 rounded-xl border text-left transition ${
                  paytmMethod === "wallet"
                    ? "border-[#00BAF2] bg-[#00BAF2]/5"
                    : "border-[#E2E8F0]"
                }`}
              >
                <Wallet className="w-5 h-5 text-[#00BAF2]" />
                <div>
                  <p className="text-sm font-bold text-[#0F172A]">Paytm Wallet</p>
                  <p className="text-xs text-[#64748B]">Balance: ₹12,450.00</p>
                </div>
              </button>

              <button
                onClick={() => setPaytmMethod("card")}
                className={`w-full flex items-center gap-3 p-3.5 rounded-xl border text-left transition ${
                  paytmMethod === "card"
                    ? "border-[#00BAF2] bg-[#00BAF2]/5"
                    : "border-[#E2E8F0]"
                }`}
              >
                <CreditCard className="w-5 h-5 text-[#004299]" />
                <div>
                  <p className="text-sm font-bold text-[#0F172A]">Debit / Credit Card</p>
                  <p className="text-xs text-[#64748B]">Visa, Mastercard, RuPay</p>
                </div>
              </button>

              <button
                onClick={handleMockPaytmConfirm}
                disabled={paying}
                className="w-full mt-2 py-3 rounded-xl bg-[#00BAF2] hover:bg-[#0099CC] text-white font-bold text-sm transition disabled:opacity-60"
              >
                {paying
                  ? "Processing Paytm Payment..."
                  : `Pay ₹${NCB_RECOVERY_AMOUNT.toLocaleString("en-IN")} Securely`}
              </button>

              <p className="flex items-center justify-center gap-1.5 text-[11px] text-[#64748B] pt-1">
                <ShieldCheck className="w-3.5 h-3.5 text-[#16A34A]" />
                100% Secure Mock Paytm Checkout
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

"use client";

import { useEffect, useState } from "react";
import {
  IndianRupee,
  TrendingUp,
  FileText,
  UploadCloud,
  CheckCircle2,
  Clock,
  Search,
  BadgeCheck,
  Briefcase,
  Sparkles,
  Code2,
  ExternalLink,
} from "lucide-react";
import {
  PospBookingsResponse,
  PospBookingRecord,
  fetchPospBookings,
  createPospBooking,
  settlePospBooking,
} from "@/lib/api";

export default function ExistingPospPage() {
  const [data, setData] = useState<PospBookingsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Book policy form
  const [customerName, setCustomerName] = useState("");
  const [insurer, setInsurer] = useState("ICICI Lombard");
  const [lob, setLob] = useState("Motor (Private Car)");
  const [vehicleOrPlan, setVehicleOrPlan] = useState("");
  const [grossPremium, setGrossPremium] = useState("22500");
  const [policyFile, setPolicyFile] = useState("policy_copy.pdf");
  const [preloadedJson, setPreloadedJson] = useState<Record<string, unknown> | null>(null);
  const [booking, setBooking] = useState(false);
  const [justBooked, setJustBooked] = useState<PospBookingRecord | null>(null);

  // Check payout lookup
  const [payoutQuery, setPayoutQuery] = useState("");

  async function loadBookings() {
    setLoading(true);
    setError("");
    try {
      const res = await fetchPospBookings("PTM-POSP-1042");
      setData(res);
    } catch {
      setError("Could not reach FastAPI backend on port 8000.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadBookings();
  }, []);

  function handlePreloadDummyDocument() {
    const sampleJson = {
      policy_number: "ICICI-MOT-9928410",
      customer_name: "Sneha Joshi",
      insurer: "ICICI Lombard",
      lob: "Motor (Private Car)",
      vehicle_or_plan: "Maruti Suzuki Brezza ZXi+ • MH02FR8821",
      gross_premium: 22500,
      net_premium: 19068,
      gst_amount: 3432,
      payin_pct: 18.0,
      payout_pct: 15.0,
      expected_payout: 2860,
      policy_filename: "ICICI_Brezza_Policy_2026.pdf",
    };
    setCustomerName(sampleJson.customer_name);
    setInsurer(sampleJson.insurer);
    setLob(sampleJson.lob);
    setVehicleOrPlan(sampleJson.vehicle_or_plan);
    setGrossPremium(String(sampleJson.gross_premium));
    setPolicyFile(sampleJson.policy_filename);
    setPreloadedJson(sampleJson);
  }

  async function handleBookPolicy(e: React.FormEvent) {
    e.preventDefault();
    if (!customerName.trim() || !vehicleOrPlan.trim() || !grossPremium) return;
    setBooking(true);
    setError("");
    try {
      const created = await createPospBooking({
        posp_code: "PTM-POSP-1042",
        customer_name: customerName.trim(),
        insurer,
        lob,
        vehicle_or_plan: vehicleOrPlan.trim(),
        gross_premium: Number(grossPremium),
        policy_filename: policyFile || "policy_copy.pdf",
      });
      setJustBooked(created);
      setCustomerName("");
      setVehicleOrPlan("");
      await loadBookings();
    } catch {
      setError("Failed to book policy for commissioning.");
    } finally {
      setBooking(false);
    }
  }

  async function handleSettle(bookingId: string) {
    try {
      await settlePospBooking(bookingId);
      await loadBookings();
    } catch {
      setError("Failed to settle payout.");
    }
  }

  const filteredBookings = (data?.bookings || []).filter((b) => {
    const q = payoutQuery.trim().toLowerCase();
    if (!q) return true;
    return (
      b.policy_number.toLowerCase().includes(q) ||
      b.customer_name.toLowerCase().includes(q) ||
      b.insurer.toLowerCase().includes(q) ||
      b.booking_id.toLowerCase().includes(q)
    );
  });

  const summary = data?.summary;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-white rounded-2xl border border-[#EAECEF] p-5 shadow-[0_2px_8px_rgba(0,46,110,0.04)] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <p className="text-xs font-semibold text-[#00BAF2] uppercase tracking-wider">
            B2B Existing POSP Desk • {data?.posp_code || "PTM-POSP-1042"}
          </p>
          <h1 className="text-xl sm:text-2xl font-bold text-[#0F172A]">
            {data?.posp_name || "Vikramaditya Mehta"} — Business &amp; Payouts
          </h1>
          <p className="text-xs text-[#64748B] mt-0.5">
            Book policies for commissioning, check per-policy payouts, and track monthly earnings.
          </p>
        </div>

        <span className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[#DCFCE7] text-[#15803D] text-xs font-bold self-start">
          <BadgeCheck className="w-4 h-4" />
          Verified Paytm POSP
        </span>
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 text-red-700 text-sm rounded-xl px-4 py-3">
          {error}
        </div>
      )}

      {/* Use Case 3: Total Business This Month & Total Earnings */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl border border-[#EAECEF] p-4 shadow-[0_2px_8px_rgba(0,46,110,0.04)]">
          <div className="flex items-center justify-between text-[#64748B]">
            <span className="text-xs font-semibold">Total Business (Dec)</span>
            <Briefcase className="w-4 h-4 text-[#004299]" />
          </div>
          <p className="text-2xl font-extrabold text-[#0F172A] mt-2">
            ₹{(summary?.total_business_month ?? 0).toLocaleString("en-IN")}
          </p>
          <p className="text-xs text-[#64748B] mt-1">
            {summary?.policies_count ?? 0} policies booked this month
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-[#EAECEF] p-4 shadow-[0_2px_8px_rgba(0,46,110,0.04)]">
          <div className="flex items-center justify-between text-[#64748B]">
            <span className="text-xs font-semibold">Total Earnings (Dec)</span>
            <TrendingUp className="w-4 h-4 text-[#00BAF2]" />
          </div>
          <p className="text-2xl font-extrabold text-[#004299] mt-2">
            ₹{(summary?.total_earnings ?? 0).toLocaleString("en-IN")}
          </p>
          <p className="text-xs text-[#64748B] mt-1">Gross commission earned</p>
        </div>

        <div className="bg-white rounded-2xl border border-[#EAECEF] p-4 shadow-[0_2px_8px_rgba(0,46,110,0.04)]">
          <div className="flex items-center justify-between text-[#64748B]">
            <span className="text-xs font-semibold">Payout Received</span>
            <CheckCircle2 className="w-4 h-4 text-[#16A34A]" />
          </div>
          <p className="text-2xl font-extrabold text-[#16A34A] mt-2">
            ₹{(summary?.paid_earnings ?? 0).toLocaleString("en-IN")}
          </p>
          <p className="text-xs text-[#64748B] mt-1">Credited to bank via Paytm</p>
        </div>

        <div className="bg-white rounded-2xl border border-[#EAECEF] p-4 shadow-[0_2px_8px_rgba(0,46,110,0.04)]">
          <div className="flex items-center justify-between text-[#64748B]">
            <span className="text-xs font-semibold">Pending Settlement</span>
            <Clock className="w-4 h-4 text-amber-500" />
          </div>
          <p className="text-2xl font-extrabold text-amber-600 mt-2">
            ₹{(summary?.pending_earnings ?? 0).toLocaleString("en-IN")}
          </p>
          <p className="text-xs text-[#64748B] mt-1">Scheduled T+2 payout</p>
        </div>
      </section>

      {/* Use Case 1: Book Policy for Commissioning */}
      <section className="bg-white rounded-2xl border border-[#EAECEF] p-5 shadow-[0_2px_8px_rgba(0,46,110,0.04)] space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <UploadCloud className="w-5 h-5 text-[#004299]" />
            <h2 className="text-base font-bold text-[#0F172A]">
              1. Book Policy for Commissioning
            </h2>
          </div>
          <button
            type="button"
            onClick={handlePreloadDummyDocument}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#EBF8FE] hover:bg-[#D6F0FC] text-[#004299] text-xs font-bold border border-[#00BAF2]/40 transition self-start"
          >
            <Sparkles className="w-3.5 h-3.5 text-[#00BAF2]" />
            <span>Use Dummy Document (Preload Policy JSON)</span>
          </button>
        </div>

        {preloadedJson && (
          <div className="rounded-xl border border-[#004299]/20 bg-[#0F172A] text-[#E2E8F0] p-3.5 space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="inline-flex items-center gap-1.5 font-semibold text-[#38BDF8]">
                <Code2 className="w-3.5 h-3.5" />
                AI-Extracted Policy JSON (Preloaded from Dummy Document)
              </span>
              <button
                type="button"
                onClick={() => setPreloadedJson(null)}
                className="text-slate-400 hover:text-white"
              >
                Hide
              </button>
            </div>
            <pre className="text-[11px] font-mono overflow-x-auto leading-relaxed">
              {JSON.stringify(preloadedJson, null, 2)}
            </pre>
          </div>
        )}

        {justBooked && (
          <div className="bg-[#F0FDF4] border border-[#16A34A]/30 rounded-xl p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="text-sm text-[#0F172A]">
              Booked <strong>{justBooked.policy_number}</strong> ({justBooked.customer_name}) •
              Your Payout:{" "}
              <strong className="text-[#16A34A]">
                ₹{justBooked.payout_amount.toLocaleString("en-IN")} ({justBooked.payout_pct}%)
              </strong>
            </div>
            <button
              onClick={() => setJustBooked(null)}
              className="text-xs font-semibold text-[#004299] hover:underline self-start"
            >
              Dismiss
            </button>
          </div>
        )}

        <form onSubmit={handleBookPolicy} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          <div>
            <label className="block text-xs font-semibold text-[#334155] mb-1">
              Customer Name
            </label>
            <input
              type="text"
              required
              value={customerName}
              onChange={(e) => setCustomerName(e.target.value)}
              placeholder="e.g. Sneha Joshi"
              className="w-full bg-[#F5F6F8] border border-[#E2E8F0] rounded-xl px-3.5 py-2.5 text-sm text-[#0F172A] outline-none focus:border-[#004299]"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#334155] mb-1">Insurer</label>
            <select
              value={insurer}
              onChange={(e) => setInsurer(e.target.value)}
              className="w-full bg-[#F5F6F8] border border-[#E2E8F0] rounded-xl px-3.5 py-2.5 text-sm text-[#0F172A] outline-none focus:border-[#004299]"
            >
              <option>ICICI Lombard</option>
              <option>National Insurance</option>
              <option>HDFC ERGO</option>
              <option>Bajaj Allianz</option>
              <option>Tata AIG</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#334155] mb-1">
              Line of Business
            </label>
            <select
              value={lob}
              onChange={(e) => setLob(e.target.value)}
              className="w-full bg-[#F5F6F8] border border-[#E2E8F0] rounded-xl px-3.5 py-2.5 text-sm text-[#0F172A] outline-none focus:border-[#004299]"
            >
              <option>Motor (Private Car)</option>
              <option>Motor (Two Wheeler)</option>
              <option>Health</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#334155] mb-1">
              Vehicle / Plan Details
            </label>
            <input
              type="text"
              required
              value={vehicleOrPlan}
              onChange={(e) => setVehicleOrPlan(e.target.value)}
              placeholder="e.g. Maruti Brezza • DL08CA1234"
              className="w-full bg-[#F5F6F8] border border-[#E2E8F0] rounded-xl px-3.5 py-2.5 text-sm text-[#0F172A] outline-none focus:border-[#004299]"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#334155] mb-1">
              Gross Premium (₹)
            </label>
            <input
              type="number"
              required
              min={500}
              value={grossPremium}
              onChange={(e) => setGrossPremium(e.target.value)}
              className="w-full bg-[#F5F6F8] border border-[#E2E8F0] rounded-xl px-3.5 py-2.5 text-sm text-[#0F172A] outline-none focus:border-[#004299]"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#334155] mb-1">
              Policy PDF
            </label>
            <label className="cursor-pointer flex items-center justify-between bg-[#F5F6F8] border border-[#E2E8F0] rounded-xl px-3.5 py-2.5 text-sm text-[#334155] hover:border-[#004299]">
              <span className="truncate">{policyFile}</span>
              <span className="text-xs font-bold text-[#004299] ml-2">Upload</span>
              <input
                type="file"
                accept=".pdf"
                className="hidden"
                onChange={(e) => {
                  if (e.target.files?.[0]) setPolicyFile(e.target.files[0].name);
                }}
              />
            </label>
          </div>

          <div className="sm:col-span-2 lg:col-span-3 flex items-center justify-between pt-1">
            <p className="text-xs text-[#64748B]">
              Estimated Payout:{" "}
              <strong className="text-[#004299]">
                ₹
                {Math.round(
                  (Number(grossPremium || 0) / 1.18) *
                    (lob.toLowerCase().includes("health") ? 0.17 : 0.15)
                ).toLocaleString("en-IN")}
              </strong>{" "}
              ({lob.toLowerCase().includes("health") ? "17%" : "15%"} of Net Premium)
            </p>
            <button
              type="submit"
              disabled={booking}
              className="px-5 py-2.5 rounded-xl bg-[#004299] hover:bg-[#002E6E] text-white text-sm font-semibold disabled:opacity-50 transition"
            >
              {booking ? "Booking Policy..." : "Book Policy & Lock Payout"}
            </button>
          </div>
        </form>
      </section>

      {/* Use Case 2: Check Payout Received for Policy */}
      <section className="bg-white rounded-2xl border border-[#EAECEF] p-5 shadow-[0_2px_8px_rgba(0,46,110,0.04)] space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <IndianRupee className="w-5 h-5 text-[#16A34A]" />
            <h2 className="text-base font-bold text-[#0F172A]">
              2. Check Payout Received per Policy
            </h2>
          </div>

          <div className="flex items-center bg-[#F5F6F8] border border-[#E2E8F0] rounded-full px-3.5 py-1.5">
            <Search className="w-4 h-4 text-[#004299] mr-2" />
            <input
              type="text"
              value={payoutQuery}
              onChange={(e) => setPayoutQuery(e.target.value)}
              placeholder="Search policy no / customer..."
              className="bg-transparent text-xs sm:text-sm text-[#0F172A] outline-none w-48"
            />
          </div>
        </div>

        {loading ? (
          <p className="text-sm text-[#64748B]">Loading policy payouts...</p>
        ) : filteredBookings.length === 0 ? (
          <p className="text-sm text-[#64748B]">No matching booked policies found.</p>
        ) : (
          <div className="divide-y divide-[#EAECEF]">
            {filteredBookings.map((b) => (
              <div
                key={b.booking_id}
                className="py-3.5 flex flex-col md:flex-row md:items-center justify-between gap-3"
              >
                <div className="space-y-0.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <FileText className="w-4 h-4 text-[#004299]" />
                    <span className="text-sm font-bold text-[#0F172A]">{b.policy_number}</span>
                    <span className="text-xs font-semibold text-[#00BAF2]">{b.insurer}</span>
                    <span className="text-[11px] font-mono bg-[#F5F6F8] text-[#475569] px-2 py-0.5 rounded">
                      {b.booking_id}
                    </span>
                  </div>
                  <p className="text-xs text-[#64748B]">
                    {b.customer_name} • {b.lob} • {b.vehicle_or_plan}
                  </p>
                  <p className="text-xs text-[#475569]">
                    Gross: <strong>₹{b.gross_premium.toLocaleString("en-IN")}</strong> • Net:{" "}
                    <strong>₹{b.net_premium.toLocaleString("en-IN")}</strong> • Payin/Payout:{" "}
                    <strong>
                      {b.payin_pct}% / {b.payout_pct}%
                    </strong>{" "}
                    • UTR: <span className="font-mono">{b.utr}</span>
                    {b.policy_url && (
                      <>
                        {" "}
                        •{" "}
                        <a
                          href={b.policy_url}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 font-semibold text-[#004299] hover:underline"
                        >
                          <span>Policy PDF</span>
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      </>
                    )}
                  </p>
                </div>

                <div className="flex items-center gap-3 shrink-0">
                  <div className="text-right">
                    <p className="text-base font-extrabold text-[#16A34A]">
                      ₹{b.payout_amount.toLocaleString("en-IN")}
                    </p>
                    <span
                      className={`inline-block text-[11px] font-bold px-2.5 py-0.5 rounded-full ${
                        b.payout_status === "Paid"
                          ? "bg-[#DCFCE7] text-[#15803D]"
                          : "bg-amber-100 text-amber-800"
                      }`}
                    >
                      {b.payout_status}
                    </span>
                  </div>

                  {b.payout_status !== "Paid" && (
                    <button
                      onClick={() => handleSettle(b.booking_id)}
                      className="px-3 py-1.5 rounded-lg bg-[#00BAF2] hover:bg-[#0099CC] text-white text-xs font-semibold transition"
                    >
                      Mark Paid
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

"use client";

import { useEffect, useState } from "react";
import {
  UploadCloud,
  CheckCircle2,
  FileCheck2,
  MessageCircle,
  ShieldCheck,
  Award,
  Sparkles,
} from "lucide-react";
import {
  PospRecord,
  fetchPosps,
  createPospApplication,
  approvePosp,
} from "@/lib/api";

interface DocSlot {
  key: "aadhaar" | "pan" | "marksheet" | "cheque";
  title: string;
  subtitle: string;
  sampleName: string;
}

const DOC_SLOTS: DocSlot[] = [
  {
    key: "aadhaar",
    title: "Aadhaar Card",
    subtitle: "Front & back PDF or JPG",
    sampleName: "aadhaar_front_back.pdf",
  },
  {
    key: "pan",
    title: "PAN Card",
    subtitle: "Clear photo or e-PAN PDF",
    sampleName: "pan_card.pdf",
  },
  {
    key: "marksheet",
    title: "10th Marksheet",
    subtitle: "IRDAI minimum qualification proof",
    sampleName: "10th_marksheet.pdf",
  },
  {
    key: "cheque",
    title: "Cancelled Cheque",
    subtitle: "For direct commission payouts",
    sampleName: "cancelled_cheque.jpg",
  },
];

export default function NewPospPage() {
  const [uploads, setUploads] = useState<Record<string, string>>({});
  const [declared, setDeclared] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState<PospRecord | null>(null);
  const [posps, setPosps] = useState<PospRecord[]>([]);
  const [error, setError] = useState("");

  async function loadPosps() {
    try {
      const res = await fetchPosps();
      setPosps(res.posps);
    } catch {
      setError("Could not reach FastAPI backend on port 8000.");
    }
  }

  useEffect(() => {
    loadPosps();
  }, []);

  function handleFileChange(key: string, fileList: FileList | null) {
    if (!fileList || fileList.length === 0) return;
    setUploads((prev) => ({ ...prev, [key]: fileList[0].name }));
  }

  function attachSample(slot: DocSlot) {
    setUploads((prev) => ({ ...prev, [slot.key]: slot.sampleName }));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!uploads.aadhaar || !uploads.pan || !uploads.marksheet || !uploads.cheque) {
      setError("Please upload all 4 KYC documents (Aadhaar, PAN, 10th Marksheet, Cancelled Cheque).");
      return;
    }
    setSubmitting(true);
    setError("");
    try {
      const created = await createPospApplication({
        name: "Paytm POSP Applicant (KYC Verified)",
        mobile: "8118895059",
        email: "agent.kyc@paytmposp.in",
        aadhaar_filename: uploads.aadhaar,
        pan_filename: uploads.pan,
        marksheet_filename: uploads.marksheet,
        cheque_filename: uploads.cheque,
      });
      setSubmitted(created);
      await loadPosps();
    } catch {
      setError("Failed to submit POSP application.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleApprove(pospId: string) {
    try {
      await approvePosp(pospId);
      await loadPosps();
    } catch {
      setError("Failed to approve POSP.");
    }
  }

  return (
    <div className="space-y-6">
      {/* Decorative Banner */}
      <div className="bg-gradient-to-r from-[#002E6E] via-[#004299] to-[#0077C8] text-white rounded-2xl p-6 shadow-[0_6px_24px_rgba(0,46,110,0.16)] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1.5">
          <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider bg-white/15 px-3 py-1 rounded-full">
            <Sparkles className="w-3.5 h-3.5 text-[#00BAF2]" />
            <span>Zero Typing • Gemini 3.5 Flash Lite KYC</span>
          </div>
          <h1 className="text-xl sm:text-2xl font-extrabold">
            Become an Insurance Agent Today with Paytm!
          </h1>
          <p className="text-xs sm:text-sm text-white/85">
            Just upload your Aadhaar, PAN, 10th Marksheet &amp; Cancelled Cheque — no forms to type.
          </p>
        </div>

        <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white text-[#002E6E] text-xs font-bold self-start shrink-0">
          <MessageCircle className="w-4 h-4 text-[#16A34A]" />
          <span>WhatsApp B2B → New POSP</span>
        </div>
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 text-red-700 text-sm rounded-xl px-4 py-3">
          {error}
        </div>
      )}

      {submitted ? (
        <section className="bg-gradient-to-br from-[#F0FDF4] via-white to-[#F0F9FF] rounded-2xl border border-[#16A34A]/30 p-6 shadow-sm space-y-3">
          <div className="flex items-center gap-3">
            <CheckCircle2 className="w-7 h-7 text-[#16A34A]" />
            <div>
              <h2 className="text-lg font-extrabold text-[#0F172A]">
                POSP KYC Documents Verified &amp; Submitted!
              </h2>
              <p className="text-xs text-[#475569]">
                Applicant ID: <strong>{submitted.posp_id}</strong> • Draft Code:{" "}
                <strong>{submitted.posp_code}</strong>
              </p>
            </div>
          </div>
          <p className="text-sm text-[#334155]">
            All 4 documents (Aadhaar, PAN, 10th Marksheet, Cancelled Cheque) are attached and queued for
            15-hour IRDAI training &amp; approval.
          </p>
          <button
            onClick={() => {
              setSubmitted(null);
              setUploads({});
            }}
            className="px-4 py-2 rounded-xl bg-[#004299] text-white text-xs font-semibold hover:bg-[#002E6E] transition"
          >
            + Onboard Another POSP
          </button>
        </section>
      ) : (
        <form onSubmit={handleSubmit}>
          {/* 4 KYC Upload Dialogs Only */}
          <section className="bg-white rounded-2xl border border-[#EAECEF] p-5 shadow-[0_2px_8px_rgba(0,46,110,0.04)] space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <UploadCloud className="w-5 h-5 text-[#00BAF2]" />
                <h2 className="text-base font-bold text-[#0F172A]">
                  Upload 4 KYC Documents (No Typing Required)
                </h2>
              </div>
              <span className="text-xs font-semibold text-[#004299]">
                {Object.keys(uploads).length} / 4 Uploaded
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {DOC_SLOTS.map((slot) => {
                const fileName = uploads[slot.key];
                return (
                  <div
                    key={slot.key}
                    className={`rounded-xl border-2 border-dashed p-4 transition ${
                      fileName
                        ? "border-[#16A34A]/50 bg-[#F0FDF4]/60"
                        : "border-[#CBD5E1] bg-[#F8FAFC] hover:border-[#004299]"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-sm font-bold text-[#0F172A]">{slot.title}</p>
                        <p className="text-xs text-[#64748B]">{slot.subtitle}</p>
                      </div>
                      {fileName && (
                        <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[#15803D] bg-[#DCFCE7] px-2 py-0.5 rounded-full">
                          <FileCheck2 className="w-3 h-3" />
                          Ready
                        </span>
                      )}
                    </div>

                    {fileName ? (
                      <p className="mt-2.5 text-xs font-mono text-[#004299] truncate">
                        {fileName}
                      </p>
                    ) : (
                      <p className="mt-2.5 text-xs text-[#64748B]">No file selected yet</p>
                    )}

                    <div className="mt-3 flex flex-wrap items-center gap-2">
                      <label className="cursor-pointer inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#004299] text-white text-xs font-semibold hover:bg-[#002E6E] transition">
                        <UploadCloud className="w-3.5 h-3.5" />
                        <span>{fileName ? "Replace File" : "Choose File"}</span>
                        <input
                          type="file"
                          accept=".pdf,.jpg,.jpeg,.png"
                          className="hidden"
                          onChange={(e) => handleFileChange(slot.key, e.target.files)}
                        />
                      </label>

                      {!fileName && (
                        <button
                          type="button"
                          onClick={() => attachSample(slot)}
                          className="px-2.5 py-1.5 rounded-lg border border-[#CBD5E1] bg-white text-[11px] font-semibold text-[#334155] hover:bg-[#F1F5F9] transition"
                        >
                          Use Mock File
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            <label className="flex items-start gap-2.5 pt-2 text-xs text-[#334155] cursor-pointer">
              <input
                type="checkbox"
                checked={declared}
                onChange={(e) => setDeclared(e.target.checked)}
                required
                className="mt-0.5 accent-[#004299]"
              />
              <span>
                I confirm I am 18+ years old, have passed 10th standard, and am not currently
                registered as a POSP with another insurer or intermediary.
              </span>
            </label>

            <button
              type="submit"
              disabled={submitting}
              className="w-full sm:w-auto px-6 py-2.5 rounded-xl bg-[#004299] hover:bg-[#002E6E] text-white text-sm font-semibold disabled:opacity-50 transition"
            >
              {submitting ? "Verifying & Submitting..." : "Submit KYC Documents"}
            </button>
          </section>
        </form>
      )}

      {/* POSP Onboarding Queue */}
      <section className="bg-white rounded-2xl border border-[#EAECEF] p-5 shadow-[0_2px_8px_rgba(0,46,110,0.04)] space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Award className="w-5 h-5 text-[#004299]" />
            <h2 className="text-base font-bold text-[#0F172A]">POSP Onboarding Queue</h2>
          </div>
          <span className="text-xs font-semibold text-[#64748B]">{posps.length} Partners</span>
        </div>

        <div className="divide-y divide-[#EAECEF]">
          {posps.map((p) => (
            <div
              key={p.posp_id}
              className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            >
              <div>
                <div className="flex items-center gap-2">
                  <p className="text-sm font-bold text-[#0F172A]">{p.name}</p>
                  <span className="text-[11px] font-mono bg-[#F5F6F8] text-[#004299] px-2 py-0.5 rounded">
                    {p.posp_code}
                  </span>
                </div>
                <p className="text-xs text-[#64748B] mt-0.5">
                  {p.mobile} • {p.email} • {p.training_status}
                </p>
              </div>

              <div className="flex items-center gap-2">
                <span
                  className={`inline-flex items-center gap-1 text-xs font-semibold px-3 py-1 rounded-full ${
                    p.status === "Approved"
                      ? "bg-[#DCFCE7] text-[#15803D]"
                      : "bg-amber-100 text-amber-800"
                  }`}
                >
                  <ShieldCheck className="w-3.5 h-3.5" />
                  {p.status}
                </span>

                {p.status !== "Approved" && (
                  <button
                    onClick={() => handleApprove(p.posp_id)}
                    className="px-3 py-1.5 rounded-lg bg-[#00BAF2] hover:bg-[#0099CC] text-white text-xs font-semibold transition"
                  >
                    Approve POSP
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

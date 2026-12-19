"use client";

import { useState } from "react";
import Link from "next/link";
import {
  Car,
  FileCheck2,
  UserPlus,
  UploadCloud,
  Globe,
  ArrowRight,
  MessageCircle,
  HeartPulse,
} from "lucide-react";

const LANGUAGES = [
  "English",
  "हिन्दी (Hindi)",
  "বাংলা (Bengali)",
  "मराठी (Marathi)",
  "తెలుగు (Telugu)",
  "தமிழ் (Tamil)",
  "ગુજરાતી (Gujarati)",
  "ಕನ್ನಡ (Kannada)",
  "മലയാളം (Malayalam)",
  "ਪੰਜਾਬੀ (Punjabi)",
];

export default function HomePage() {
  const [selectedLang, setSelectedLang] = useState("English");
  const [activeJourney, setActiveJourney] = useState<"ALL" | "B2C" | "B2B">("ALL");

  return (
    <div className="space-y-5">
      {/* Paytm-style Search / Language Bar */}
      <div className="bg-white rounded-2xl border border-[#EAECEF] p-4 shadow-[0_2px_8px_rgba(0,46,110,0.04)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <p className="text-xs font-semibold text-[#00BAF2] uppercase tracking-wider">
            2-Way WhatsApp &amp; Web Service
          </p>
          <h1 className="text-xl sm:text-2xl font-bold text-[#0F172A]">
            Hey! Which flow are you looking for?
          </h1>
        </div>

        <div className="flex items-center gap-2 bg-[#F5F6F8] border border-[#E2E8F0] rounded-full px-3.5 py-2">
          <Globe className="w-4 h-4 text-[#004299]" />
          <select
            value={selectedLang}
            onChange={(e) => setSelectedLang(e.target.value)}
            className="bg-transparent text-sm font-semibold text-[#0F172A] outline-none pr-1"
          >
            {LANGUAGES.map((l) => (
              <option key={l} value={l}>
                {l}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Paytm Filter Pills (matching All / Motor pills) */}
      <div className="flex items-center gap-2">
        {(["ALL", "B2C", "B2B"] as const).map((tab) => (
          <button
            key={tab}
            onClick={() => setActiveJourney(tab)}
            className={`px-5 py-1.5 rounded-full text-sm font-semibold transition ${
              activeJourney === tab
                ? "bg-[#004299] text-white"
                : "bg-white border border-[#E2E8F0] text-[#334155] hover:bg-[#F5F6F8]"
            }`}
          >
            {tab === "ALL" ? "All Flows" : tab === "B2C" ? "B2C Customer" : "B2B POSP"}
          </button>
        ))}
      </div>

      {/* Paytm App Quick-Action Card (matching UPI Money Transfer circular icon grid) */}
      <section className="bg-white rounded-2xl border border-[#EAECEF] p-5 shadow-[0_2px_8px_rgba(0,46,110,0.04)] space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold text-[#0F172A]">
            Paytm Insurance Quick Actions
          </h2>
          <span className="text-xs font-semibold text-[#004299]">
            Select a Journey →
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-center">
          <Link
            href={`/claims?lang=${encodeURIComponent(selectedLang)}`}
            className="group flex flex-col items-center gap-2.5 p-3 rounded-xl hover:bg-[#F5F6F8] transition"
          >
            <div className="w-14 h-14 rounded-full bg-[#004299] group-hover:bg-[#002E6E] flex items-center justify-center text-white shadow-sm transition">
              <Car className="w-6 h-6" />
            </div>
            <div>
              <p className="text-sm font-semibold text-[#0F172A]">B2C Claims</p>
              <p className="text-[11px] text-[#16A34A] font-semibold">Live</p>
            </div>
          </Link>

          <Link
            href={`/endorsements?lang=${encodeURIComponent(selectedLang)}`}
            className="group flex flex-col items-center gap-2.5 p-3 rounded-xl hover:bg-[#F5F6F8] transition"
          >
            <div className="w-14 h-14 rounded-full bg-[#004299] group-hover:bg-[#002E6E] flex items-center justify-center text-white shadow-sm transition">
              <FileCheck2 className="w-6 h-6" />
            </div>
            <div>
              <p className="text-sm font-semibold text-[#0F172A]">Endorsements</p>
              <p className="text-[11px] text-[#16A34A] font-semibold">Live</p>
            </div>
          </Link>

          <Link
            href="/posp/new"
            className="group flex flex-col items-center gap-2.5 p-3 rounded-xl hover:bg-[#F5F6F8] transition"
          >
            <div className="w-14 h-14 rounded-full bg-[#00BAF2] group-hover:bg-[#0099CC] flex items-center justify-center text-white shadow-sm transition">
              <UserPlus className="w-6 h-6" />
            </div>
            <div>
              <p className="text-sm font-semibold text-[#0F172A]">New POSP</p>
              <p className="text-[11px] text-[#16A34A] font-semibold">Live</p>
            </div>
          </Link>

          <Link
            href="/posp/existing"
            className="group flex flex-col items-center gap-2.5 p-3 rounded-xl hover:bg-[#F5F6F8] transition"
          >
            <div className="w-14 h-14 rounded-full bg-[#00BAF2] group-hover:bg-[#0099CC] flex items-center justify-center text-white shadow-sm transition">
              <UploadCloud className="w-6 h-6" />
            </div>
            <div>
              <p className="text-sm font-semibold text-[#0F172A]">Old POSP</p>
              <p className="text-[11px] text-[#16A34A] font-semibold">Live</p>
            </div>
          </Link>
        </div>
      </section>

      {/* Detailed Journey Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {(activeJourney === "ALL" || activeJourney === "B2C") && (
          <Link
            href={`/claims?lang=${encodeURIComponent(selectedLang)}`}
            className="group bg-white rounded-2xl border border-[#EAECEF] p-5 hover:border-[#004299] transition flex flex-col justify-between gap-4 shadow-[0_2px_8px_rgba(0,46,110,0.03)]"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-xl bg-[#EBF8FE] flex items-center justify-center">
                  <HeartPulse className="w-5 h-5 text-[#004299]" />
                </div>
                <div>
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-[#00BAF2]">
                    B2C • Motor &amp; Health
                  </span>
                  <h3 className="text-base font-bold text-[#0F172A]">
                    Initiate Cashless Claim
                  </h3>
                </div>
              </div>
              <span className="px-2.5 py-0.5 rounded-full bg-[#DCFCE7] text-[#16A34A] text-xs font-semibold">
                Live
              </span>
            </div>

            <p className="text-sm text-[#64748B]">
              Pick your active policy, share location for nearest cashless garages or hospitals with Google Maps links, and get your policy copy instantly.
            </p>

            <div className="inline-flex items-center justify-center w-full py-2.5 rounded-full bg-[#004299] group-hover:bg-[#002E6E] text-white text-sm font-semibold gap-2 transition">
              <span>Explore Claims Flow</span>
              <ArrowRight className="w-4 h-4" />
            </div>
          </Link>
        )}

        {(activeJourney === "ALL" || activeJourney === "B2B") && (
          <div className="bg-white rounded-2xl border border-[#EAECEF] p-5 flex flex-col justify-between gap-4 shadow-[0_2px_8px_rgba(0,46,110,0.03)]">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-xl bg-[#EBF8FE] flex items-center justify-center">
                  <UploadCloud className="w-5 h-5 text-[#004299]" />
                </div>
                <div>
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-[#004299]">
                    B2B • New Line of Business
                  </span>
                  <h3 className="text-base font-bold text-[#0F172A]">
                    POSP Partner &amp; Policy Finance
                  </h3>
                </div>
              </div>
              <span className="px-2.5 py-0.5 rounded-full bg-[#DCFCE7] text-[#16A34A] text-xs font-semibold">
                Live
              </span>
            </div>

            <p className="text-sm text-[#64748B]">
              Onboard New POSPs (Aadhaar, PAN, 10th Marksheet, Cancelled Cheque) and let Existing POSPs book policies, check payouts &amp; monthly earnings.
            </p>

            <div className="grid grid-cols-2 gap-2.5">
              <Link
                href="/posp/new"
                className="inline-flex items-center justify-center py-2.5 rounded-full bg-[#00BAF2] hover:bg-[#0099CC] text-white text-xs sm:text-sm font-semibold transition"
              >
                New POSP
              </Link>
              <Link
                href="/posp/existing"
                className="inline-flex items-center justify-center py-2.5 rounded-full bg-[#004299] hover:bg-[#002E6E] text-white text-xs sm:text-sm font-semibold transition"
              >
                Old POSP Desk
              </Link>
            </div>

            <div className="flex items-center gap-2 text-xs font-medium text-[#64748B] pt-2 border-t border-[#F5F6F8]">
              <MessageCircle className="w-4 h-4 text-[#16A34A]" />
              <span>Synced with WhatsApp Business number</span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

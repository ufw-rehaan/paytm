"use client";

import { useEffect, useRef } from "react";
import gsap from "gsap";
import { Building2, FileCheck2, ShieldCheck, Plus } from "lucide-react";
import { EndorsementRecord } from "@/lib/api";

interface EndorsementSuccessCardProps {
  endorsement: EndorsementRecord;
  ncbRecoveryAmount: number;
  onReset: () => void;
}

export function EndorsementSuccessCard({
  endorsement,
  ncbRecoveryAmount,
  onReset,
}: EndorsementSuccessCardProps) {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const ctx = gsap.context(() => {
      const tl = gsap.timeline({ defaults: { ease: "power3.out" } });

      tl.from(".gsap-card-shell", {
        y: 22,
        opacity: 0,
        scale: 0.97,
        duration: 0.45,
      })
        .from(
          ".gsap-pulse-ring",
          {
            scale: 0.4,
            opacity: 0,
            duration: 0.55,
            ease: "back.out(1.8)",
          },
          "-=0.25"
        )
        .fromTo(
          ".gsap-check-path",
          { strokeDashoffset: 48 },
          { strokeDashoffset: 0, duration: 0.45, ease: "power2.out" },
          "-=0.3"
        )
        .from(
          ".gsap-spark",
          {
            scale: 0,
            opacity: 0,
            stagger: 0.05,
            duration: 0.4,
            ease: "back.out(2.2)",
          },
          "-=0.3"
        )
        .from(
          ".gsap-stagger",
          {
            y: 14,
            opacity: 0,
            stagger: 0.08,
            duration: 0.4,
          },
          "-=0.25"
        )
        .from(
          ".gsap-step-node",
          {
            scale: 0.6,
            opacity: 0,
            stagger: 0.12,
            duration: 0.35,
            ease: "back.out(1.7)",
          },
          "-=0.15"
        )
        .fromTo(
          ".gsap-progress-line",
          { scaleX: 0 },
          { scaleX: 1, transformOrigin: "left center", duration: 0.55, ease: "power2.inOut" },
          "-=0.35"
        );

      gsap.to(".gsap-outer-halo", {
        scale: 1.28,
        opacity: 0,
        duration: 1.6,
        repeat: -1,
        ease: "power1.out",
      });
    }, containerRef);

    return () => ctx.revert();
  }, [endorsement.endorsement_id]);

  const categoryLabel =
    endorsement.category === "name_correction"
      ? "Name Correction / Transfer"
      : endorsement.category === "ncb_recovery"
      ? "NCB Recovery"
      : "Smoking Habit Declaration";

  return (
    <div ref={containerRef}>
      <div className="gsap-card-shell relative overflow-hidden rounded-2xl border border-[#16A34A]/25 bg-gradient-to-br from-[#F0FDF4] via-white to-[#F0F9FF] p-6 shadow-[0_8px_30px_rgba(0,46,110,0.08)]">
        <div className="flex flex-col sm:flex-row sm:items-start gap-5">
          {/* Animated Checkmark Emblem */}
          <div className="relative flex items-center justify-center w-16 h-16 shrink-0">
            <span className="gsap-outer-halo absolute inset-0 rounded-full bg-[#16A34A]/20" />
            <div className="gsap-pulse-ring relative w-14 h-14 rounded-full bg-[#16A34A] flex items-center justify-center shadow-lg shadow-[#16A34A]/30">
              <svg
                className="w-7 h-7 text-white"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="3"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path
                  className="gsap-check-path"
                  strokeDasharray="48"
                  strokeDashoffset="0"
                  d="M5 13l4 4L19 7"
                />
              </svg>
            </div>
            {/* Decorative Sparks */}
            <span className="gsap-spark absolute -top-1 right-1 w-2.5 h-2.5 rounded-full bg-[#00BAF2]" />
            <span className="gsap-spark absolute bottom-0 -left-1 w-2 h-2 rounded-full bg-[#004299]" />
            <span className="gsap-spark absolute top-1 -left-1.5 w-1.5 h-1.5 rounded-full bg-[#16A34A]" />
          </div>

          {/* Content */}
          <div className="flex-1 min-w-0 space-y-4">
            <div className="gsap-stagger flex flex-wrap items-center gap-2.5">
              <h3 className="text-lg sm:text-xl font-extrabold text-[#0F172A]">
                Endorsement Initialised on the Company End
              </h3>
              <span className="inline-flex items-center gap-1 text-xs font-bold bg-[#16A34A]/15 text-[#15803D] px-3 py-1 rounded-full">
                <ShieldCheck className="w-3.5 h-3.5" />
                {endorsement.status}
              </span>
            </div>

            <p className="gsap-stagger text-sm text-[#475569]">
              Reference ID:{" "}
              <span className="font-mono font-bold text-[#004299] bg-[#004299]/8 px-2 py-0.5 rounded">
                {endorsement.endorsement_id}
              </span>{" "}
              • {endorsement.insurer_name} ({endorsement.policy_number})
            </p>

            {/* Summary Box */}
            <div className="gsap-stagger rounded-xl bg-white/90 border border-[#E2E8F0] p-4 grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
                  Endorsement Type
                </p>
                <p className="text-sm font-bold text-[#0F172A] mt-0.5">{categoryLabel}</p>
              </div>

              {endorsement.category === "name_correction" && (
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
                    Updated Policyholder Name
                  </p>
                  <p className="text-sm font-bold text-[#004299] mt-0.5">
                    {endorsement.details?.updated_name}
                  </p>
                </div>
              )}

              {endorsement.category === "ncb_recovery" && (
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
                    NCB Recovery Paid
                  </p>
                  <p className="text-sm font-bold text-[#16A34A] mt-0.5">
                    ₹{ncbRecoveryAmount.toLocaleString("en-IN")} via Paytm
                  </p>
                </div>
              )}

              {endorsement.category === "declare_smoking" && (
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
                    Declared Habit
                  </p>
                  <p className="text-sm font-bold text-[#004299] mt-0.5">
                    {endorsement.details?.smoking_frequency} ({endorsement.details?.smoking_duration})
                  </p>
                </div>
              )}
            </div>

            {/* Animated 3-Step Pipeline */}
            <div className="gsap-stagger pt-1">
              <div className="relative flex items-center justify-between max-w-md">
                <div className="absolute left-4 right-4 top-3.5 h-0.5 bg-[#E2E8F0]" />
                <div className="gsap-progress-line absolute left-4 right-4 top-3.5 h-0.5 bg-[#16A34A]" />

                <div className="gsap-step-node relative z-10 flex flex-col items-center gap-1">
                  <div className="w-7 h-7 rounded-full bg-[#16A34A] text-white flex items-center justify-center shadow-sm">
                    <FileCheck2 className="w-3.5 h-3.5" />
                  </div>
                  <span className="text-[11px] font-semibold text-[#334155]">Logged</span>
                </div>

                <div className="gsap-step-node relative z-10 flex flex-col items-center gap-1">
                  <div className="w-7 h-7 rounded-full bg-[#00BAF2] text-white flex items-center justify-center shadow-sm">
                    <ShieldCheck className="w-3.5 h-3.5" />
                  </div>
                  <span className="text-[11px] font-semibold text-[#334155]">Paytm Verified</span>
                </div>

                <div className="gsap-step-node relative z-10 flex flex-col items-center gap-1">
                  <div className="w-7 h-7 rounded-full bg-[#004299] text-white flex items-center justify-center shadow-sm">
                    <Building2 className="w-3.5 h-3.5" />
                  </div>
                  <span className="text-[11px] font-semibold text-[#004299]">
                    Insurer Initialised
                  </span>
                </div>
              </div>
            </div>

            <div className="gsap-stagger pt-1">
              <button
                onClick={onReset}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#004299] text-white text-xs font-semibold hover:bg-[#002E6E] transition"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Issue Another Endorsement</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

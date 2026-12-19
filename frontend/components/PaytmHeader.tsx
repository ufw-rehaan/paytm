"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { RotateCcw, Home, FileWarning, FileCheck2, UserPlus, Briefcase } from "lucide-react";

export function PaytmHeader() {
  const pathname = usePathname();

  return (
    <header className="sticky top-0 z-30 bg-white border-b border-[#EAECEF]">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
        <Link href="/" className="flex items-center gap-2 shrink-0">
          <Image
            src="/logo.png"
            alt="Paytm Insurance Broking"
            width={150}
            height={42}
            className="h-9 w-auto object-contain"
            priority
          />
        </Link>

        <nav className="flex items-center gap-2">
          <Link
            href="/"
            className={`inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full text-xs sm:text-sm font-semibold transition ${
              pathname === "/"
                ? "bg-[#004299] text-white"
                : "bg-white border border-[#E2E8F0] text-[#334155] hover:bg-[#F5F6F8]"
            }`}
          >
            <Home className="w-3.5 h-3.5" />
            <span>Home</span>
          </Link>

          <Link
            href="/claims"
            className={`inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full text-xs sm:text-sm font-semibold transition ${
              pathname.startsWith("/claims")
                ? "bg-[#004299] text-white"
                : "bg-white border border-[#E2E8F0] text-[#334155] hover:bg-[#F5F6F8]"
            }`}
          >
            <FileWarning className="w-3.5 h-3.5" />
            <span>Claims</span>
          </Link>

          <Link
            href="/endorsements"
            className={`inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full text-xs sm:text-sm font-semibold transition ${
              pathname.startsWith("/endorsements")
                ? "bg-[#004299] text-white"
                : "bg-white border border-[#E2E8F0] text-[#334155] hover:bg-[#F5F6F8]"
            }`}
          >
            <FileCheck2 className="w-3.5 h-3.5" />
            <span>Endorsements</span>
          </Link>

          <Link
            href="/posp/new"
            className={`inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full text-xs sm:text-sm font-semibold transition ${
              pathname.startsWith("/posp/new")
                ? "bg-[#004299] text-white"
                : "bg-white border border-[#E2E8F0] text-[#334155] hover:bg-[#F5F6F8]"
            }`}
          >
            <UserPlus className="w-3.5 h-3.5" />
            <span>New POSP</span>
          </Link>

          <Link
            href="/posp/existing"
            className={`inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full text-xs sm:text-sm font-semibold transition ${
              pathname.startsWith("/posp/existing")
                ? "bg-[#004299] text-white"
                : "bg-white border border-[#E2E8F0] text-[#334155] hover:bg-[#F5F6F8]"
            }`}
          >
            <Briefcase className="w-3.5 h-3.5" />
            <span>Old POSP</span>
          </Link>

          <Link
            href="/"
            className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold border border-[#E2E8F0] text-[#004299] hover:bg-[#F5F6F8] transition"
            title="Reset flow"
          >
            <RotateCcw className="w-3.5 h-3.5 text-[#00BAF2]" />
            <span>Reset</span>
          </Link>
        </nav>
      </div>
    </header>
  );
}

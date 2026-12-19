"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Home, FileWarning, RotateCcw } from "lucide-react";

export function MobileBottomNav() {
  const pathname = usePathname();

  return (
    <nav className="sm:hidden fixed bottom-0 inset-x-0 z-40 bg-white border-t border-[#EAECEF] px-6 py-2 flex items-center justify-around shadow-[0_-4px_16px_rgba(0,46,110,0.06)]">
      <Link
        href="/"
        className={`flex flex-col items-center gap-0.5 text-[11px] font-semibold ${
          pathname === "/" ? "text-[#004299]" : "text-[#64748B]"
        }`}
      >
        <Home className="w-5 h-5" />
        <span>Paytm Home</span>
      </Link>

      <Link
        href="/claims"
        className={`flex flex-col items-center gap-0.5 text-[11px] font-semibold ${
          pathname.startsWith("/claims") ? "text-[#004299]" : "text-[#64748B]"
        }`}
      >
        <FileWarning className="w-5 h-5" />
        <span>Claims</span>
      </Link>

      <Link
        href="/"
        className="flex flex-col items-center gap-0.5 text-[11px] font-semibold text-[#64748B]"
      >
        <RotateCcw className="w-5 h-5 text-[#00BAF2]" />
        <span>Reset</span>
      </Link>
    </nav>
  );
}

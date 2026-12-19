import Image from "next/image";
import { ShieldCheck, FileStack, UserCheck } from "lucide-react";

export function PaytmFooter() {
  return (
    <footer className="mt-10 border-t border-[#EAECEF] bg-[#F5F6F8]">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8 space-y-6">
        {/* 3-Column Paytm Trust Strip */}
        <div className="bg-white rounded-2xl border border-[#EAECEF] p-5 grid grid-cols-3 gap-4 text-center">
          <div className="flex flex-col items-center gap-2">
            <div className="w-10 h-10 rounded-full bg-[#DCFCE7] flex items-center justify-center">
              <ShieldCheck className="w-5 h-5 text-[#16A34A]" />
            </div>
            <p className="text-xs sm:text-sm font-semibold text-[#0F172A] leading-tight">
              Dedicated <span className="font-normal text-[#64748B] block">customer support</span>
            </p>
          </div>

          <div className="flex flex-col items-center gap-2 border-x border-[#F1F5F9] px-2">
            <div className="w-10 h-10 rounded-full bg-[#EBF8FE] flex items-center justify-center">
              <FileStack className="w-5 h-5 text-[#004299]" />
            </div>
            <p className="text-xs sm:text-sm font-semibold text-[#0F172A] leading-tight">
              Choose across <span className="font-normal text-[#64748B] block">top insurers</span>
            </p>
          </div>

          <div className="flex flex-col items-center gap-2">
            <div className="w-10 h-10 rounded-full bg-[#EBF8FE] flex items-center justify-center">
              <UserCheck className="w-5 h-5 text-[#16A34A]" />
            </div>
            <p className="text-xs sm:text-sm font-semibold text-[#0F172A] leading-tight">
              10 lakh+ <span className="font-normal text-[#64748B] block">happy customers</span>
            </p>
          </div>
        </div>

        {/* Secure. Dependable. Trust. */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 py-2 border-b border-[#E2E8F0]">
          <div>
            <p className="text-lg font-extrabold tracking-tight text-[#334155]">
              SECURE. DEPENDABLE <br className="sm:hidden" />
              TRUST <span className="text-[#00BAF2]">♥</span>{" "}
              <span className="text-[#004299]">♥</span>
            </p>
            <div className="flex items-center gap-2 mt-1 text-xs text-[#64748B]">
              <span>Made with love by</span>
              <Image
                src="/logo.png"
                alt="Paytm Insurance Broking"
                width={90}
                height={24}
                className="h-5 w-auto object-contain"
              />
            </div>
          </div>

          <div className="flex items-center gap-4 text-xs font-medium text-[#64748B]">
            <span>IRDAI Regulated</span>
            <span>•</span>
            <span>Made in India</span>
            <span>•</span>
            <span>100% Safe &amp; Secure</span>
          </div>
        </div>

        {/* Regulatory Disclosure */}
        <div className="text-center space-y-1 text-[11px] text-[#64748B]">
          <p className="font-semibold text-[#334155]">
            Paytm Insurance Broking Private Limited
          </p>
          <p>
            IRDAI Direct Broker Code - IRDA/DB 795/19, Valid till 16/02/2029.
            Registration No. 700, IRDA Direct Broker (Life &amp; General).
          </p>
        </div>
      </div>
    </footer>
  );
}

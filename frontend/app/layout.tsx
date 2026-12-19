import type { Metadata } from "next";
import { Inter, Geist_Mono } from "next/font/google";
import "./globals.css";
import { PaytmHeader } from "@/components/PaytmHeader";
import { PaytmFooter } from "@/components/PaytmFooter";
import { MobileBottomNav } from "@/components/MobileBottomNav";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Paytm Insurance Broking — B2C & B2B POSP Service",
  description: "Paytm Insurance Broking WhatsApp & Web Service Portal",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${inter.variable} ${geistMono.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col bg-[#F5F6F8] text-[#0F172A] pb-16 sm:pb-0">
        <PaytmHeader />
        <main className="flex-1 w-full max-w-5xl mx-auto px-3.5 sm:px-6 py-4 sm:py-6">
          {children}
        </main>
        <PaytmFooter />
        <MobileBottomNav />
      </body>
    </html>
  );
}

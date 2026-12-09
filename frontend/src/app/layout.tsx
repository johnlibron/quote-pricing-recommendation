import type { Metadata } from "next";
import type { ReactNode } from "react";
import { SiteHeader } from "@/components/SiteHeader";
import { Providers } from "./providers";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Quote Pricing", template: "%s · Quote Pricing" },
  description: "Recommends a fee for a property valuation quote from a win-probability model.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en-AU" className="h-full antialiased">
      <body className="flex min-h-full flex-col bg-slate-50 text-slate-900">
        <Providers>
          <SiteHeader />
          <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6">{children}</main>
          <footer className="mx-auto w-full max-w-7xl px-4 py-6 text-xs text-slate-500">
            Demo only. The quote history behind the model is synthetic: no real clients, prices or outcomes.
          </footer>
        </Providers>
      </body>
    </html>
  );
}

import type { Metadata } from "next";
import { PastQuotesView } from "@/features/past-quotes/PastQuotesView";

export const metadata: Metadata = { title: "Past quotes" };

export default function PastQuotesPage() {
  return <PastQuotesView />;
}

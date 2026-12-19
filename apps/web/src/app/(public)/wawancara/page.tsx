import type { Metadata } from "next";
import { InterviewStudioClient } from "@/components/interview/InterviewStudioClient";

export const metadata: Metadata = {
  title: "Simulasi Wawancara Video AI — Latih Karir",
  description:
    "Latihan wawancara kerja interaktif 2 arah bersama pewawancara AI (HRD, Hiring Manager, User Lead) lengkap dengan panduan STAR dan rapor kesiapan di Latih Karir.",
  alternates: { canonical: "/wawancara" },
  openGraph: {
    title: "Simulasi Wawancara Video AI — Latih Karir",
    description:
      "Atur posisi target dan pewawancara AI dalam 10 detik, latih jawaban dengan panduan STAR, dan dapatkan rapor kesiapan wawancara.",
    url: "/wawancara",
  },
  twitter: {
    card: "summary_large_image",
    title: "Simulasi Wawancara Video AI — Latih Karir",
    description:
      "Latihan wawancara video AI tanpa deg-degan lengkap dengan evaluasi STAR di Latih Karir.",
  },
};

export default function WawancaraPage() {
  return (
    <div className="bg-canvas-alt">
      <div className="mx-auto w-full max-w-[1320px] px-4 py-6 sm:px-6 sm:py-8 desktop:py-10">
        <InterviewStudioClient />
      </div>
    </div>
  );
}

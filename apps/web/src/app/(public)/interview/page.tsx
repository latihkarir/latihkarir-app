import type { Metadata } from "next";
import { InterviewStudioClient } from "@/components/interview/InterviewStudioClient";

export const metadata: Metadata = {
  title: "Pratinjau Simulasi Wawancara — Latih Karir",
  description:
    "Pratinjau interaktif studio simulasi wawancara kerja bersama pewawancara HRD, Hiring Manager, dan User Lead lengkap dengan panduan metode STAR di Latih Karir.",
  alternates: { canonical: "/interview" },
  openGraph: {
    title: "Pratinjau Simulasi Wawancara — Latih Karir",
    description:
      "Atur posisi target dan pewawancara dalam 10 detik, latih jawaban dengan panduan STAR, dan coba pratinjau studio simulasi wawancara gratis (0 Kredit).",
    url: "/interview",
  },
  twitter: {
    card: "summary_large_image",
    title: "Pratinjau Simulasi Wawancara — Latih Karir",
    description:
      "Pratinjau interaktif latihan wawancara kerja lengkap dengan panduan STAR di Latih Karir.",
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

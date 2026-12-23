import { extractInterviewSttProvider, hasDeepgramApiKeys } from "@lamarin/ai";
import {
  getActiveCvProfileForUser,
  getCreditBalanceForUser,
  getUserProfileSettings,
  listInterviewSessionsForUser,
} from "@lamarin/db";
import type { Metadata } from "next";
import { InterviewStudioWorkspace } from "@/components/interview/InterviewStudioWorkspace";
import { resolveAiFeatureConfig } from "@/lib/ai/runtime-config";
import { getAuthSessionContext } from "@/lib/auth";
import { buildPublicMetadata } from "@/lib/seo";

export const dynamic = "force-dynamic";

export const metadata: Metadata = buildPublicMetadata({
  title: "Simulasi Wawancara Video AI — Latih Karir",
  description:
    "Latihan wawancara online meeting interaktif bersama pewawancara AI (Profesional, Kritis, Nyebelin, hingga Mode Brutal), berbasis CV dengan rapor evaluasi 6 bagian.",
  path: "/interview",
  ogDescription:
    "Atur posisi target dan pewawancara AI dalam 10 detik, latihan suara dua arah layaknya video call asli, dan dapatkan rapor evaluasi 6 bagian.",
  twitterDescription:
    "Simulasi wawancara video AI interaktif berbasis CV lengkap dengan rapor 6 bagian di Latih Karir.",
});

export default async function InterviewPage() {
  const [session, config] = await Promise.all([
    getAuthSessionContext().catch(() => null),
    resolveAiFeatureConfig("interview"),
  ]);

  let creditBalance: number | null = null;
  let activeCvTitle: string | null = null;
  let activeCvTargetRole: string | null = null;
  let preferredRoles: string[] = [];
  let initialHistory: Awaited<ReturnType<typeof listInterviewSessionsForUser>> = [];

  if (session?.isVerified) {
    const [balRes, cvRes, histRes, profRes] = await Promise.allSettled([
      getCreditBalanceForUser(session.userId),
      getActiveCvProfileForUser(session.userId),
      listInterviewSessionsForUser(session.userId, { limit: 10 }),
      getUserProfileSettings(session.userId),
    ]);
    if (balRes.status === "fulfilled") {
      creditBalance = balRes.value;
    }
    if (cvRes.status === "fulfilled" && cvRes.value) {
      activeCvTitle = cvRes.value.fileName || cvRes.value.targetRole || "CV Aktif";
      activeCvTargetRole = cvRes.value.targetRole ?? null;
    }
    if (histRes.status === "fulfilled") {
      initialHistory = histRes.value;
    }
    if (profRes.status === "fulfilled" && profRes.value?.preferredRoles?.length) {
      preferredRoles = profRes.value.preferredRoles;
    }
  }

  const deepgramEnabled =
    extractInterviewSttProvider(config.configJson) === "deepgram" && hasDeepgramApiKeys();

  return (
    <div className="min-h-[calc(100vh-144px)] bg-[#F5F7FA]">
      <InterviewStudioWorkspace
        isAuthenticated={Boolean(session)}
        isVerified={Boolean(session?.isVerified)}
        creditCost={config.creditCost}
        initialCreditBalance={creditBalance}
        activeCvTitle={activeCvTitle}
        activeCvTargetRole={activeCvTargetRole}
        preferredRoles={preferredRoles}
        initialHistory={initialHistory}
        isFeatureEnabled={config.isEnabled}
        maintenanceMessage={config.maintenanceMessage}
        deepgramEnabled={deepgramEnabled}
      />
    </div>
  );
}

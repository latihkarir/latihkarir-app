import { getJobDetailById, type JobDetailDto } from "@lamarin/db";
import { ArrowRight, CheckCircle2, Sparkles, Video } from "lucide-react";
import Link from "next/link";
import { DeepAdviceClientCard } from "@/components/cv/DeepAdviceClientCard";
import { CoverLetterCard } from "@/components/tracker/CoverLetterCard";
import { SaveJobButton } from "@/components/tracker/SaveJobButton";
import { getAuthSessionContext } from "@/lib/auth";
import { getPortalDisplayLabel } from "@/lib/catalog/format";
import {
  getCachedActiveCvRefForUser,
  getCachedAiFeatureConfig,
  getCachedCreditBalanceForUser,
} from "@/lib/server/request-cache";
import { JobCopilotTabs } from "./JobCopilotTabs";

export interface JobCopilotSidebarProps {
  job: JobDetailDto;
}

export async function JobCopilotSidebar({ job }: JobCopilotSidebarProps) {
  const portalLabel = getPortalDisplayLabel(job.sourcePortal);
  const session = await getAuthSessionContext().catch(() => null);
  const [activeCvRef, initialCreditBalance, deepConfig] = session?.isVerified
    ? await Promise.all([
        getCachedActiveCvRefForUser(session.userId).catch(() => null),
        getCachedCreditBalanceForUser(session.userId).catch(() => null),
        getCachedAiFeatureConfig("deep_match"),
      ])
    : [null, null, null];

  const userDetail = session?.isVerified
    ? await getJobDetailById(job.id, {
        userId: session.userId,
        activeCvId: activeCvRef?.id ?? null,
        isCvShareUnlocked: true,
      }).catch(() => null)
    : null;

  const matchReview = userDetail?.userContext?.matchReview ?? null;
  const savedApplication = userDetail?.userContext?.savedApplication ?? null;
  const latestCoverLetter = userDetail?.userContext?.latestCoverLetter ?? null;
  const deepAdvice = matchReview?.deepAdviceJson ?? null;
  const authActionHref = !session
    ? `/login?next=/jobs/${job.id}`
    : !session.isVerified
      ? "/verify-email"
      : "/cv";

  if (!session?.isVerified) {
    return (
      <div className="bg-obsidian-surface rounded-[22px] border border-obsidian-700 p-6 text-white shadow-proof">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-crimson-border/35 bg-crimson/20 px-3 py-1 text-xs font-extrabold text-crimson-border">
          <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
          AI Copilot &amp; Pelacak Lamaran
        </span>

        <h2 className="mt-3.5 text-lg font-extrabold leading-snug text-white">
          Siapkan Lamaran Lebih Tepat untuk Posisi Ini
        </h2>
        <p className="mt-1.5 text-xs leading-relaxed text-white/80">
          Satu akun membuka pelacak lamaran &amp; draf surat gratis 100%, ditambah{" "}
          <strong className="font-bold text-white">+20 kredit awal AI</strong> untuk{" "}
          <span className="font-bold text-white">{job.title}</span> di {portalLabel}:
        </p>

        {/* Visual Sample Breakdown Preview */}
        <div className="mt-4 rounded-[16px] border border-white/12 bg-black/30 p-3.5 text-xs">
          <div className="flex items-center justify-between text-white/85">
            <span>Formula Kecocokan CV</span>
            <span className="font-extrabold text-match-light">
              <span className="tnum-strict">45</span> / <span className="tnum-strict">35</span> /{" "}
              <span className="tnum-strict">20</span>
            </span>
          </div>
          <div className="mt-2.5 flex h-2 overflow-hidden rounded-full bg-white/15">
            <div className="h-full bg-crimson-bright" style={{ width: "45%" }} />
            <div className="h-full bg-match-light" style={{ width: "35%" }} />
            <div className="h-full bg-accent-gap-light" style={{ width: "20%" }} />
          </div>
          <div className="mt-2.5 flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-white/75">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-crimson-bright" />
              Semantik 45%
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-match-light" />
              Skill 35%
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-accent-gap-light" />
              Profil 20%
            </span>
          </div>
        </div>

        <ul className="mt-4 space-y-2.5 text-xs text-white/90">
          <li className="flex items-start gap-2">
            <CheckCircle2
              className="mt-0.5 h-4 w-4 shrink-0 text-crimson-border"
              aria-hidden="true"
            />
            <span>
              <strong className="font-bold text-white">Simpan ke Pelacak 1-Klik:</strong> Pantau
              progres &amp; catatan wawancara di Tracker.
            </span>
          </li>
          <li className="flex items-start gap-2">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-match-light" aria-hidden="true" />
            <span>
              <strong className="font-bold text-white">Saran Taktis &amp; Draf Surat:</strong>{" "}
              Deteksi celah skill, pertanyaan wawancara, dan surat lamaran ID/EN 0 kredit.
            </span>
          </li>
        </ul>

        <div className="mt-5 space-y-2">
          <Link
            href={authActionHref}
            prefetch={false}
            className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-full bg-crimson px-4 text-sm font-extrabold text-white shadow-crimson transition-colors hover:bg-crimson-bright"
          >
            <span>
              {!session ? "Daftar / Masuk (+20 Kredit) →" : "Verifikasi Email & Aktifkan →"}
            </span>
          </Link>
          <Link
            href="/interview"
            className="inline-flex min-h-[40px] w-full items-center justify-center gap-1.5 rounded-full border border-white/20 bg-white/8 px-4 text-xs font-bold text-white/90 transition-colors hover:bg-white/16"
          >
            <Video className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Simulasi Wawancara untuk Posisi Ini</span>
          </Link>
        </div>
      </div>
    );
  }

  const matchPanel = matchReview ? (
    <div className="text-white">
      <div className="flex items-start justify-between gap-3 border-b border-white/12 pb-4">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-crimson-border/35 bg-crimson/20 px-2.5 py-0.5 text-[11px] font-extrabold text-crimson-border">
            <Sparkles className="h-3 w-3" aria-hidden="true" />
            Skor Kecocokan CV
          </span>
          <h2 className="mt-2 text-base font-extrabold text-white">Evaluasi Profil × Lowongan</h2>
        </div>

        <div className="rounded-[14px] border border-white/15 bg-white/10 px-3.5 py-2 text-right">
          <span className="tnum-strict text-2xl font-extrabold text-white">
            {Math.round(matchReview.overallScore)}%
          </span>
          <p className="text-[11px] font-bold text-match-light">Kecocokan</p>
        </div>
      </div>

      <div className="mt-4 space-y-3 text-xs">
        <div>
          <div className="mb-1 flex justify-between text-white/85">
            <span>Relevansi Pengalaman</span>
            <span className="tnum-strict font-bold">{Math.round(matchReview.vectorScore)}%</span>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-white/15">
            <div
              className="h-full rounded-full bg-crimson-bright"
              style={{
                width: `${Math.max(0, Math.min(100, Math.round(matchReview.vectorScore)))}%`,
              }}
            />
          </div>
        </div>

        <div>
          <div className="mb-1 flex justify-between text-white/85">
            <span>Kecocokan Skill</span>
            <span className="tnum-strict font-bold">{Math.round(matchReview.skillScore)}%</span>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-white/15">
            <div
              className="h-full rounded-full bg-match-light"
              style={{
                width: `${Math.max(0, Math.min(100, Math.round(matchReview.skillScore)))}%`,
              }}
            />
          </div>
        </div>

        <div>
          <div className="mb-1 flex justify-between text-white/85">
            <span>Kecocokan Lokasi &amp; Level</span>
            <span className="tnum-strict font-bold">{Math.round(matchReview.fitScore)}%</span>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-white/15">
            <div
              className="h-full rounded-full bg-accent-gap-light"
              style={{
                width: `${Math.max(0, Math.min(100, Math.round(matchReview.fitScore)))}%`,
              }}
            />
          </div>
        </div>
      </div>

      {matchReview.matchedSkills.length > 0 || matchReview.missingSkills.length > 0 ? (
        <div className="mt-4 flex flex-wrap gap-1.5 border-t border-white/12 pt-4">
          {matchReview.matchedSkills.slice(0, 3).map((skill) => (
            <span
              key={`match-${skill}`}
              className="rounded-full border border-match-border/40 bg-match-soft/15 px-2.5 py-0.5 text-[11px] font-bold text-match-light"
            >
              ✓ {skill}
            </span>
          ))}
          {matchReview.missingSkills.slice(0, 2).map((skill) => {
            const clean = skill.trim();
            const label = /^perlu\s*:/i.test(clean) ? clean : `Perlu: ${clean}`;
            return (
              <span
                key={`missing-${skill}`}
                className="rounded-full border border-accent-gap-border/40 bg-accent-gap-soft/10 px-2.5 py-0.5 text-[11px] font-bold text-accent-gap-light"
              >
                {label}
              </span>
            );
          })}
        </div>
      ) : null}

      <div className="mt-5 grid grid-cols-1 gap-2 sm:grid-cols-2">
        <Link
          href="/cv"
          prefetch={false}
          className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-full bg-crimson px-3.5 text-xs font-extrabold text-white transition-colors hover:bg-crimson-bright"
        >
          <span>Kelola CV</span>
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </Link>
        <Link
          href="/interview"
          className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-3.5 text-xs font-bold text-white transition-colors hover:bg-white/20"
        >
          <Video className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Pratinjau Wawancara</span>
        </Link>
      </div>
    </div>
  ) : (
    <div className="text-white">
      <span className="inline-flex items-center gap-1.5 rounded-full border border-crimson-border/35 bg-crimson/20 px-2.5 py-0.5 text-[11px] font-extrabold text-crimson-border">
        <Sparkles className="h-3 w-3" aria-hidden="true" />
        AI Match Copilot
      </span>

      <h2 className="mt-3 text-base font-extrabold leading-snug text-white">
        Cek Kecocokan CV × Lowongan Ini
      </h2>
      <p className="mt-1.5 text-xs leading-relaxed text-white/80">
        {activeCvRef
          ? "Buka studio CV untuk menyegarkan peringkat kecocokan terhadap lowongan terbaru."
          : "Unggah file PDF CV agar sistem langsung menghitung kecocokan untuk posisi ini."}
      </p>

      <Link
        href="/cv"
        prefetch={false}
        className="mt-4 inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-full bg-crimson px-4 text-xs font-extrabold text-white shadow-crimson transition-colors hover:bg-crimson-bright"
      >
        <span>{activeCvRef ? "Segarkan Skor Kecocokan →" : "Cek Kecocokan dengan CV-mu →"}</span>
      </Link>

      {!activeCvRef ? (
        <Link
          href="/cv/builder"
          prefetch={false}
          className="mt-2 inline-flex min-h-[40px] w-full items-center justify-center rounded-full border border-white/20 bg-white/8 px-3 text-xs font-bold text-white/90 transition-colors hover:bg-white/15"
        >
          <span>Belum punya CV PDF? Buat CV ATS dengan AI →</span>
        </Link>
      ) : null}
    </div>
  );

  return (
    <div className="space-y-4">
      {/* 1-Click Save to Tracker */}
      <div className="rounded-[20px] border border-hairline bg-surface p-4 shadow-card">
        <div className="mb-2.5 flex items-center justify-between gap-2">
          <p className="text-xs font-extrabold tracking-wide text-ink uppercase">Pelacak Lamaran</p>
          <span className="text-[11px] font-semibold text-ink-muted">
            {savedApplication ? "Tersimpan" : "1-Klik Simpan · 0 Kredit"}
          </span>
        </div>
        <SaveJobButton
          jobId={job.id}
          initialApplication={
            savedApplication ? { id: savedApplication.id, status: savedApplication.status } : null
          }
          canSave
          className="w-full sm:w-full"
        />
      </div>

      {/* Obsidian 3-Tab Copilot Dock */}
      <JobCopilotTabs
        matchPanel={matchPanel}
        adviceBadge={deepConfig?.creditCost ? `${deepConfig.creditCost} Kr` : undefined}
        advicePanel={
          <DeepAdviceClientCard
            jobId={job.id}
            initialAdvice={deepAdvice}
            hasCv={Boolean(activeCvRef)}
            isShareUnlocked
            initialCreditBalance={initialCreditBalance}
            deepMatchCost={deepConfig?.creditCost}
            aiDisabledMessage={
              deepConfig && !deepConfig.isEnabled
                ? (deepConfig.maintenanceMessage ??
                  "Layanan Saran Taktis AI sedang dalam pemeliharaan sementara.")
                : null
            }
            loginHref={authActionHref}
          />
        }
        coverLetterPanel={
          <CoverLetterCard
            jobId={job.id}
            initialDraft={
              latestCoverLetter
                ? {
                    content: latestCoverLetter.content,
                    language: latestCoverLetter.language,
                    tone: latestCoverLetter.tone,
                  }
                : null
            }
            canGenerate
            loginHref={authActionHref}
          />
        }
      />
    </div>
  );
}

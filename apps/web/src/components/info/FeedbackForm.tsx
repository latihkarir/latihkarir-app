"use client";

import { AlertCircle, ArrowRight, CheckCircle2, LoaderCircle, RotateCcw, Star } from "lucide-react";
import Link from "next/link";
import { type SyntheticEvent, useState } from "react";
import { TurnstileWidget } from "@/components/security/TurnstileWidget";
import { Button, buttonVariants } from "@/components/ui/Button";
import { Chip } from "@/components/ui/Chip";
import { cn } from "@/components/ui/cn";
import { getTurnstileSiteKey } from "@/lib/auth/client-config";
import {
  RATING_METRICS,
  RATING_SCALE_LABELS,
  RATING_SCORES,
  VISITOR_ROLE_LABELS,
  VISITOR_ROLES,
  type VisitorRoleKey,
} from "./feedback-constants";

type RatingFieldKey = "ratingUsability" | "ratingUi" | "ratingBusinessValue";

interface RatingControlProps {
  idPrefix: string;
  title: string;
  description: string;
  value: number | null;
  disabled: boolean;
  onChange: (value: number) => void;
}

function RatingScaleGroup({
  idPrefix,
  title,
  description,
  value,
  disabled,
  onChange,
}: RatingControlProps) {
  const labelId = `${idPrefix}-label`;
  const descId = `${idPrefix}-desc`;
  const selectedLabel = value ? RATING_SCALE_LABELS[value] : null;

  return (
    <div className="rounded-[16px] border border-hairline bg-canvas-alt p-4 sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="max-w-lg">
          <p id={labelId} className="text-sm font-extrabold text-ink">
            {title} <span className="text-crimson">*</span>
          </p>
          <p id={descId} className="mt-1 text-xs leading-relaxed text-ink-secondary">
            {description.replace(/LamarIn/g, "Latih Karir")}
          </p>
        </div>

        <Chip variant={selectedLabel ? "crimson" : "neutral"}>
          {selectedLabel ? `${value}/5 · ${selectedLabel}` : "Pilih nilai 1–5"}
        </Chip>
      </div>

      <div
        role="radiogroup"
        aria-labelledby={labelId}
        aria-describedby={descId}
        className="mt-3.5 grid grid-cols-5 gap-2"
      >
        {RATING_SCORES.map((score) => {
          const isSelected = value === score;
          const isFilled = value !== null && score <= value;

          return (
            <button
              key={score}
              type="button"
              aria-pressed={isSelected}
              aria-label={`${score} dari 5 (${RATING_SCALE_LABELS[score]})`}
              disabled={disabled}
              onClick={() => onChange(score)}
              className={cn(
                "flex cursor-pointer flex-col items-center justify-center gap-1 rounded-[12px] border py-2.5 text-center transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-crimson disabled:cursor-not-allowed disabled:opacity-60",
                isSelected
                  ? "border-crimson bg-crimson-soft text-crimson shadow-card"
                  : isFilled
                    ? "border-crimson-border bg-surface text-crimson"
                    : "border-hairline bg-surface text-ink-secondary hover:border-border-strong hover:text-ink",
              )}
            >
              <Star
                className={cn(
                  "h-4 w-4 transition-transform",
                  isFilled ? "fill-crimson text-crimson" : "text-ink-muted",
                )}
                aria-hidden="true"
              />
              <span className="tnum-strict text-xs font-extrabold">{score}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

interface SubmittedFeedbackSummary {
  id: string;
  visitorRoleLabel: string;
  visitorName: string | null;
  ratingUsability: number;
  ratingUi: number;
  ratingBusinessValue: number;
}

export function FeedbackForm() {
  const [visitorRole, setVisitorRole] = useState<VisitorRoleKey>("profesional");
  const [visitorName, setVisitorName] = useState("");
  const [ratings, setRatings] = useState<Record<RatingFieldKey, number | null>>({
    ratingUsability: null,
    ratingUi: null,
    ratingBusinessValue: null,
  });
  const [comment, setComment] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState<SubmittedFeedbackSummary | null>(null);
  const [captchaToken, setCaptchaToken] = useState<string | null>(null);
  const [turnstileResetKey, setTurnstileResetKey] = useState(0);
  const turnstileEnabled = Boolean(getTurnstileSiteKey());

  function handleRatingChange(key: RatingFieldKey, value: number) {
    setRatings((prev) => ({
      ...prev,
      [key]: value,
    }));
    if (errorMessage) {
      setErrorMessage(null);
    }
  }

  function handleReset() {
    setVisitorRole("profesional");
    setVisitorName("");
    setRatings({
      ratingUsability: null,
      ratingUi: null,
      ratingBusinessValue: null,
    });
    setComment("");
    setErrorMessage(null);
    setSubmitted(null);
    setTurnstileResetKey((prev) => prev + 1);
  }

  async function handleSubmit(event: SyntheticEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isSubmitting) {
      return;
    }

    const missingLabels: string[] = [];
    if (!ratings.ratingUsability) {
      missingLabels.push("Kemudahan Penggunaan");
    }
    if (!ratings.ratingUi) {
      missingLabels.push("Tampilan & Kejelasan Antarmuka");
    }
    if (!ratings.ratingBusinessValue) {
      missingLabels.push("Manfaat untuk Pencari Kerja");
    }

    if (missingLabels.length > 0) {
      setErrorMessage(
        `Silakan pilih skor 1 sampai 5 terlebih dahulu untuk: ${missingLabels.join(", ")}.`,
      );
      return;
    }

    const trimmedName = visitorName.trim();
    if (trimmedName.length > 0 && trimmedName.length < 2) {
      setErrorMessage("Jika diisi, nama pengunjung minimal terdiri dari 2 karakter.");
      return;
    }

    const trimmedComment = comment.trim();
    if (trimmedComment.length > 1000) {
      setErrorMessage("Saran dan masukan maksimal 1000 karakter.");
      return;
    }
    if (turnstileEnabled && !captchaToken) {
      setErrorMessage("Selesaikan verifikasi keamanan terlebih dahulu.");
      return;
    }

    const payload: {
      visitorRole: VisitorRoleKey;
      ratingUsability: number;
      ratingUi: number;
      ratingBusinessValue: number;
      visitorName?: string;
      comment?: string;
      turnstileToken?: string;
    } = {
      visitorRole,
      ratingUsability: ratings.ratingUsability as number,
      ratingUi: ratings.ratingUi as number,
      ratingBusinessValue: ratings.ratingBusinessValue as number,
    };

    if (trimmedName.length > 0) {
      payload.visitorName = trimmedName;
    }
    if (trimmedComment.length > 0) {
      payload.comment = trimmedComment;
    }
    if (captchaToken) {
      payload.turnstileToken = captchaToken;
    }

    setErrorMessage(null);
    setIsSubmitting(true);

    try {
      const response = await fetch("/api/feedback", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
      });

      let parsedBody: {
        data?: { id?: string };
        error?: { code?: string; message?: string };
      } | null = null;

      try {
        parsedBody = (await response.json()) as {
          data?: { id?: string };
          error?: { code?: string; message?: string };
        };
      } catch {
        parsedBody = null;
      }

      if (!response.ok) {
        if (response.status === 429) {
          setErrorMessage(
            parsedBody?.error?.message ??
              "Terlalu banyak pengiriman masukan dari jaringan ini. Silakan coba beberapa menit lagi.",
          );
        } else {
          setErrorMessage(
            parsedBody?.error?.message ??
              "Maaf, masukan belum dapat disimpan saat ini. Silakan periksa isian dan coba lagi.",
          );
        }
        setIsSubmitting(false);
        setTurnstileResetKey((prev) => prev + 1);
        return;
      }

      setSubmitted({
        id: parsedBody?.data?.id ?? "",
        visitorRoleLabel: VISITOR_ROLE_LABELS[visitorRole],
        visitorName: trimmedName.length > 0 ? trimmedName : null,
        ratingUsability: payload.ratingUsability,
        ratingUi: payload.ratingUi,
        ratingBusinessValue: payload.ratingBusinessValue,
      });
      setIsSubmitting(false);
      setTurnstileResetKey((prev) => prev + 1);
    } catch {
      setErrorMessage(
        "Terjadi gangguan koneksi saat mengirim masukan. Periksa jaringan kamu dan coba lagi.",
      );
      setIsSubmitting(false);
      setTurnstileResetKey((prev) => prev + 1);
    }
  }

  if (submitted) {
    return (
      <div
        role="status"
        aria-live="polite"
        className="rounded-[22px] border border-match-border bg-surface p-6 shadow-card sm:p-8"
      >
        <div className="flex h-12 w-12 items-center justify-center rounded-[14px] border border-match-border bg-match-soft text-match">
          <CheckCircle2 className="h-6 w-6" aria-hidden="true" />
        </div>

        <h2 className="mt-4 text-2xl font-extrabold tracking-tight text-ink">
          Terima kasih atas masukanmu!
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-ink-secondary">
          {submitted.visitorName
            ? `Halo ${submitted.visitorName}, masukan kamu sebagai ${submitted.visitorRoleLabel} telah kami catat untuk pengembangan Latih Karir berikutnya.`
            : `Masukan kamu sebagai ${submitted.visitorRoleLabel} telah kami catat untuk pengembangan Latih Karir berikutnya.`}
        </p>

        <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="rounded-[14px] border border-hairline bg-canvas-alt p-3.5">
            <span className="block text-xs font-semibold text-ink-muted">Usability</span>
            <strong className="tnum-strict mt-1 block text-lg font-extrabold text-ink">
              {submitted.ratingUsability} / 5
            </strong>
          </div>
          <div className="rounded-[14px] border border-hairline bg-canvas-alt p-3.5">
            <span className="block text-xs font-semibold text-ink-muted">UI / UX</span>
            <strong className="tnum-strict mt-1 block text-lg font-extrabold text-ink">
              {submitted.ratingUi} / 5
            </strong>
          </div>
          <div className="rounded-[14px] border border-hairline bg-canvas-alt p-3.5">
            <span className="block text-xs font-semibold text-ink-muted">Business Value</span>
            <strong className="tnum-strict mt-1 block text-lg font-extrabold text-ink">
              {submitted.ratingBusinessValue} / 5
            </strong>
          </div>
        </div>

        <div className="mt-6 flex flex-wrap items-center gap-3">
          <Link href="/jobs" className={buttonVariants({ variant: "primary", size: "md" })}>
            <span>Jelajahi Lowongan</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
          <Button variant="secondary" size="md" onClick={handleReset}>
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
            <span>Kirim Masukan Lain</span>
          </Button>
        </div>
      </div>
    );
  }

  return (
    <form
      onSubmit={handleSubmit}
      noValidate
      className="space-y-5 rounded-[22px] border border-hairline bg-surface p-5 shadow-card sm:p-7"
    >
      {/* Visitor Role Pills */}
      <div>
        <span className="block text-sm font-extrabold text-ink">
          Peran Pengunjung <span className="text-crimson">*</span>
        </span>
        <div
          className="mt-2.5 flex flex-wrap gap-2"
          role="radiogroup"
          aria-label="Peran pengunjung"
        >
          {VISITOR_ROLES.map((role) => {
            const isActive = visitorRole === role.value;
            return (
              <button
                key={role.value}
                type="button"
                aria-pressed={isActive}
                disabled={isSubmitting}
                onClick={() => setVisitorRole(role.value)}
                className={cn(
                  "cursor-pointer rounded-full border px-3.5 py-2 text-xs font-bold transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-crimson disabled:cursor-not-allowed disabled:opacity-60",
                  isActive
                    ? "border-obsidian bg-obsidian text-white shadow-card"
                    : "border-hairline bg-canvas-alt text-ink-secondary hover:border-border-strong hover:text-ink",
                )}
              >
                {role.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Optional Visitor Name */}
      <div>
        <label htmlFor="feedback-visitor-name" className="block text-sm font-extrabold text-ink">
          Nama Kamu <span className="font-medium text-ink-muted">(opsional)</span>
        </label>
        <input
          id="feedback-visitor-name"
          type="text"
          value={visitorName}
          disabled={isSubmitting}
          maxLength={80}
          onChange={(e) => {
            setVisitorName(e.target.value);
            if (errorMessage) setErrorMessage(null);
          }}
          placeholder="Contoh: Dinda Putri"
          className="mt-2 h-11 w-full rounded-[12px] border border-input-border bg-surface-input px-3.5 text-sm text-ink placeholder:text-ink-muted focus:border-crimson focus:bg-surface focus:outline-none disabled:opacity-60"
        />
      </div>

      {/* 3 Rating Groups */}
      <div className="space-y-3.5">
        {RATING_METRICS.map((metric) => (
          <RatingScaleGroup
            key={metric.key}
            idPrefix={`feedback-${metric.key}`}
            title={metric.title}
            description={metric.description}
            value={ratings[metric.key]}
            disabled={isSubmitting}
            onChange={(score) => handleRatingChange(metric.key, score)}
          />
        ))}
      </div>

      {/* Comment */}
      <div>
        <div className="flex items-center justify-between gap-2">
          <label htmlFor="feedback-comment" className="block text-sm font-extrabold text-ink">
            Catatan atau Saran Tambahan{" "}
            <span className="font-medium text-ink-muted">(opsional)</span>
          </label>
          <span className="tnum-strict shrink-0 whitespace-nowrap text-xs text-ink-muted">
            {comment.length} / 1000
          </span>
        </div>
        <textarea
          id="feedback-comment"
          rows={4}
          maxLength={1000}
          disabled={isSubmitting}
          value={comment}
          onChange={(e) => {
            setComment(e.target.value);
            if (errorMessage) setErrorMessage(null);
          }}
          placeholder="Tulis fitur yang kamu inginkan atau bagian yang perlu diperbaiki..."
          className="mt-2 w-full rounded-[12px] border border-input-border bg-surface-input p-3.5 text-sm leading-relaxed text-ink placeholder:text-ink-muted focus:border-crimson focus:bg-surface focus:outline-none disabled:opacity-60"
        />
      </div>

      {/* Turnstile Captcha */}
      {turnstileEnabled ? (
        <div className="pt-1">
          <TurnstileWidget onTokenChange={setCaptchaToken} resetKey={turnstileResetKey} />
        </div>
      ) : null}

      {/* Error Alert */}
      {errorMessage ? (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-[12px] border border-danger-border bg-danger-soft p-3.5 text-xs font-semibold text-danger"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{errorMessage}</span>
        </div>
      ) : null}

      {/* Submit */}
      <Button type="submit" variant="primary" size="lg" disabled={isSubmitting} className="w-full">
        {isSubmitting ? (
          <>
            <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" />
            <span>Mengirim Masukan...</span>
          </>
        ) : (
          <>
            <span>Kirim Masukan Sekarang</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </>
        )}
      </Button>
    </form>
  );
}

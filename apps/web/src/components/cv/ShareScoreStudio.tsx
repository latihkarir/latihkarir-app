"use client";

import type { CvProfileClientDto, ShareChannel } from "@lamarin/db";
import {
  ArrowLeft,
  ArrowRight,
  Briefcase,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Copy,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  FileText,
  GraduationCap,
  Mail,
  MapPin,
  Phone,
  Share2,
  Sparkles,
  User,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { BRAND_MARK_K_PATH, BRAND_MARK_L_PATH } from "@/components/ui/BrandLogo";
import { Button, buttonVariants } from "@/components/ui/Button";
import { Chip } from "@/components/ui/Chip";
import { cn } from "@/components/ui/cn";
import { resolvePublicAppOrigin } from "@/lib/auth/client-config";
import { dispatchCreditsUpdated } from "@/lib/credits/client";

export interface ShareScoreStudioProps {
  cv: CvProfileClientDto;
}

type CardFormat = "square" | "story";
type CardTheme = "obsidian" | "crimson" | "editorial";

interface SectionBarItem {
  label: string;
  score: number;
}

const SHARE_THEME_OPTIONS: ReadonlyArray<{
  id: CardTheme;
  label: string;
  swatchClass: string;
}> = [
  { id: "obsidian", label: "Obsidian", swatchClass: "bg-obsidian border-white/50" },
  { id: "crimson", label: "Crimson", swatchClass: "bg-crimson border-white/50" },
  { id: "editorial", label: "Editorial", swatchClass: "bg-cream border-hairline" },
];

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number,
) {
  const r = Math.min(radius, width / 2, height / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + width, y, x + width, y + height, r);
  ctx.arcTo(x + width, y + height, x, y + height, r);
  ctx.arcTo(x, y + height, x, y, r);
  ctx.arcTo(x, y, x + width, y, r);
  ctx.closePath();
}

function wrapTextLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number,
): string[] {
  const normalized = text.replace(/\s+/g, " ").trim();
  if (!normalized) {
    return [];
  }

  const words = normalized.split(" ");
  const lines: string[] = [];
  let current = "";

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      if (current) {
        lines.push(current);
      }
      current = word;
      if (lines.length === maxLines) {
        break;
      }
    }
  }

  if (current && lines.length < maxLines) {
    lines.push(current);
  }

  if (lines.length === maxLines && words.length > 0) {
    const joinedLength = lines.join(" ").length;
    if (joinedLength < normalized.length) {
      let lastLine = lines[maxLines - 1] ?? "";
      while (lastLine.length > 3 && ctx.measureText(`${lastLine}...`).width > maxWidth) {
        lastLine = lastLine.slice(0, -1).trimEnd();
      }
      lines[maxLines - 1] = `${lastLine}...`;
    }
  }

  return lines;
}

function getScoreBarColor(score: number): string {
  if (score >= 75) {
    return "#4ADE80";
  }
  if (score >= 55) {
    return "#FBBF24";
  }
  return "#F87171";
}

function getReadinessPillPalette(label: CvProfileClientDto["readinessLabel"]): {
  bg: string;
  border: string;
  text: string;
} {
  if (label === "Siap Melamar") {
    return { bg: "rgba(34, 197, 94, 0.16)", border: "rgba(74, 222, 128, 0.45)", text: "#86EFAC" };
  }
  if (label === "Perlu Poles") {
    return { bg: "rgba(197, 0, 0, 0.22)", border: "rgba(252, 165, 165, 0.48)", text: "#FCA5A5" };
  }
  return { bg: "rgba(251, 191, 36, 0.16)", border: "rgba(251, 191, 36, 0.45)", text: "#FDE68A" };
}

function renderShareCardCanvas(
  canvas: HTMLCanvasElement,
  cv: CvProfileClientDto,
  format: CardFormat,
  theme: CardTheme,
  hideIdentity: boolean,
  appHost = "latihkarir.id",
) {
  const width = 1080;
  const height = format === "square" ? 1080 : 1920;
  canvas.width = width;
  canvas.height = height;

  const ctx = canvas.getContext("2d");
  if (!ctx) {
    return;
  }

  const fontStack =
    '"Plus Jakarta Sans", ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';

  const isEditorial = theme === "editorial";
  const isCrimson = theme === "crimson";

  const palette = isEditorial
    ? {
        bgStops: ["#FFFDEF", "#FAF7EA", "#F3EFE0"] as const,
        topGlow: "rgba(197, 0, 0, 0.09)",
        bottomGlow: "rgba(20, 20, 20, 0.05)",
        titleText: "#141414",
        subText: "#52525B",
        accentText: "#C50000",
        pillBg: "#FFFFFF",
        pillBorder: "#E4E6EB",
        pillText: "#141414",
        scoreBoxBg: "#FFFFFF",
        scoreBoxBorder: "#E4E6EB",
        ringTrack: "rgba(20, 20, 20, 0.1)",
        barTrack: "rgba(20, 20, 20, 0.08)",
        highlightBg: "#FFFFFF",
        highlightBorder: "#E4E6EB",
        footerLine: "rgba(20, 20, 20, 0.14)",
      }
    : isCrimson
      ? {
          bgStops: ["#8B0000", "#C50000", "#E70000"] as const,
          topGlow: "rgba(255, 255, 255, 0.16)",
          bottomGlow: "rgba(20, 20, 20, 0.25)",
          titleText: "#FFFFFF",
          subText: "rgba(255, 253, 239, 0.86)",
          accentText: "#FEE2E2",
          pillBg: "rgba(255, 255, 255, 0.14)",
          pillBorder: "rgba(255, 255, 255, 0.28)",
          pillText: "#FFFFFF",
          scoreBoxBg: "rgba(20, 20, 20, 0.34)",
          scoreBoxBorder: "rgba(255, 255, 255, 0.22)",
          ringTrack: "rgba(255, 255, 255, 0.22)",
          barTrack: "rgba(255, 255, 255, 0.22)",
          highlightBg: "rgba(20, 20, 20, 0.24)",
          highlightBorder: "rgba(255, 255, 255, 0.22)",
          footerLine: "rgba(255, 255, 255, 0.24)",
        }
      : {
          bgStops: ["#141414", "#1C1C1E", "#261414"] as const,
          topGlow: "rgba(197, 0, 0, 0.26)",
          bottomGlow: "rgba(255, 253, 239, 0.08)",
          titleText: "#FFFFFF",
          subText: "rgba(255, 253, 239, 0.82)",
          accentText: "#FCA5A5",
          pillBg: "rgba(255, 253, 239, 0.08)",
          pillBorder: "rgba(255, 253, 239, 0.22)",
          pillText: "#FFFDEF",
          scoreBoxBg: "rgba(20, 20, 20, 0.72)",
          scoreBoxBorder: "rgba(252, 165, 165, 0.28)",
          ringTrack: "rgba(255, 255, 255, 0.14)",
          barTrack: "rgba(255, 255, 255, 0.12)",
          highlightBg: "rgba(255, 255, 255, 0.06)",
          highlightBorder: "rgba(255, 253, 239, 0.18)",
          footerLine: "rgba(255, 253, 239, 0.18)",
        };

  // Theme background gradient
  const bgGradient = ctx.createLinearGradient(0, 0, width, height);
  bgGradient.addColorStop(0, palette.bgStops[0]);
  bgGradient.addColorStop(0.58, palette.bgStops[1]);
  bgGradient.addColorStop(1, palette.bgStops[2]);
  ctx.fillStyle = bgGradient;
  ctx.fillRect(0, 0, width, height);

  // Subtle decorative glow rings
  const topGlow = ctx.createRadialGradient(width - 120, 140, 20, width - 120, 140, 440);
  topGlow.addColorStop(0, palette.topGlow);
  topGlow.addColorStop(1, "rgba(0, 0, 0, 0)");
  ctx.fillStyle = topGlow;
  ctx.fillRect(0, 0, width, height);

  const bottomGlow = ctx.createRadialGradient(140, height - 160, 20, 140, height - 160, 460);
  bottomGlow.addColorStop(0, palette.bottomGlow);
  bottomGlow.addColorStop(1, "rgba(0, 0, 0, 0)");
  ctx.fillStyle = bottomGlow;
  ctx.fillRect(0, 0, width, height);

  const padX = 76;
  const contentWidth = width - padX * 2;
  const isStory = format === "story";
  const topOffset = isStory ? 116 : 72;

  // Brand header: official Latih Karir LK monogram + wordmark
  const markSize = 56;
  const markBgGradient = ctx.createLinearGradient(
    padX + 3.5,
    topOffset + 1.75,
    padX + markSize - 3.5,
    topOffset + markSize - 1.75,
  );
  markBgGradient.addColorStop(0, "#E70000");
  markBgGradient.addColorStop(0.55, "#C50000");
  markBgGradient.addColorStop(1, "#991B1B");

  drawRoundedRect(ctx, padX, topOffset, markSize, markSize, 13.5);
  ctx.fillStyle = markBgGradient;
  ctx.fill();
  ctx.strokeStyle = "rgba(255, 253, 239, 0.2)";
  ctx.lineWidth = 1.5;
  ctx.stroke();

  if (typeof Path2D !== "undefined") {
    ctx.save();
    ctx.translate(padX, topOffset);
    const scale = markSize / 64;
    ctx.scale(scale, scale);

    ctx.fillStyle = "#FFFFFF";
    ctx.fill(new Path2D(BRAND_MARK_L_PATH));

    ctx.fillStyle = "#FCA5A5";
    ctx.fill(new Path2D(BRAND_MARK_K_PATH));
    ctx.restore();
  } else {
    ctx.fillStyle = "#FFFFFF";
    ctx.font = `800 28px ${fontStack}`;
    ctx.textBaseline = "middle";
    ctx.textAlign = "center";
    ctx.fillText("LK", padX + 28, topOffset + 29);
  }

  ctx.textBaseline = "middle";
  ctx.textAlign = "left";
  ctx.font = `800 26px ${fontStack}`;
  const latihText = "Latih ";
  ctx.fillStyle = palette.titleText;
  ctx.fillText(latihText, padX + 74, topOffset + 20);
  const latihWidth = ctx.measureText(latihText).width;
  ctx.fillStyle = palette.accentText;
  ctx.fillText("Karir", padX + 74 + latihWidth, topOffset + 20);
  ctx.font = `500 18px ${fontStack}`;
  ctx.fillStyle = palette.subText;
  ctx.fillText("AI CV Review", padX + 74, topOffset + 46);

  // Privacy / Verified chip on top right
  const rightPillText = "Kandidat Terverifikasi";
  ctx.font = `600 18px ${fontStack}`;
  const pillTextWidth = ctx.measureText(rightPillText).width;
  const pillW = pillTextWidth + 44;
  const pillH = 42;
  drawRoundedRect(ctx, width - padX - pillW, topOffset + 7, pillW, pillH, 21);
  ctx.fillStyle = palette.pillBg;
  ctx.fill();
  ctx.strokeStyle = palette.pillBorder;
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = palette.pillText;
  ctx.textAlign = "center";
  ctx.fillText(rightPillText, width - padX - pillW / 2, topOffset + 29);

  // Candidate identity block
  const identityY = topOffset + (isStory ? 128 : 96);
  const rawName = cv.parsedProfile.identity?.full_name?.trim() ?? "";
  const displayName = hideIdentity || !rawName ? "Kandidat Latih Karir" : rawName;
  const targetLabel = cv.targetRole?.trim() || "Otomatis Sesuai Profil CV";

  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
  ctx.font = `700 ${isStory ? 44 : 38}px ${fontStack}`;
  ctx.fillStyle = palette.titleText;
  const nameLines = wrapTextLines(ctx, displayName, contentWidth, 1);
  ctx.fillText(nameLines[0] ?? "Kandidat Latih Karir", padX, identityY);

  let metaY = identityY + 38;
  if (!hideIdentity) {
    const contactParts = [
      cv.parsedProfile.identity?.location?.trim(),
      cv.parsedProfile.identity?.email?.trim(),
      cv.parsedProfile.identity?.phone?.trim(),
    ].filter((part): part is string => Boolean(part));
    if (contactParts.length > 0) {
      ctx.font = `500 20px ${fontStack}`;
      ctx.fillStyle = palette.subText;
      const contactLine = wrapTextLines(ctx, contactParts.join(" · "), contentWidth, 1);
      ctx.fillText(contactLine[0] ?? "", padX, metaY);
      metaY += 36;
    }
  }

  ctx.font = `600 22px ${fontStack}`;
  ctx.fillStyle = palette.accentText;
  const targetLines = wrapTextLines(ctx, `Target Peran: ${targetLabel}`, contentWidth, 1);
  ctx.fillText(targetLines[0] ?? `Target Peran: ${targetLabel}`, padX, metaY);
  // Hero Score Panel
  const scoreBoxY = metaY + (isStory ? 54 : 36);
  const scoreBoxH = isStory ? 280 : 228;
  drawRoundedRect(ctx, padX, scoreBoxY, contentWidth, scoreBoxH, 28);
  ctx.fillStyle = palette.scoreBoxBg;
  ctx.fill();
  ctx.strokeStyle = palette.scoreBoxBorder;
  ctx.lineWidth = 2;
  ctx.stroke();

  const scoreValue = Math.max(0, Math.min(100, Math.round(cv.overallScore)));
  const scoreCenterX = padX + 150;
  const scoreCenterY = scoreBoxY + scoreBoxH / 2;
  const ringRadius = isStory ? 86 : 74;

  // Score circular ring
  ctx.beginPath();
  ctx.arc(scoreCenterX, scoreCenterY, ringRadius, 0, Math.PI * 2);
  ctx.strokeStyle = palette.ringTrack;
  ctx.lineWidth = 14;
  ctx.stroke();

  const startAngle = -Math.PI / 2;
  const endAngle = startAngle + (Math.PI * 2 * scoreValue) / 100;
  ctx.beginPath();
  ctx.arc(scoreCenterX, scoreCenterY, ringRadius, startAngle, endAngle);
  ctx.strokeStyle = getScoreBarColor(scoreValue);
  ctx.lineWidth = 14;
  ctx.lineCap = "round";
  ctx.stroke();

  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = `800 ${isStory ? 56 : 48}px ${fontStack}`;
  ctx.fillStyle = palette.titleText;
  ctx.fillText(String(scoreValue), scoreCenterX, scoreCenterY - 8);
  ctx.font = `600 18px ${fontStack}`;
  ctx.fillStyle = palette.subText;
  ctx.fillText("dari 100", scoreCenterX, scoreCenterY + 28);

  // Readiness badge + summary beside score ring
  const infoX = padX + 275;
  const infoWidth = contentWidth - 310;
  const readinessPalette = getReadinessPillPalette(cv.readinessLabel);

  ctx.font = `700 22px ${fontStack}`;
  const badgeTextW = ctx.measureText(cv.readinessLabel).width;
  const badgeW = badgeTextW + 40;
  const badgeH = 44;
  const badgeY = scoreBoxY + (isStory ? 52 : 38);
  drawRoundedRect(ctx, infoX, badgeY, badgeW, badgeH, 22);
  ctx.fillStyle = readinessPalette.bg;
  ctx.fill();
  ctx.strokeStyle = readinessPalette.border;
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = readinessPalette.text;
  ctx.fillText(cv.readinessLabel, infoX + badgeW / 2, badgeY + badgeH / 2 + 1);

  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
  ctx.font = `700 24px ${fontStack}`;
  ctx.fillStyle = palette.titleText;
  ctx.fillText("Skor Kesiapan CV", infoX, badgeY + 86);

  ctx.font = `500 20px ${fontStack}`;
  ctx.fillStyle = palette.subText;
  const subTakeaway =
    cv.generalReview[0]?.trim() ||
    "Struktur, dampak pencapaian, dan kesesuaian skill telah dievaluasi.";
  const subLines = wrapTextLines(ctx, subTakeaway, infoWidth, isStory ? 3 : 2);
  subLines.forEach((line, idx) => {
    ctx.fillText(line, infoX, badgeY + 122 + idx * 30);
  });

  // 4 Section Progress Bars
  const barsY = scoreBoxY + scoreBoxH + (isStory ? 64 : 42);
  ctx.font = `700 22px ${fontStack}`;
  ctx.fillStyle = palette.accentText;
  ctx.fillText("RINGKASAN SKOR PER BAGIAN", padX, barsY);

  const sections: SectionBarItem[] = [
    { label: "Profil & Kontak", score: Math.round(cv.sectionScores.profile_contact) },
    { label: "Pengalaman Kerja & Proyek", score: Math.round(cv.sectionScores.work_experience) },
    { label: "Pendidikan & Prestasi", score: Math.round(cv.sectionScores.education_achievements) },
    { label: "Skill & Kesesuaian Target", score: Math.round(cv.sectionScores.skills_target_fit) },
  ];

  const rowGap = isStory ? 96 : 68;
  sections.forEach((section, index) => {
    const rowY = barsY + 42 + index * rowGap;
    const clampedScore = Math.max(0, Math.min(100, section.score));

    ctx.textAlign = "left";
    ctx.font = `600 22px ${fontStack}`;
    ctx.fillStyle = palette.titleText;
    ctx.fillText(section.label, padX, rowY);

    ctx.textAlign = "right";
    ctx.font = `800 22px ${fontStack}`;
    ctx.fillStyle = getScoreBarColor(clampedScore);
    ctx.fillText(`${clampedScore}%`, width - padX, rowY);

    const trackY = rowY + 16;
    const trackH = isStory ? 18 : 14;
    drawRoundedRect(ctx, padX, trackY, contentWidth, trackH, trackH / 2);
    ctx.fillStyle = palette.barTrack;
    ctx.fill();

    const fillW = Math.max(trackH, Math.round((contentWidth * clampedScore) / 100));
    drawRoundedRect(ctx, padX, trackY, fillW, trackH, trackH / 2);
    ctx.fillStyle = getScoreBarColor(clampedScore);
    ctx.fill();
  });

  // Extra story takeaway block
  if (isStory) {
    const highlightBoxY = barsY + 42 + sections.length * rowGap + 44;
    const highlightBoxH = 260;
    drawRoundedRect(ctx, padX, highlightBoxY, contentWidth, highlightBoxH, 24);
    ctx.fillStyle = palette.highlightBg;
    ctx.fill();
    ctx.strokeStyle = palette.highlightBorder;
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.textAlign = "left";
    ctx.font = `700 20px ${fontStack}`;
    ctx.fillStyle = palette.accentText;
    ctx.fillText("SOROTAN UTAMA AI", padX + 32, highlightBoxY + 48);

    const highlightText =
      cv.topPriorities[0]?.trim() ||
      cv.generalReview[1]?.trim() ||
      cv.generalReview[0]?.trim() ||
      "Pertajam pencapaian terukur pada pengalaman terbaru agar lebih menonjol di seleksi awal.";

    ctx.font = `500 24px ${fontStack}`;
    ctx.fillStyle = palette.titleText;
    const highlightLines = wrapTextLines(ctx, highlightText, contentWidth - 64, 4);
    highlightLines.forEach((line, idx) => {
      ctx.fillText(line, padX + 32, highlightBoxY + 96 + idx * 38);
    });
  }

  // Footer
  const footerY = height - (isStory ? 96 : 64);
  ctx.strokeStyle = palette.footerLine;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(padX, footerY - 38);
  ctx.lineTo(width - padX, footerY - 38);
  ctx.stroke();

  const footerHost = appHost.trim() || "latihkarir.id";
  ctx.textAlign = "left";
  ctx.font = `700 22px ${fontStack}`;
  ctx.fillStyle = palette.accentText;
  ctx.fillText(footerHost, padX, footerY);

  ctx.textAlign = "right";
  ctx.font = `500 20px ${fontStack}`;
  ctx.fillStyle = palette.subText;
  ctx.fillText("AI CV Review & Katalog Loker Indonesia", width - padX, footerY);
}

function buildShareSummaryText(
  cv: CvProfileClientDto,
  hideIdentity: boolean,
  appOrigin: string,
): string {
  const score = Math.round(cv.overallScore);
  const target = cv.targetRole?.trim() || "karier impianku";
  const candidate =
    hideIdentity || !cv.parsedProfile.identity?.full_name?.trim()
      ? "Saya"
      : cv.parsedProfile.identity.full_name.trim();
  const topHighlight = cv.generalReview[0]?.trim();

  return [
    `${candidate} baru saja mengecek kesiapan CV untuk target ${target} di Latih Karir!`,
    `Skor AI CV Review: ${score}/100 (${cv.readinessLabel}).`,
    `• Profil & Kontak: ${Math.round(cv.sectionScores.profile_contact)}%`,
    `• Pengalaman & Proyek: ${Math.round(cv.sectionScores.work_experience)}%`,
    `• Pendidikan & Prestasi: ${Math.round(cv.sectionScores.education_achievements)}%`,
    `• Skill & Kesesuaian Target: ${Math.round(cv.sectionScores.skills_target_fit)}%`,
    topHighlight ? `Catatan utama: ${topHighlight}` : null,
    `Cek skor CV & jelajahi loker cocok di ${appOrigin}`,
  ]
    .filter((line): line is string => Boolean(line))
    .join("\n");
}

async function copyTextToClipboard(text: string): Promise<boolean> {
  if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      return false;
    }
  }
  return false;
}

export function ShareScoreStudio({ cv }: ShareScoreStudioProps) {
  const router = useRouter();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const [format, setFormat] = useState<CardFormat>("square");
  const [theme, setTheme] = useState<CardTheme>("obsidian");
  const [hideIdentity, setHideIdentity] = useState(true);
  const [isUnlocked, setIsUnlocked] = useState(cv.isShareUnlocked);
  const [unlockedChannel, setUnlockedChannel] = useState<ShareChannel | null>(cv.shareChannel);
  const [submittingChannel, setSubmittingChannel] = useState<ShareChannel | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [showTransparencyDrawer, setShowTransparencyDrawer] = useState(false);
  const [transparencyTab, setTransparencyTab] = useState<"raw" | "structured">("raw");
  const [appOrigin, setAppOrigin] = useState<string>(() => resolvePublicAppOrigin());
  const [canNativeShare, setCanNativeShare] = useState(false);
  const [missionBonusMessage, setMissionBonusMessage] = useState<string | null>(null);

  const appHost = useMemo(
    () => appOrigin.replace(/^https?:\/\//, "").replace(/\/+$/, ""),
    [appOrigin],
  );
  const summaryText = useMemo(
    () => buildShareSummaryText(cv, hideIdentity, appOrigin),
    [appOrigin, cv, hideIdentity],
  );

  useEffect(() => {
    setAppOrigin(resolvePublicAppOrigin());
    setCanNativeShare(typeof navigator !== "undefined" && typeof navigator.share === "function");
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) {
      return;
    }
    renderShareCardCanvas(canvas, cv, format, theme, hideIdentity, appHost);

    let cancelled = false;
    if (typeof document !== "undefined" && document.fonts?.ready) {
      void document.fonts.ready
        .then(() => {
          if (!cancelled && canvasRef.current) {
            renderShareCardCanvas(canvasRef.current, cv, format, theme, hideIdentity, appHost);
          }
        })
        .catch(() => undefined);
    }

    return () => {
      cancelled = true;
    };
  }, [appHost, cv, format, hideIdentity, theme]);

  const recordUnlock = useCallback(
    async (channel: ShareChannel) => {
      setSubmittingChannel(channel);
      setErrorMessage(null);
      try {
        const res = await fetch(`/api/cv/${cv.id}/unlock-share`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ channel }),
        });

        const json = (await res.json().catch(() => null)) as {
          data?: CvProfileClientDto & { shareMissionBonus?: number; creditBalance?: number };
          error?: { message?: string };
        } | null;

        if (!res.ok || !json?.data) {
          setErrorMessage(
            json?.error?.message ?? "Gagal mencatat status bagikan. Coba ulangi sebentar lagi.",
          );
          return false;
        }

        if (typeof json.data.creditBalance === "number") {
          dispatchCreditsUpdated(json.data.creditBalance);
        }
        if (json.data.shareMissionBonus && json.data.shareMissionBonus > 0) {
          setMissionBonusMessage(
            `Misi Bagikan Skor selesai! +${json.data.shareMissionBonus} kredit ditambahkan ke dompetmu.`,
          );
        }

        setIsUnlocked(true);
        setUnlockedChannel(json.data.shareChannel ?? channel);
        router.refresh();
        return true;
      } catch {
        setErrorMessage("Koneksi terputus saat membuka akses review. Coba lagi.");
        return false;
      } finally {
        setSubmittingChannel(null);
      }
    },
    [cv.id, router],
  );

  const handleDownloadPng = async () => {
    const canvas = canvasRef.current;
    if (!canvas) {
      setErrorMessage("Pratinjau kartu belum siap. Muat ulang halaman dan coba lagi.");
      return;
    }

    if (typeof document !== "undefined" && document.fonts?.ready) {
      await document.fonts.ready.catch(() => undefined);
    }
    renderShareCardCanvas(canvas, cv, format, theme, hideIdentity, appHost);
    const dataUrl = canvas.toDataURL("image/png");
    const link = document.createElement("a");
    link.download = `latihkarir-skor-cv-${format === "square" ? "1x1" : "9x16"}.png`;
    link.href = dataUrl;
    document.body.appendChild(link);
    link.click();
    link.remove();

    const ok = await recordUnlock("png_download");
    if (ok) {
      setStatusMessage("Kartu skor PNG berhasil diunduh dan siap kamu bagikan.");
    }
  };

  const handleNativeShare = async () => {
    if (typeof navigator === "undefined" || typeof navigator.share !== "function") {
      setErrorMessage("Perangkat ini belum mendukung fitur bagikan langsung.");
      return;
    }

    setSubmittingChannel("copy_text");
    setErrorMessage(null);

    try {
      const canvas = canvasRef.current;
      let shareFiles: File[] | undefined;

      if (canvas) {
        if (typeof document !== "undefined" && document.fonts?.ready) {
          await document.fonts.ready.catch(() => undefined);
        }
        renderShareCardCanvas(canvas, cv, format, theme, hideIdentity, appHost);
        const pngBlob = await new Promise<Blob | null>((resolve) => {
          canvas.toBlob((blob) => resolve(blob), "image/png");
        });
        if (pngBlob) {
          const candidateFile = new File(
            [pngBlob],
            `latihkarir-skor-cv-${format === "square" ? "1x1" : "9x16"}.png`,
            { type: "image/png" },
          );
          if (
            typeof navigator.canShare === "function" &&
            navigator.canShare({ files: [candidateFile] })
          ) {
            shareFiles = [candidateFile];
          }
        }
      }

      await navigator.share({
        title: `Skor AI CV Review: ${Math.round(cv.overallScore)}/100`,
        text: summaryText,
        url: appOrigin,
        ...(shareFiles ? { files: shareFiles } : {}),
      });

      const ok = await recordUnlock("copy_text");
      if (ok) {
        setStatusMessage("Kartu skor berhasil dibagikan ke aplikasi pilihanmu.");
      }
    } catch (error) {
      if (error instanceof Error && error.name === "AbortError") {
        setSubmittingChannel(null);
        return;
      }
      setErrorMessage(
        "Belum bisa membuka lembar bagikan perangkat. Kamu tetap dapat mengunduh PNG atau menyalin ringkasan.",
      );
      setSubmittingChannel(null);
    }
  };

  const handleShareLinkedIn = async () => {
    const shareUrl = `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(
      appOrigin,
    )}`;
    window.open(shareUrl, "_blank", "noopener,noreferrer");
    const copied = await copyTextToClipboard(summaryText);
    const ok = await recordUnlock("linkedin");
    if (ok) {
      setStatusMessage(
        copied
          ? "Tab LinkedIn terbuka dan teks ringkasan berhasil disalin ke clipboard."
          : "Tab LinkedIn terbuka dan progres bagikan tercatat.",
      );
    }
  };

  const handleShareX = async () => {
    const shortTweet = `Skor AI CV Review saya di Latih Karir: ${Math.round(
      cv.overallScore,
    )}/100 (${cv.readinessLabel})! Cek skor CV & rekomendasi loker gratis di ${appOrigin}`;
    const intentUrl = `https://twitter.com/intent/tweet?text=${encodeURIComponent(shortTweet)}`;
    window.open(intentUrl, "_blank", "noopener,noreferrer");
    const ok = await recordUnlock("x");
    if (ok) {
      setStatusMessage("Tab X terbuka dan status bagikan tercatat.");
    }
  };

  const handleCopyText = async () => {
    const copied = await copyTextToClipboard(summaryText);
    if (!copied) {
      setErrorMessage(
        "Izin clipboard ditolak browser. Salin manual dari kotak ringkasan di bawah.",
      );
      return;
    }
    const ok = await recordUnlock("copy_text");
    if (ok) {
      setStatusMessage("Teks ringkasan berhasil disalin ke clipboard.");
    }
  };

  const roundedScore = Math.round(cv.overallScore);

  return (
    <div className="mx-auto w-full max-w-[1520px] overflow-x-clip px-4 py-5 sm:px-5 lg:px-6 lg:py-6">
      {/* Top Bar */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <Link
            href="/cv"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-crimson transition-colors hover:text-crimson-dark"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Kembali ke AI CV Review</span>
          </Link>
          <h1 className="mt-2 text-2xl font-extrabold tracking-tight text-ink tablet:text-3xl">
            Bagikan Kartu Skor CV
          </h1>
          <p className="mt-1 text-sm leading-relaxed text-ink-secondary">
            Pilih format kartu untuk LinkedIn atau Story, atur privasi nama, lalu unduh PNG atau
            bagikan progres belajarmu kapan saja.
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <Chip variant={isUnlocked ? "match" : "crimson"}>
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{isUnlocked ? "Pernah Dibagikan" : "Siap Dibagikan"}</span>
          </Chip>
        </div>
      </div>

      {/* Shared Status Banner */}
      {isUnlocked ? (
        <div className="mt-6 flex flex-col gap-4 rounded-[22px] border border-match-border bg-match-soft p-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-match text-white">
              <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <p className="text-sm font-bold text-match">
                Kartu Skor CV Siap &amp; Pernah Dibagikan
              </p>
              <p className="mt-0.5 text-xs text-ink-secondary">
                {statusMessage ??
                  `Tercatat dibagikan${
                    unlockedChannel ? ` melalui kanal ${unlockedChannel.replace("_", " ")}` : ""
                  }. Semua review 4 bagian, revisi kalimat, dan rekomendasi loker sudah tersedia di Studio CV.`}
              </p>
            </div>
          </div>
          <Link
            href="/cv"
            className={buttonVariants({
              variant: "dark",
              size: "lg",
              className: "min-h-[44px] shrink-0",
            })}
          >
            <span>Kembali ke Review &amp; Loker</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>
      ) : null}

      {missionBonusMessage ? (
        <div
          role="status"
          className="mt-5 flex items-center justify-between gap-3 rounded-xl border border-match-border bg-match-soft px-4 py-3 text-sm font-semibold text-match"
        >
          <span className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{missionBonusMessage}</span>
          </span>
          <Link href="/credits" className="text-xs font-bold underline">
            Lihat Dompet
          </Link>
        </div>
      ) : null}

      {errorMessage ? (
        <div
          role="alert"
          className="mt-5 rounded-xl border border-danger-border bg-danger-soft px-4 py-3 text-sm font-medium text-danger"
        >
          {errorMessage}
        </div>
      ) : null}

      {!isUnlocked && statusMessage ? (
        <div className="mt-5 rounded-xl border border-crimson-border bg-crimson-soft px-4 py-3 text-sm font-medium text-crimson">
          {statusMessage}
        </div>
      ) : null}

      {/* Main 2-Column Workspace (.ki-share-grid) */}
      <div className="mt-6 grid grid-cols-1 items-start gap-[22px] desktop:grid-cols-[minmax(0,1.08fr)_minmax(0,0.92fr)]">
        {/* Left: Live Canvas Preview (.ki-share-preview-box) */}
        <div className="rounded-[20px] border border-hairline bg-canvas-alt p-4">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <strong className="text-[11px] font-extrabold tracking-[0.06em] text-ink-secondary uppercase">
              PRATINJAU KARTU PNG
            </strong>
            <div className="flex items-center gap-2">
              <span className="tnum-strict rounded-full border border-hairline bg-surface px-2.5 py-0.5 text-[11px] font-extrabold text-ink">
                1080&times;{format === "square" ? "1080" : "1920"} px
              </span>
              <Chip variant="neutral">
                Skor <span className="tnum-strict font-bold text-ink">{roundedScore}</span>
                /100
              </Chip>
            </div>
          </div>

          <div className="flex items-center justify-center rounded-2xl bg-surface/60 p-3">
            <canvas
              ref={canvasRef}
              aria-label={`Pratinjau kartu skor AI CV Review ${roundedScore} dari 100`}
              className={cn(
                "h-auto w-full rounded-2xl shadow-proof transition-all",
                format === "square" ? "max-w-[460px] aspect-square" : "max-w-[280px] aspect-[9/16]",
              )}
            />
          </div>
        </div>

        {/* Right: Format, Theme, Privacy & Share Actions (.ki-share-controls) */}
        <div className="space-y-4">
          {/* Format, Theme & Privacy Controls */}
          <div className="space-y-4 rounded-[22px] border border-hairline bg-surface p-5 shadow-card tablet:p-6">
            <div>
              <h2 className="text-xs font-extrabold tracking-[0.04em] text-ink-secondary uppercase">
                1. Format Rasio
              </h2>
              <div className="mt-2 grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setFormat("square")}
                  aria-pressed={format === "square"}
                  className={cn(
                    "cursor-pointer rounded-[13px] border px-3 py-2.5 text-left transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-crimson",
                    format === "square"
                      ? "border-crimson bg-surface shadow-[0_4px_12px_rgba(197,0,0,0.08)]"
                      : "border-hairline bg-surface-input hover:bg-surface",
                  )}
                >
                  <strong
                    className={cn(
                      "block text-[12.5px] font-extrabold",
                      format === "square" ? "text-crimson" : "text-ink",
                    )}
                  >
                    1:1 Feed &amp; WA
                  </strong>
                  <span className="tnum-strict mt-0.5 block text-[11px] text-ink-muted">
                    1080&times;1080 px
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setFormat("story")}
                  aria-pressed={format === "story"}
                  className={cn(
                    "cursor-pointer rounded-[13px] border px-3 py-2.5 text-left transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-crimson",
                    format === "story"
                      ? "border-crimson bg-surface shadow-[0_4px_12px_rgba(197,0,0,0.08)]"
                      : "border-hairline bg-surface-input hover:bg-surface",
                  )}
                >
                  <strong
                    className={cn(
                      "block text-[12.5px] font-extrabold",
                      format === "story" ? "text-crimson" : "text-ink",
                    )}
                  >
                    9:16 IG Story
                  </strong>
                  <span className="tnum-strict mt-0.5 block text-[11px] text-ink-muted">
                    1080&times;1920 px
                  </span>
                </button>
              </div>
            </div>

            {/* Theme Selector (.ki-share-themes) */}
            <div>
              <h2 className="text-xs font-extrabold tracking-[0.04em] text-ink-secondary uppercase">
                2. Gaya Kartu Sosmed
              </h2>
              <fieldset className="mt-2 grid grid-cols-3 gap-2">
                <legend className="sr-only">Pilih tema kartu skor</legend>
                {SHARE_THEME_OPTIONS.map((opt) => {
                  const active = theme === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setTheme(opt.id)}
                      className={cn(
                        "inline-flex min-h-[40px] cursor-pointer items-center justify-center gap-2 rounded-[12px] border px-2.5 py-2 text-xs font-extrabold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-crimson",
                        active
                          ? "border-obsidian bg-obsidian text-white"
                          : "border-hairline bg-surface-input text-ink hover:bg-surface",
                      )}
                    >
                      <span
                        aria-hidden="true"
                        className={cn("h-3.5 w-3.5 shrink-0 rounded-full border", opt.swatchClass)}
                      />
                      <span>{opt.label}</span>
                    </button>
                  );
                })}
              </fieldset>
            </div>

            {/* Privacy Toggle */}
            <div className="mt-4 flex items-center justify-between gap-4 rounded-xl border border-hairline bg-canvas p-4">
              <div className="flex min-w-0 items-start gap-3">
                <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-crimson-soft text-crimson">
                  {hideIdentity ? (
                    <EyeOff className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <Eye className="h-4 w-4" aria-hidden="true" />
                  )}
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-ink">Sembunyikan Nama &amp; Kontak</p>
                  <p className="mt-0.5 text-xs text-ink-secondary">
                    {hideIdentity
                      ? "Kartu menampilkan label anonim “Kandidat Latih Karir” demi keamanan privasi."
                      : "Nama dan kontak ringkas dari CV akan ditampilkan di bagian atas kartu."}
                  </p>
                </div>
              </div>

              <button
                type="button"
                role="switch"
                aria-checked={hideIdentity}
                aria-label="Sembunyikan Nama dan Kontak"
                onClick={() => setHideIdentity((prev) => !prev)}
                className={cn(
                  "relative inline-flex h-7 w-12 shrink-0 cursor-pointer items-center rounded-full transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-crimson",
                  hideIdentity ? "bg-crimson" : "bg-border-strong",
                )}
              >
                <span
                  className={cn(
                    "inline-block h-5 w-5 transform rounded-full bg-surface shadow transition-transform",
                    hideIdentity ? "translate-x-6" : "translate-x-1",
                  )}
                />
              </button>
            </div>
          </div>

          {/* Optional Social Share & PNG Export Actions */}
          <div className="rounded-[22px] border border-border bg-surface p-5 shadow-card tablet:p-6">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-base font-extrabold text-ink">
                  2. Unduh PNG atau Bagikan ke Sosmed
                </h2>
                <p className="mt-1 text-xs text-ink-secondary">
                  Opsional — unduh kartu PNG beresolusi tinggi atau bagikan progres kesiapan CV-mu
                  kapan saja.
                </p>
              </div>
              <Share2 className="h-5 w-5 shrink-0 text-crimson" aria-hidden="true" />
            </div>

            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
              {canNativeShare ? (
                <Button
                  variant="primary"
                  size="lg"
                  disabled={submittingChannel !== null}
                  onClick={handleNativeShare}
                  className="min-h-[44px] w-full justify-start sm:col-span-2"
                >
                  <Share2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>Bagikan Lewat Aplikasi Lain (WhatsApp, IG, dll.)</span>
                </Button>
              ) : null}

              <Button
                variant={canNativeShare ? "soft" : "primary"}
                size="lg"
                disabled={submittingChannel !== null}
                onClick={handleDownloadPng}
                className="min-h-[44px] w-full justify-start"
              >
                <Download className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>
                  {submittingChannel === "png_download" ? "Memproses PNG..." : "Unduh PNG"}
                </span>
              </Button>

              <Button
                variant="soft"
                size="lg"
                disabled={submittingChannel !== null}
                onClick={handleShareLinkedIn}
                className="min-h-[44px] w-full justify-start"
              >
                <ExternalLink className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>
                  {submittingChannel === "linkedin" ? "Membuka LinkedIn..." : "Bagikan ke LinkedIn"}
                </span>
              </Button>

              <Button
                variant="secondary"
                size="lg"
                disabled={submittingChannel !== null}
                onClick={handleShareX}
                className="min-h-[44px] w-full justify-start"
              >
                <Share2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{submittingChannel === "x" ? "Membuka X..." : "Bagikan ke X"}</span>
              </Button>

              <Button
                variant="secondary"
                size="lg"
                disabled={submittingChannel !== null}
                onClick={handleCopyText}
                className="min-h-[44px] w-full justify-start"
              >
                {unlockedChannel === "copy_text" && isUnlocked ? (
                  <Check className="h-4 w-4 shrink-0 text-match" aria-hidden="true" />
                ) : (
                  <Copy className="h-4 w-4 shrink-0" aria-hidden="true" />
                )}
                <span>
                  {submittingChannel === "copy_text" ? "Menyalin..." : "Salin Teks Ringkasan"}
                </span>
              </Button>
            </div>

            {/* Text preview box */}
            <div className="mt-4 rounded-xl border border-hairline bg-canvas p-3.5">
              <p className="text-[11px] font-bold uppercase tracking-wide text-ink-muted">
                Teks Ringkasan Siap Bagikan
              </p>
              <pre className="mt-1.5 whitespace-pre-wrap break-words font-sans text-xs leading-relaxed text-ink-secondary">
                {summaryText}
              </pre>
            </div>
          </div>
        </div>
      </div>

      {/* Collapsible Tahap 1 & 2: Transparansi Teks PDF & Profil (D11) */}
      <section className="mt-6 rounded-[22px] border border-border bg-surface shadow-card">
        <button
          type="button"
          aria-expanded={showTransparencyDrawer}
          onClick={() => setShowTransparencyDrawer((prev) => !prev)}
          className="flex min-h-[56px] w-full cursor-pointer items-center justify-between gap-4 rounded-[22px] px-5 py-4 text-left transition-colors hover:bg-canvas focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-crimson tablet:px-6"
        >
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-crimson-soft text-crimson">
              <FileText className="h-5 w-5" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm font-extrabold text-ink tablet:text-base">
                Tahap 1 &amp; 2: Transparansi Teks PDF &amp; Profil
              </h2>
              <p className="mt-0.5 text-xs text-ink-secondary">
                Tinjau teks mentah PDF dan hasil ekstraksi profil terstruktur yang dipakai AI.
              </p>
            </div>
          </div>
          <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-hairline bg-canvas text-ink-secondary">
            {showTransparencyDrawer ? (
              <ChevronUp className="h-4 w-4" aria-hidden="true" />
            ) : (
              <ChevronDown className="h-4 w-4" aria-hidden="true" />
            )}
          </span>
        </button>

        {showTransparencyDrawer ? (
          <div className="border-t border-hairline px-5 py-5 tablet:px-6">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div
                role="tablist"
                aria-label="Tahap transparansi ekstraksi CV"
                className="inline-flex rounded-full border border-hairline bg-canvas p-1"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={transparencyTab === "raw"}
                  onClick={() => setTransparencyTab("raw")}
                  className={cn(
                    "min-h-[44px] cursor-pointer rounded-full px-3.5 text-xs font-bold transition-colors sm:min-h-[38px]",
                    transparencyTab === "raw"
                      ? "bg-surface text-ink shadow-card"
                      : "text-ink-muted hover:text-ink",
                  )}
                >
                  Tahap 1: Teks PDF
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={transparencyTab === "structured"}
                  onClick={() => setTransparencyTab("structured")}
                  className={cn(
                    "min-h-[44px] cursor-pointer rounded-full px-3.5 text-xs font-bold transition-colors sm:min-h-[38px]",
                    transparencyTab === "structured"
                      ? "bg-surface text-ink shadow-card"
                      : "text-ink-muted hover:text-ink",
                  )}
                >
                  Tahap 2: Profil Terstruktur
                </button>
              </div>

              <span className="text-xs text-ink-secondary">
                File: <strong className="text-ink">{cv.fileName ?? "cv.pdf"}</strong> ·{" "}
                <span className="tnum-strict font-semibold text-ink">{cv.rawText.length}</span>{" "}
                karakter
              </span>
            </div>

            {transparencyTab === "raw" ? (
              <div className="mt-4 max-h-[320px] overflow-y-auto rounded-xl border border-hairline bg-canvas p-4">
                <pre className="whitespace-pre-wrap break-words font-mono text-xs leading-relaxed text-ink-secondary">
                  {cv.rawText || "Teks mentah PDF tidak tersedia."}
                </pre>
              </div>
            ) : (
              <div className="mt-4 space-y-4">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="rounded-xl border border-hairline bg-canvas p-3.5">
                    <p className="text-[11px] font-bold uppercase tracking-wide text-ink-muted">
                      Identitas Terekstrak
                    </p>
                    <div className="mt-2 space-y-1.5 text-xs text-ink-secondary">
                      <p className="flex items-center gap-2">
                        <User className="h-3.5 w-3.5 shrink-0 text-crimson" aria-hidden="true" />
                        <span className="font-semibold text-ink">
                          {hideIdentity
                            ? "Disembunyikan di kartu bagikan"
                            : cv.parsedProfile.identity?.full_name?.trim() || "Tidak tercantum"}
                        </span>
                      </p>
                      <p className="flex items-center gap-2">
                        <Mail className="h-3.5 w-3.5 shrink-0 text-crimson" aria-hidden="true" />
                        <span className="break-all">
                          {hideIdentity
                            ? "Disembunyikan di kartu bagikan"
                            : cv.parsedProfile.identity?.email?.trim() || "Tidak tercantum"}
                        </span>
                      </p>
                      <p className="flex items-center gap-2">
                        <Phone className="h-3.5 w-3.5 shrink-0 text-crimson" aria-hidden="true" />
                        <span>
                          {hideIdentity
                            ? "Disembunyikan di kartu bagikan"
                            : cv.parsedProfile.identity?.phone?.trim() || "Tidak tercantum"}
                        </span>
                      </p>
                      <p className="flex items-center gap-2">
                        <MapPin className="h-3.5 w-3.5 shrink-0 text-crimson" aria-hidden="true" />
                        <span>
                          {hideIdentity
                            ? "Disembunyikan di kartu bagikan"
                            : cv.parsedProfile.identity?.location?.trim() || "Tidak tercantum"}
                        </span>
                      </p>
                    </div>
                  </div>

                  <div className="rounded-xl border border-hairline bg-canvas p-3.5">
                    <p className="text-[11px] font-bold uppercase tracking-wide text-ink-muted">
                      Ringkasan Profil &amp; Target
                    </p>
                    <div className="mt-2 space-y-1.5 text-xs text-ink-secondary">
                      <p className="flex items-center gap-2">
                        <Briefcase
                          className="h-3.5 w-3.5 shrink-0 text-crimson"
                          aria-hidden="true"
                        />
                        <span>
                          Target:{" "}
                          <strong className="text-ink">{cv.targetRole ?? "Otomatis"}</strong>
                        </span>
                      </p>
                      <p className="flex items-center gap-2">
                        <GraduationCap
                          className="h-3.5 w-3.5 shrink-0 text-crimson"
                          aria-hidden="true"
                        />
                        <span>
                          Pengalaman:{" "}
                          {typeof cv.parsedProfile.years_of_experience === "number" ? (
                            <strong className="text-ink">
                              <span className="tnum-strict">
                                {cv.parsedProfile.years_of_experience}
                              </span>{" "}
                              tahun
                            </strong>
                          ) : (
                            "Belum terdeteksi"
                          )}
                        </span>
                      </p>
                      <p className="text-xs text-ink-secondary">
                        Industri:{" "}
                        <strong className="text-ink">
                          {cv.parsedProfile.primary_industry?.trim() || "Umum / Lintas Bidang"}
                        </strong>
                      </p>
                    </div>
                  </div>
                </div>

                <div>
                  <p className="text-xs font-bold uppercase tracking-wide text-ink-muted">
                    Skill Terekstrak (
                    <span className="tnum-strict">{cv.parsedProfile.skills.length}</span>)
                  </p>
                  {cv.parsedProfile.skills.length > 0 ? (
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {cv.parsedProfile.skills.map((skill) => (
                        <Chip key={skill} variant="crimson">
                          {skill}
                        </Chip>
                      ))}
                    </div>
                  ) : (
                    <p className="mt-1 text-xs text-ink-secondary">
                      Belum ada daftar skill spesifik yang terdeteksi.
                    </p>
                  )}
                </div>
              </div>
            )}
          </div>
        ) : null}
      </section>
    </div>
  );
}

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
  MessageCircle,
  Phone,
  Share2,
  Shuffle,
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

const SHARE_QUOTES = [
  "jujur kalo cv serapi ini masih di-ghosting, berarti semesta lagi nyelametin lo dari kantor red flag.",
  "niatnya cuma benerin format biar kebaca ats, malah jadi keliatan kelewat proper buat dianggurin.",
  "yang lain masih antre rame-rame, cv ini udah kayak angsa di tengah kolam. bersih, rapi, mustahil kelewat.",
  "kalem kayak matcha latte, tapi nampol pas nyampe meja user. ga bertele-tele, isinya daging semua.",
  "bukan mau overclaim, tapi skor segini udah sah masuk watchlist hrd sebelum jam makan siang.",
  "dulu cv isinya curhat panjang, sekarang tiap baris ada angkanya. rekruter tinggal kirim link gmeet.",
  "visual boleh kalem, tapi impact kerjaan di cv ini teriak keras banget buat langsung dipanggil user.",
  "daripada nebak-nebak kenapa ga dipanggil, mending langsung bedah dan bawa pulang skor segini ke story.",
  "keseimbangan pengalaman dan skill-nya pas kayak kopi susu pagi: bikin melek, anti bikin ngantuk pas screening.",
  "tiap kata kerjanya niat, metriknya kebaca jelas. tinggal duduk manis sambil nunggu jadwal interview masuk.",
] as const;

function computeInitialQuoteIdx(cv: CvProfileClientDto): number {
  const seedStr = `${cv.parsedProfile.identity?.email || cv.parsedProfile.identity?.full_name || "karir"}|${Math.round(cv.overallScore)}`;
  let hash = 0;
  for (let i = 0; i < seedStr.length; i += 1) {
    hash = ((hash << 5) - hash + seedStr.charCodeAt(i)) | 0;
  }
  return Math.abs(hash) % SHARE_QUOTES.length;
}

const SHARE_THEME_OPTIONS: ReadonlyArray<{
  id: CardTheme;
  label: string;
  swatchClass: string;
}> = [
  { id: "obsidian", label: "Obsidian", swatchClass: "bg-obsidian border-white/50" },
  { id: "crimson", label: "Crimson", swatchClass: "bg-crimson border-white/50" },
  { id: "editorial", label: "Editorial", swatchClass: "bg-surface border-border-strong" },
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

function drawCanvasStar(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number) {
  ctx.beginPath();
  for (let i = 0; i < 10; i += 1) {
    const rad = i % 2 === 0 ? r : r * 0.44;
    const ang = -Math.PI / 2 + (i * Math.PI) / 5;
    const px = cx + Math.cos(ang) * rad;
    const py = cy + Math.sin(ang) * rad;
    if (i === 0) {
      ctx.moveTo(px, py);
    } else {
      ctx.lineTo(px, py);
    }
  }
  ctx.closePath();
  ctx.fill();
}

function drawFolderTabCardPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  tabW: number,
  tabH: number,
  r: number,
  rTab: number,
  rInner: number,
) {
  const tabX = x + w - tabW;
  ctx.beginPath();
  ctx.moveTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.lineTo(tabX - rInner, y);
  ctx.quadraticCurveTo(tabX, y, tabX, y - rInner);
  ctx.lineTo(tabX, y - tabH + rTab);
  ctx.quadraticCurveTo(tabX, y - tabH, tabX + rTab, y - tabH);
  ctx.lineTo(x + w - rTab, y - tabH);
  ctx.quadraticCurveTo(x + w, y - tabH, x + w, y - tabH + rTab);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.closePath();
}

function renderShareCardCanvas(
  canvas: HTMLCanvasElement,
  cv: CvProfileClientDto,
  format: CardFormat,
  theme: CardTheme,
  hideIdentity: boolean,
  quoteText: string,
  appHost = "latihkarir.id",
) {
  const isStory = format === "story";
  const W = 1080;
  const H = isStory ? 1920 : 1080;
  if (canvas.width !== W) {
    canvas.width = W;
  }
  if (canvas.height !== H) {
    canvas.height = H;
  }

  const ctx = canvas.getContext("2d");
  if (!ctx) {
    return;
  }

  const FONT =
    '"Schibsted Grotesk", "Plus Jakarta Sans", "Inter", system-ui, -apple-system, sans-serif';
  const isEd = theme === "editorial";
  const isCrim = theme === "crimson";

  // 1. Base Gradient
  const grad = ctx.createLinearGradient(0, 0, W, H);
  if (isCrim) {
    grad.addColorStop(0, "#8F0000");
    grad.addColorStop(0.52, "#C50000");
    grad.addColorStop(1, "#E70000");
  } else if (isEd) {
    grad.addColorStop(0, "#FFFFFF");
    grad.addColorStop(1, "#F3F4F6");
  } else {
    grad.addColorStop(0, "#0E0E10");
    grad.addColorStop(0.58, "#260707");
    grad.addColorStop(1, "#990000");
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

  // 2. Ambient Radial Glows & Geometric Background Lines
  const topGlow = ctx.createRadialGradient(W * 0.86, H * 0.14, 10, W * 0.86, H * 0.14, W * 0.46);
  topGlow.addColorStop(
    0,
    isCrim ? "rgba(255,255,255,0.16)" : isEd ? "rgba(231,0,0,0.09)" : "rgba(231,0,0,0.32)",
  );
  topGlow.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = topGlow;
  ctx.fillRect(0, 0, W, H);

  const botGlow = ctx.createRadialGradient(W * 0.14, H * 0.88, 10, W * 0.14, H * 0.88, W * 0.42);
  botGlow.addColorStop(0, isEd ? "rgba(20,20,20,0.06)" : "rgba(255,255,255,0.10)");
  botGlow.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = botGlow;
  ctx.fillRect(0, 0, W, H);

  ctx.strokeStyle = isEd ? "rgba(197,0,0,0.08)" : "rgba(255,255,255,0.08)";
  ctx.lineWidth = 2;
  for (const ox of [-40, 300, 640]) {
    ctx.beginPath();
    ctx.moveTo(ox, H);
    ctx.lineTo(ox + (isStory ? 520 : 420), 0);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.arc(W - 110, 120, 140, 0, Math.PI * 2);
  ctx.stroke();

  const pad = 76;
  const topY = isStory ? 118 : 66;
  const textMain = isEd ? "#141414" : "#FFFFFF";
  const textSub = isEd ? "#52525B" : "rgba(255,255,255,0.78)";
  const accentFill = isEd ? "#C50000" : "#FFFFFF";

  // 3. Brand Mark (Monogram LK) + Latih Karir
  const markSize = 44;
  ctx.fillStyle = isEd ? "#DC2626" : "#FFFFFF";
  drawRoundedRect(ctx, pad, topY, markSize, markSize, 11);
  ctx.fill();

  if (typeof Path2D !== "undefined") {
    ctx.save();
    ctx.translate(pad, topY);
    ctx.scale(markSize / 64, markSize / 64);
    ctx.fillStyle = isEd ? "#FFFFFF" : "#DC2626";
    ctx.fill(new Path2D(BRAND_MARK_L_PATH));
    ctx.fillStyle = isEd ? "#FCA5A5" : "#991B1B";
    ctx.fill(new Path2D(BRAND_MARK_K_PATH));
    ctx.restore();
  }

  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
  ctx.fillStyle = textMain;
  ctx.font = `800 32px ${FONT}`;
  ctx.fillText("Latih Karir", pad + markSize + 14, topY + 33);

  // 4. Poster Display Title & Auto-Measured Target Pill
  ctx.font = `900 ${isStory ? "74" : "66"}px ${FONT}`;
  ctx.fillText("SKOR CV KAMU!", pad, topY + (isStory ? 132 : 114));

  const targetRoleText = cv.targetRole?.trim() || "Karier Impian";
  const targetLabel = `Target: ${targetRoleText}`;
  ctx.font = `700 22px ${FONT}`;
  const maxPillW = W - pad * 2 - 210;
  const pillW = Math.min(ctx.measureText(targetLabel).width + 44, maxPillW);
  const pillY = topY + (isStory ? 156 : 136);
  ctx.fillStyle = isEd ? "#FEF2F2" : "rgba(255,255,255,0.14)";
  drawRoundedRect(ctx, pad, pillY, pillW, 44, 22);
  ctx.fill();
  ctx.strokeStyle = isEd ? "#FECACA" : "rgba(255,255,255,0.24)";
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = isEd ? "#C50000" : "#FFFFFF";
  ctx.fillText(targetLabel, pad + 22, pillY + 30, pillW - 44);

  // 5. Line-Art Rocket with Short Curved Trail (Top Right, Never Overlaps Quote)
  ctx.save();
  ctx.translate(W - pad - 148, topY - 6);
  ctx.strokeStyle = isEd ? "#C50000" : isCrim ? "rgba(255,255,255,0.9)" : "#FCA5A5";
  ctx.lineWidth = 4;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.beginPath();
  ctx.moveTo(74, 10);
  ctx.quadraticCurveTo(44, 42, 48, 92);
  ctx.lineTo(74, 104);
  ctx.lineTo(100, 92);
  ctx.quadraticCurveTo(104, 42, 74, 10);
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(74, 54, 11.5, 0, Math.PI * 2);
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(48, 76);
  ctx.lineTo(30, 96);
  ctx.lineTo(48, 92);
  ctx.moveTo(100, 76);
  ctx.lineTo(118, 96);
  ctx.lineTo(100, 92);
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(62, 104);
  ctx.lineTo(74, 118);
  ctx.lineTo(86, 104);
  ctx.stroke();

  ctx.beginPath();
  ctx.setLineDash([7, 7]);
  ctx.moveTo(67, 126);
  ctx.quadraticCurveTo(50, 160, 68, 192);
  ctx.stroke();

  ctx.globalAlpha = 0.65;
  ctx.beginPath();
  ctx.setLineDash([]);
  ctx.moveTo(83, 128);
  ctx.quadraticCurveTo(96, 158, 82, 188);
  ctx.stroke();
  ctx.restore();

  // 6. Open Editorial Quote (Organic Typography without Box Border)
  const qY = topY + (isStory ? 260 : 210);
  ctx.fillStyle = isCrim
    ? "rgba(255,255,255,0.42)"
    : isEd
      ? "rgba(231,0,0,0.34)"
      : "rgba(231,0,0,0.68)";
  ctx.font = `900 ${isStory ? "80" : "72"}px Georgia, serif`;
  ctx.fillText("\u201c", pad - 4, qY + 52);

  ctx.fillStyle = textMain;
  ctx.font = `700 ${isStory ? "32" : "27"}px ${FONT}`;
  const qLines = wrapTextLines(ctx, quoteText, W - pad * 2 - 52, isStory ? 4 : 3);
  qLines.forEach((line, idx) => {
    ctx.fillText(line, pad + 48, qY + 34 + idx * (isStory ? 46 : 37));
  });

  // 7. Staggered 2-Col Bento Stat Mosaic
  const bentoTop = isStory ? 600 : 418;
  const colW = (W - pad * 2 - 28) / 2;
  const tileH = isStory ? 256 : 148;
  const gapY = isStory ? 28 : 18;
  const leftOffset = isStory ? 46 : 36;
  const bentoItems = [
    {
      x: pad,
      y: bentoTop + leftOffset,
      val: String(Math.round(cv.sectionScores.profile_contact)),
      lbl: "Profil & Kontak",
      hi: false,
    },
    {
      x: pad,
      y: bentoTop + leftOffset + tileH + gapY,
      val: String(Math.round(cv.sectionScores.education_achievements)),
      lbl: "Pendidikan",
      hi: false,
    },
    {
      x: pad + colW + 28,
      y: bentoTop,
      val: String(Math.round(cv.sectionScores.work_experience)),
      lbl: "Pengalaman",
      hi: false,
    },
    {
      x: pad + colW + 28,
      y: bentoTop + tileH + gapY,
      val: String(Math.round(cv.sectionScores.skills_target_fit)),
      lbl: "Skill & Target",
      hi: true,
    },
  ];

  for (const it of bentoItems) {
    ctx.save();
    if (it.hi) {
      ctx.translate(it.x + colW / 2, it.y + tileH / 2);
      ctx.rotate(-0.026);
      ctx.translate(-(it.x + colW / 2), -(it.y + tileH / 2));
      ctx.shadowColor = isEd ? "rgba(20,20,20,0.22)" : "rgba(14,14,16,0.34)";
      ctx.shadowBlur = 26;
      ctx.shadowOffsetY = 12;
      ctx.fillStyle = isCrim || isEd ? "#141414" : "#E70000";
    } else {
      ctx.shadowColor = isEd ? "rgba(20,20,20,0.06)" : "rgba(0,0,0,0.18)";
      ctx.shadowBlur = 18;
      ctx.shadowOffsetY = 8;
      ctx.fillStyle = isEd ? "#FFFFFF" : "rgba(255,255,255,0.07)";
    }
    drawRoundedRect(ctx, it.x, it.y, colW, tileH, 26);
    ctx.fill();
    ctx.shadowColor = "transparent";
    if (!it.hi) {
      ctx.strokeStyle = isEd ? "#E4E6EB" : "rgba(255,255,255,0.20)";
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    ctx.fillStyle = it.hi ? "#FFFFFF" : textMain;
    ctx.font = `900 ${isStory ? "76" : "56"}px ${FONT}`;
    ctx.fillText(it.val, it.x + 30, it.y + (isStory ? 112 : 78));
    ctx.fillStyle = it.hi ? "rgba(255,255,255,0.88)" : textSub;
    ctx.font = `700 ${isStory ? "26" : "23"}px ${FONT}`;
    ctx.fillText(it.lbl, it.x + 30, it.y + tileH - (isStory ? 38 : 28));
    ctx.restore();
  }

  // 8. White Folder-Tab Trophy Score Card (Single Continuous Path + Balanced Layout)
  const overallScore = Math.max(0, Math.min(100, Math.round(cv.overallScore)));
  const tierLabel = overallScore >= 85 ? "Top 25%" : overallScore >= 75 ? "Optimal" : "Proses";
  const trW = isStory ? 468 : 414;
  const trH = isStory ? 160 : 136;
  const tabW = isStory ? 278 : 248;
  const tabH = isStory ? 48 : 42;
  const trX = W - pad - trW;
  const trY = isStory ? 1316 : 792;

  ctx.save();
  ctx.translate(trX + trW / 2, trY + trH / 2);
  ctx.rotate(0.02);
  ctx.translate(-(trX + trW / 2), -(trY + trH / 2));

  ctx.shadowColor = isEd ? "rgba(20,20,20,0.12)" : "rgba(14,14,16,0.28)";
  ctx.shadowBlur = 28;
  ctx.shadowOffsetY = 12;
  ctx.fillStyle = "#FFFFFF";
  drawFolderTabCardPath(
    ctx,
    trX,
    trY,
    trW,
    trH,
    tabW,
    tabH,
    isStory ? 26 : 24,
    isStory ? 20 : 18,
    isStory ? 16 : 14,
  );
  ctx.fill();
  ctx.shadowColor = "transparent";

  if (isEd) {
    ctx.strokeStyle = "#E4E6EB";
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  // Centered Tab Star + Label
  const tabLabel = "Latih Karir \u00b7 Verified";
  const tabX = trX + trW - tabW;
  ctx.font = `800 ${isStory ? "19" : "17"}px ${FONT}`;
  const tabLabelW = ctx.measureText(tabLabel).width;
  const tabStarR = isStory ? 9.5 : 8.5;
  const tabGap = 9;
  const tabTotalW = tabStarR * 2 + tabGap + tabLabelW;
  const tabStartX = tabX + (tabW - tabTotalW) / 2;
  const tabMidY = trY - tabH / 2 + 2;

  ctx.fillStyle = "#C50000";
  drawCanvasStar(ctx, tabStartX + tabStarR, tabMidY, tabStarR);
  ctx.textBaseline = "middle";
  ctx.fillText(tabLabel, tabStartX + tabStarR * 2 + tabGap, tabMidY + 1);

  // Large Score (Left, Vertically Centered)
  ctx.fillStyle = "#141414";
  ctx.font = `900 ${isStory ? "92" : "80"}px ${FONT}`;
  ctx.fillText(String(overallScore), trX + (isStory ? 34 : 30), trY + trH / 2 + 4);
  ctx.textBaseline = "alphabetic";

  // Tier + 5 Crimson Star Badges (Right, Even Padding)
  const metaX = trX + (isStory ? 194 : 174);
  ctx.fillStyle = "#141414";
  ctx.font = `800 ${isStory ? "26" : "23"}px ${FONT}`;
  ctx.fillText(tierLabel, metaX, trY + (isStory ? 62 : 52));

  const boxSize = isStory ? 40 : 36;
  const boxGap = isStory ? 8 : 7;
  const boxY = trY + (isStory ? 79 : 67);
  for (let s = 0; s < 5; s += 1) {
    const bx = metaX + s * (boxSize + boxGap);
    ctx.fillStyle = "#C50000";
    drawRoundedRect(ctx, bx, boxY, boxSize, boxSize, 9);
    ctx.fill();
    ctx.fillStyle = "#FFFFFF";
    drawCanvasStar(ctx, bx + boxSize / 2, boxY + boxSize / 2 + 1, isStory ? 12.5 : 11);
  }
  ctx.restore();

  // 9. Divider Line & Auto-Fitted Campaign CTA Footer (Safe Margin on IG Story 9:16)
  const footLineY = isStory ? 1630 : 964;
  ctx.strokeStyle = isEd ? "#E4E6EB" : "rgba(255,255,255,0.16)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(pad, footLineY);
  ctx.lineTo(W - pad, footLineY);
  ctx.stroke();

  const rawCandidateName = cv.parsedProfile.identity?.full_name?.trim() || "Kandidat Latih Karir";
  const privText = hideIdentity
    ? "Identitas disamarkan \u00b7 Standar Rekruter"
    : `${rawCandidateName} \u00b7 Standar Rekruter`;
  const cleanHost = appHost.trim() || "latihkarir.id";
  const ctaText = `Cek skor CV-mu \u2192 ${cleanHost}/cv`;

  ctx.font = `800 22px ${FONT}`;
  const ctaW = Math.min(ctx.measureText(ctaText).width + 52, W - pad * 2);
  const ctaH = 54;

  ctx.font = `600 21px ${FONT}`;
  const privW = ctx.measureText(privText).width;
  const fitsRow = privW + ctaW + 24 <= W - pad * 2;

  if (isStory && !fitsRow) {
    ctx.fillStyle = textSub;
    ctx.fillText(privText, pad, footLineY + 56, W - pad * 2);
    const ctaY = footLineY + 84;
    ctx.fillStyle = accentFill;
    drawRoundedRect(ctx, pad, ctaY, ctaW, ctaH, 27);
    ctx.fill();
    ctx.fillStyle = isEd ? "#FFFFFF" : "#C50000";
    ctx.font = `800 22px ${FONT}`;
    ctx.textAlign = "center";
    ctx.fillText(ctaText, pad + ctaW / 2, ctaY + 35);
    ctx.textAlign = "left";
  } else {
    const rowY = isStory ? footLineY + 78 : 1018;
    ctx.fillStyle = textSub;
    ctx.font = `600 21px ${FONT}`;
    ctx.fillText(privText, pad, rowY, W - pad * 2 - ctaW - 20);

    const ctaX = W - pad - ctaW;
    const ctaY = rowY - 36;
    ctx.fillStyle = accentFill;
    drawRoundedRect(ctx, ctaX, ctaY, ctaW, ctaH, 27);
    ctx.fill();
    ctx.fillStyle = isEd ? "#FFFFFF" : "#C50000";
    ctx.font = `800 22px ${FONT}`;
    ctx.textAlign = "center";
    ctx.fillText(ctaText, ctaX + ctaW / 2, rowY - 1);
    ctx.textAlign = "left";
  }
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
  const [quoteIdx, setQuoteIdx] = useState<number>(() => computeInitialQuoteIdx(cv));
  const [hideIdentity, setHideIdentity] = useState(true);
  const quoteText = SHARE_QUOTES[quoteIdx] ?? SHARE_QUOTES[0];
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
    renderShareCardCanvas(canvas, cv, format, theme, hideIdentity, quoteText, appHost);

    let cancelled = false;
    if (typeof document !== "undefined" && document.fonts?.ready) {
      void document.fonts.ready
        .then(() => {
          if (!cancelled && canvasRef.current) {
            renderShareCardCanvas(
              canvasRef.current,
              cv,
              format,
              theme,
              hideIdentity,
              quoteText,
              appHost,
            );
          }
        })
        .catch(() => undefined);
    }

    return () => {
      cancelled = true;
    };
  }, [appHost, cv, format, hideIdentity, quoteText, theme]);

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
    renderShareCardCanvas(canvas, cv, format, theme, hideIdentity, quoteText, appHost);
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
        renderShareCardCanvas(canvas, cv, format, theme, hideIdentity, quoteText, appHost);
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

          <div className="flex items-center justify-center">
            <canvas
              ref={canvasRef}
              aria-label={`Pratinjau kartu skor AI CV Review ${roundedScore} dari 100`}
              className={cn(
                "h-auto w-full rounded-[20px] transition-all",
                theme === "editorial"
                  ? "border border-hairline shadow-[0_16px_34px_rgba(20,20,20,0.08)]"
                  : "shadow-[0_20px_42px_rgba(14,14,16,0.2)]",
                format === "square" ? "max-w-[390px] aspect-square" : "max-w-[264px] aspect-[9/16]",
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

            {/* 3. Kalimat Karier & Privasi */}
            <div>
              <h2 className="text-xs font-extrabold tracking-[0.04em] text-ink-secondary uppercase">
                3. Kalimat Karier &amp; Privasi
              </h2>

              <button
                type="button"
                onClick={() => setQuoteIdx((prev) => (prev + 1) % SHARE_QUOTES.length)}
                className="mt-2 inline-flex min-h-[40px] w-full cursor-pointer items-center justify-center gap-2 rounded-[12px] border border-crimson-border bg-crimson-soft px-3 py-2 text-[12.5px] font-extrabold text-crimson transition-colors hover:border-crimson hover:bg-crimson/15 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-crimson"
              >
                <Shuffle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>
                  Acak Kalimat ({quoteIdx + 1}/{SHARE_QUOTES.length})
                </span>
              </button>

              <button
                type="button"
                aria-pressed={hideIdentity}
                aria-label="Sembunyikan Nama dan Kontak"
                onClick={() => setHideIdentity((prev) => !prev)}
                className={cn(
                  "mt-2 flex w-full cursor-pointer items-center justify-between gap-3 rounded-[14px] border p-3.5 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-crimson",
                  hideIdentity
                    ? "border-crimson-border bg-crimson-soft/60"
                    : "border-hairline bg-surface-input hover:bg-surface",
                )}
              >
                <div className="flex min-w-0 items-start gap-2.5">
                  <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-surface text-crimson shadow-xs">
                    {hideIdentity ? (
                      <EyeOff className="h-4 w-4" aria-hidden="true" />
                    ) : (
                      <Eye className="h-4 w-4" aria-hidden="true" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <strong className="block text-[13px] font-extrabold text-ink">
                      Sembunyikan Nama &amp; Kontak
                    </strong>
                    <span className="mt-0.5 block text-[11.5px] leading-snug text-ink-secondary">
                      Email, HP &amp; nama disamarkan otomatis pada gambar PNG.
                    </span>
                  </div>
                </div>
                <span
                  className={cn(
                    "shrink-0 rounded-full px-2.5 py-1 text-[11px] font-extrabold",
                    hideIdentity
                      ? "bg-crimson text-white"
                      : "bg-surface text-ink-muted border border-hairline",
                  )}
                >
                  {hideIdentity ? "Aktif" : "Nonaktif"}
                </span>
              </button>
            </div>
          </div>

          {/* 4. Bagikan ke Sosmed */}
          <div className="rounded-[22px] border border-border bg-surface p-5 shadow-card tablet:p-6">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-xs font-extrabold tracking-[0.04em] text-ink-secondary uppercase">
                  4. Bagikan ke Sosmed
                </h2>
                <p className="mt-1 text-xs text-ink-secondary">
                  Unduh kartu PNG beresolusi tinggi atau bagikan langsung ke media sosial pilihanmu.
                </p>
              </div>
              <Share2 className="h-5 w-5 shrink-0 text-crimson" aria-hidden="true" />
            </div>

            <div className="mt-4 space-y-2.5">
              <Button
                variant="primary"
                size="lg"
                disabled={submittingChannel !== null}
                onClick={handleDownloadPng}
                className="min-h-[46px] w-full justify-center"
              >
                <Download className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>
                  {submittingChannel === "png_download"
                    ? "Memproses PNG..."
                    : "Unduh Kartu PNG Siap Upload"}
                </span>
              </Button>

              {canNativeShare ? (
                <Button
                  variant="soft"
                  size="lg"
                  disabled={submittingChannel !== null}
                  onClick={handleNativeShare}
                  className="min-h-[44px] w-full justify-center"
                >
                  <Share2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>Bagikan Lewat Aplikasi Lain (WhatsApp, IG, dll.)</span>
                </Button>
              ) : null}

              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                <a
                  href={`https://wa.me/?text=${encodeURIComponent(summaryText)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => {
                    void recordUnlock("copy_text");
                  }}
                  className={buttonVariants({
                    variant: "secondary",
                    size: "md",
                    className: "min-h-[40px] justify-center gap-1.5 text-xs font-bold",
                  })}
                >
                  <MessageCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>WhatsApp</span>
                </a>

                <Button
                  variant="secondary"
                  size="md"
                  disabled={submittingChannel !== null}
                  onClick={handleShareLinkedIn}
                  className="min-h-[40px] justify-center gap-1.5 text-xs font-bold"
                >
                  <ExternalLink className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>LinkedIn</span>
                </Button>

                <Button
                  variant="secondary"
                  size="md"
                  disabled={submittingChannel !== null}
                  onClick={handleShareX}
                  className="min-h-[40px] justify-center gap-1.5 text-xs font-bold"
                >
                  <Share2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>X</span>
                </Button>

                <Button
                  variant="secondary"
                  size="md"
                  disabled={submittingChannel !== null}
                  onClick={handleCopyText}
                  className="min-h-[40px] justify-center gap-1.5 text-xs font-bold"
                >
                  {unlockedChannel === "copy_text" && isUnlocked ? (
                    <Check className="h-3.5 w-3.5 shrink-0 text-match" aria-hidden="true" />
                  ) : (
                    <Copy className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  )}
                  <span>Salin Caption</span>
                </Button>
              </div>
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

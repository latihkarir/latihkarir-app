"use client";

import type { InterviewDebriefReport, InterviewPersonaKey } from "@lamarin/db";
import {
  AlertTriangle,
  ArrowLeft,
  Calendar,
  Camera,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Download,
  Flame,
  HelpCircle,
  MessageSquareQuote,
  Mic,
  RotateCcw,
  Sparkles,
  Target,
} from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { cn } from "@/components/ui/cn";

export interface DebriefPersonaMeta {
  key: InterviewPersonaKey;
  name: string;
  badge: string;
  roleTitle: string;
  accentHex: string;
}

export interface InterviewDebriefViewProps {
  report: InterviewDebriefReport;
  persona: DebriefPersonaMeta;
  targetRole: string;
  elapsedSeconds: number;
  onStartNew: () => void;
  onBackToLobby: () => void;
}

const VERDICT_META = {
  hire: {
    label: "Siap Lanjut",
    bg: "bg-[#DCFCE7]",
    text: "text-[#15803D]",
    border: "border-[#86EFAC]",
  },
  consider: {
    label: "Dipertimbangkan",
    bg: "bg-[#FFFBEB]",
    text: "text-[#B45309]",
    border: "border-[#FDE68A]",
  },
  no_hire: {
    label: "Perlu Latihan",
    bg: "bg-[#FFF1F2]",
    text: "text-[#BE123C]",
    border: "border-[#FECDD3]",
  },
} as const;

const STAR_STYLE = {
  strong: "bg-[#DCFCE7] text-[#15803D] border-[#86EFAC]",
  weak: "bg-[#FFFBEB] text-[#B45309] border-[#FDE68A]",
  missing: "bg-[#FFF1F2] text-[#BE123C] border-[#FECDD3]",
} as const;

function scoreBarColor(score: number): string {
  if (score >= 80) return "bg-[#15803D]";
  if (score >= 65) return "bg-[#C50000]";
  if (score >= 50) return "bg-[#F59E0B]";
  return "bg-[#BE123C]";
}

async function loadRobotBustImage(): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = "/interview-avatars/lk-robot-bust.webp";
  });
}

function drawRoastRobotFace(
  ctx: CanvasRenderingContext2D,
  vx: number,
  vy: number,
  vw: number,
  vh: number,
  score: number,
  personaKey: InterviewPersonaKey,
) {
  const s = (x: number, y: number): [number, number] => [vx + (x / 300) * vw, vy + (y / 220) * vh];
  ctx.save();
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  const isAngry = personaKey === "raka" || score < 45;
  const isWarm = score >= 75 && personaKey !== "raka";
  const color = isAngry
    ? "#FF2A3D"
    : personaKey === "bima"
      ? "#38BDF8"
      : personaKey === "dian"
        ? "#FBBF24"
        : "#FFFFFF";

  ctx.shadowColor = color;
  ctx.shadowBlur = 16;
  ctx.fillStyle = color;
  ctx.strokeStyle = color;

  if (isAngry) {
    // V-cut angry eyes
    const drawPoly = (pts: [number, number][]) => {
      ctx.beginPath();
      pts.forEach(([x, y], idx) => {
        const [px, py] = s(x, y);
        if (idx === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      });
      ctx.closePath();
      ctx.fill();
    };
    drawPoly([
      [48, 60],
      [124, 96],
      [116, 120],
      [56, 104],
    ]);
    drawPoly([
      [252, 60],
      [176, 96],
      [184, 120],
      [244, 104],
    ]);
    // Jagged mouth bars
    const heights = [20, 44, 30, 52, 36, 46, 22];
    const bw = (9 / 300) * vw;
    const gap = (8 / 300) * vw;
    const totalW = heights.length * bw + (heights.length - 1) * gap;
    const [cx, cy] = s(150, 162);
    heights.forEach((h, i) => {
      const hh = (h / 220) * vh;
      ctx.fillRect(cx - totalW / 2 + i * (bw + gap), cy - hh / 2, bw, hh);
    });
  } else if (isWarm) {
    ctx.lineWidth = (15 / 300) * vw;
    const drawArc = (x0: number, cx0: number, x1: number) => {
      const [p0x, p0y] = s(x0, 98);
      const [pcx, pcy] = s(cx0, 58);
      const [p1x, p1y] = s(x1, 98);
      ctx.beginPath();
      ctx.moveTo(p0x, p0y);
      ctx.quadraticCurveTo(pcx, pcy, p1x, p1y);
      ctx.stroke();
    };
    drawArc(52, 84, 116);
    drawArc(184, 216, 248);
    // Warm smile
    ctx.lineWidth = (9 / 300) * vw;
    const [m0x, m0y] = s(112, 148);
    const [mcx, mcy] = s(150, 178);
    const [m1x, m1y] = s(188, 148);
    ctx.beginPath();
    ctx.moveTo(m0x, m0y);
    ctx.quadraticCurveTo(mcx, mcy, m1x, m1y);
    ctx.stroke();
  } else {
    // Analytical / skeptical smirk
    ctx.lineWidth = (8 / 300) * vw;
    const [lbx0, lby0] = s(52, 58);
    const [lbx1, lby1] = s(118, 52);
    ctx.beginPath();
    ctx.moveTo(lbx0, lby0);
    ctx.lineTo(lbx1, lby1);
    ctx.stroke();
    const [rbx0, rby0] = s(184, 62);
    const [rbx1, rby1] = s(246, 58);
    ctx.beginPath();
    ctx.moveTo(rbx0, rby0);
    ctx.lineTo(rbx1, rby1);
    ctx.stroke();
    const [ex1, ey1] = s(62, 82);
    const [ex2, ey2] = s(188, 82);
    ctx.fillRect(ex1, ey1, (48 / 300) * vw, (20 / 220) * vh);
    ctx.fillRect(ex2, ey2, (48 / 300) * vw, (20 / 220) * vh);
    const [m0x, m0y] = s(106, 158);
    const [m1x, m1y] = s(196, 146);
    ctx.beginPath();
    ctx.moveTo(m0x, m0y);
    ctx.lineTo(m1x, m1y);
    ctx.stroke();
  }

  ctx.restore();
}

async function downloadRoastCardPng(
  report: InterviewDebriefReport,
  persona: DebriefPersonaMeta,
  targetRole: string,
  format: "square" | "story" = "square",
) {
  const isStory = format === "story";
  const W = 1080;
  const H = isStory ? 1920 : 1080;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  // Dynamic persona studio background gradient
  const grad = ctx.createRadialGradient(
    isStory ? W / 2 : 780,
    isStory ? 560 : 260,
    80,
    W / 2,
    H / 2,
    isStory ? 1150 : 860,
  );
  if (persona.key === "raka") {
    grad.addColorStop(0, "#680A0A");
    grad.addColorStop(0.55, "#260306");
    grad.addColorStop(1, "#090203");
  } else if (persona.key === "bima") {
    grad.addColorStop(0, "#0C3554");
    grad.addColorStop(0.55, "#071724");
    grad.addColorStop(1, "#05080D");
  } else if (persona.key === "dian") {
    grad.addColorStop(0, "#5B2908");
    grad.addColorStop(0.55, "#1E0E04");
    grad.addColorStop(1, "#090605");
  } else {
    grad.addColorStop(0, "#5A161A");
    grad.addColorStop(0.55, "#1E0B0E");
    grad.addColorStop(1, "#090608");
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

  // Subtle frame
  ctx.strokeStyle = "rgba(255,255,255,0.16)";
  ctx.lineWidth = 3;
  ctx.strokeRect(56, 56, W - 112, H - 112);

  const robotImg = await loadRobotBustImage();

  if (isStory) {
    // === 9:16 VERTICAL STORY LAYOUT (1080x1920) ===
    const badgeText = `INTERVIEW · ${persona.badge.toUpperCase()}`;
    ctx.font = "700 26px system-ui, sans-serif";
    const bw = ctx.measureText(badgeText).width + 64;
    ctx.fillStyle = "rgba(255,255,255,0.14)";
    ctx.fillRect((W - bw) / 2, 130, bw, 58);
    ctx.fillStyle = "#FFFFFF";
    ctx.textAlign = "center";
    ctx.fillText(badgeText, W / 2, 169);

    if (robotImg) {
      const rw = 520;
      const rh = Math.round(rw * (896 / 960));
      const rx = (W - rw) / 2;
      const ry = 260;
      ctx.drawImage(robotImg, rx, ry, rw, rh);
      drawRoastRobotFace(
        ctx,
        rx + rw * 0.3097,
        ry + rh * 0.2176,
        rw * 0.3798,
        rh * 0.36,
        report.executive.overallScore,
        persona.key,
      );
    }

    ctx.fillStyle = "#FFFFFF";
    ctx.font = "800 180px system-ui, sans-serif";
    ctx.fillText(`${report.executive.overallScore}`, W / 2, 950);
    ctx.font = "700 36px system-ui, sans-serif";
    ctx.fillStyle = "rgba(255,255,255,0.82)";
    ctx.fillText(`/ 100 · ${report.executive.verdictLabel}`, W / 2, 1020, 880);
    ctx.font = "600 28px system-ui, sans-serif";
    ctx.fillStyle = "rgba(255,255,255,0.72)";
    ctx.fillText(`Posisi: ${targetRole.slice(0, 36)} · ${persona.name}`, W / 2, 1082, 880);

    ctx.fillStyle = "rgba(255,255,255,0.22)";
    ctx.fillRect(140, 1140, W - 280, 2);

    ctx.fillStyle = "#FFFFFF";
    ctx.font = "800 50px system-ui, sans-serif";
    const words = `“${report.executive.roastQuote}”`.split(/\s+/);
    let line = "";
    let y = 1260;
    for (const word of words) {
      const test = line ? `${line} ${word}` : word;
      if (ctx.measureText(test).width > 860 && line) {
        ctx.fillText(line, W / 2, y);
        line = word;
        y += 68;
        if (y > 1650) break;
      } else {
        line = test;
      }
    }
    if (line && y <= 1670) {
      ctx.fillText(line, W / 2, y);
    }

    ctx.fillStyle = "rgba(255,255,255,0.78)";
    ctx.font = "700 28px system-ui, sans-serif";
    ctx.fillText("Simulasi Wawancara AI · Latih Karir", W / 2, 1790);
    ctx.fillStyle = "#FCA5A5";
    ctx.font = "600 24px system-ui, sans-serif";
    ctx.fillText("latihkarir.id/interview", W / 2, 1834);
    ctx.textAlign = "left";
  } else {
    // === 1:1 FEED LAYOUT (1080x1080) ===
    if (robotImg) {
      const rw = 310;
      const rh = Math.round(rw * (896 / 960));
      const rx = 682;
      const ry = 92;
      ctx.drawImage(robotImg, rx, ry, rw, rh);
      drawRoastRobotFace(
        ctx,
        rx + rw * 0.3097,
        ry + rh * 0.2176,
        rw * 0.3798,
        rh * 0.36,
        report.executive.overallScore,
        persona.key,
      );
    }

    ctx.fillStyle = "rgba(255,255,255,0.14)";
    ctx.fillRect(96, 104, 360, 48);
    ctx.fillStyle = "#FFFFFF";
    ctx.font = "700 22px system-ui, sans-serif";
    ctx.fillText(`INTERVIEW · ${persona.badge.toUpperCase()}`, 122, 136);

    const scoreText = `${report.executive.overallScore}`;
    ctx.font = "800 128px system-ui, sans-serif";
    ctx.fillStyle = "#FFFFFF";
    ctx.fillText(scoreText, 96, 294);
    const scoreW = ctx.measureText(scoreText).width;
    ctx.font = "600 28px system-ui, sans-serif";
    ctx.fillStyle = "rgba(255,255,255,0.78)";
    ctx.fillText(
      `/ 100 · ${report.executive.verdictLabel}`,
      96 + scoreW + 16,
      282,
      560 - scoreW - 16,
    );

    ctx.font = "600 26px system-ui, sans-serif";
    ctx.fillStyle = "rgba(255,255,255,0.85)";
    ctx.fillText(`Posisi: ${targetRole.slice(0, 32)} · ${persona.name}`, 96, 362, 560);

    ctx.fillStyle = "rgba(255,255,255,0.22)";
    ctx.fillRect(96, 412, 888, 2);

    ctx.fillStyle = "#FFFFFF";
    ctx.font = "800 42px system-ui, sans-serif";
    const words = `“${report.executive.roastQuote}”`.split(/\s+/);
    let line = "";
    let y = 506;
    for (const word of words) {
      const test = line ? `${line} ${word}` : word;
      if (ctx.measureText(test).width > 880 && line) {
        ctx.fillText(line, 96, y);
        line = word;
        y += 58;
        if (y > 820) break;
      } else {
        line = test;
      }
    }
    if (line && y <= 840) {
      ctx.fillText(line, 96, y);
    }

    ctx.fillStyle = "rgba(255,255,255,0.72)";
    ctx.font = "600 24px system-ui, sans-serif";
    ctx.fillText("Simulasi Wawancara AI · Latih Karir", 96, 970);
  }

  const link = document.createElement("a");
  link.download = `rapor-wawancara-${persona.key}-${report.executive.overallScore}-${isStory ? "9x16" : "1x1"}.png`;
  link.href = canvas.toDataURL("image/png");
  link.click();
}

export function InterviewDebriefView({
  report,
  persona,
  targetRole,
  elapsedSeconds,
  onStartNew,
  onBackToLobby,
}: InterviewDebriefViewProps) {
  const [expandedTurn, setExpandedTurn] = useState<number | null>(
    report.turnReviews.length > 0 ? 0 : null,
  );
  const verdictMeta = VERDICT_META[report.executive.verdict];
  const mins = Math.floor(elapsedSeconds / 60);
  const secs = elapsedSeconds % 60;
  const formattedTime = `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;

  const dimensionRows = [
    {
      key: "relevanceDepth",
      label: "Relevansi & Kedalaman",
      data: report.dimensions.relevanceDepth,
    },
    { key: "starStructure", label: "Struktur STAR", data: report.dimensions.starStructure },
    {
      key: "clarityCommunication",
      label: "Kejelasan & Komunikasi",
      data: report.dimensions.clarityCommunication,
    },
    { key: "cvConsistency", label: "Kesesuaian CV", data: report.dimensions.cvConsistency },
    {
      key: "confidenceBodyLanguage",
      label: "Confidence & Kamera",
      data: report.dimensions.confidenceBodyLanguage,
    },
    {
      key: "attitudeSmallTalkClosing",
      label: "Attitude, Basa-Basi & Closing",
      data: report.dimensions.attitudeSmallTalkClosing,
    },
  ];

  return (
    <div className="mx-auto w-full max-w-[1200px] space-y-6 px-4 py-6 sm:px-6 sm:py-8">
      {/* Top Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBackToLobby}
          className="inline-flex items-center gap-2 text-sm font-semibold text-[#334155] hover:text-[#C50000]"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>Kembali ke Lobby & Riwayat</span>
        </button>
        <div className="flex flex-wrap items-center gap-2.5">
          <Button
            type="button"
            variant="secondary"
            onClick={() => void downloadRoastCardPng(report, persona, targetRole, "square")}
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            <span>Roast Card 1:1</span>
          </Button>
          <Button
            type="button"
            variant="secondary"
            onClick={() => void downloadRoastCardPng(report, persona, targetRole, "story")}
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            <span>Story 9:16</span>
          </Button>
          <Button type="button" onClick={onStartNew}>
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
            <span>Sesi Baru</span>
          </Button>
        </div>
      </div>

      {/* 1. Executive Verdict Hero */}
      <section className="bg-crimson-hero shadow-crimson overflow-hidden rounded-[20px] p-6 text-white sm:p-8">
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-center">
          <div className="lg:col-span-8 space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={cn(
                  "rounded-full border px-3 py-1 text-xs font-extrabold",
                  verdictMeta.bg,
                  verdictMeta.text,
                  verdictMeta.border,
                )}
              >
                {verdictMeta.label} · {report.executive.verdictLabel}
              </span>
              <span className="rounded-full bg-white/15 px-3 py-1 text-xs font-semibold text-white">
                {persona.name} ({persona.badge}) · Durasi {formattedTime}
              </span>
            </div>
            <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">
              Rapor Evaluasi — {targetRole}
            </h1>
            <p className="max-w-2xl text-sm leading-relaxed text-white/85 sm:text-base">
              {report.executive.summary}
            </p>
            <div className="rounded-[14px] border border-white/15 bg-black/25 p-4">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#FCD5D5]">
                <MessageSquareQuote className="h-4 w-4" aria-hidden="true" />
                <span>Kutipan Highlight ({persona.name})</span>
              </div>
              <p className="mt-1.5 text-sm font-semibold italic leading-relaxed text-white">
                “{report.executive.roastQuote}”
              </p>
            </div>
          </div>

          <div className="flex flex-col items-center justify-center rounded-[18px] border border-white/15 bg-white/10 p-6 text-center backdrop-blur-sm lg:col-span-4">
            <span className="text-xs font-bold uppercase tracking-wider text-white/75">
              Skor Kesiapan
            </span>
            <div className="mt-2 flex items-baseline gap-1">
              <span className="tnum-strict text-6xl font-extrabold">
                {report.executive.overallScore}
              </span>
              <span className="text-lg font-bold text-white/60">/100</span>
            </div>
            <p className="mt-2 text-xs text-white/75">Tersimpan permanen & gratis dibuka ulang</p>
          </div>
        </div>

        <div className="mt-6 grid grid-cols-1 gap-4 border-t border-white/15 pt-5 md:grid-cols-2">
          <div>
            <h2 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#4ADE80]">
              <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
              <span>Kekuatan Utama</span>
            </h2>
            <ul className="mt-2 space-y-1.5 text-sm text-white/90">
              {report.executive.topStrengths.map((item) => (
                <li key={item} className="flex gap-2">
                  <span className="text-[#4ADE80]">•</span>
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>
          <div>
            <h2 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#FBBF24]">
              <Flame className="h-4 w-4" aria-hidden="true" />
              <span>Prioritas Perbaikan</span>
            </h2>
            <ul className="mt-2 space-y-1.5 text-sm text-white/90">
              {report.executive.topPriorities.map((item) => (
                <li key={item} className="flex gap-2">
                  <span className="text-[#FBBF24]">•</span>
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {/* 2. Breakdown 6 Dimensi + 4. Delivery & Kamera */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <section className="rounded-[18px] border border-[#E5E7EB] bg-white p-5 shadow-card lg:col-span-7 sm:p-6">
          <h2 className="flex items-center gap-2 text-lg font-extrabold text-[#111827]">
            <Target className="h-5 w-5 text-[#C50000]" aria-hidden="true" />
            <span>Breakdown 6 Dimensi</span>
          </h2>
          <div className="mt-4 space-y-4">
            {dimensionRows.map((row) => (
              <div key={row.key}>
                <div className="flex items-center justify-between gap-2 text-sm">
                  <span className="font-bold text-[#111827]">{row.label}</span>
                  <span className="tnum-strict font-extrabold text-[#C50000]">
                    {row.data.score}
                  </span>
                </div>
                <div className="mt-1.5 h-2.5 w-full overflow-hidden rounded-full bg-[#EEF2F6]">
                  <div
                    className={cn(
                      "h-full rounded-full transition-all",
                      scoreBarColor(row.data.score),
                    )}
                    style={{ width: `${row.data.score}%` }}
                  />
                </div>
                <p className="mt-1 text-xs leading-relaxed text-[#5B6779]">{row.data.note}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="rounded-[18px] border border-[#E5E7EB] bg-white p-5 shadow-card lg:col-span-5 sm:p-6">
          <h2 className="flex items-center gap-2 text-lg font-extrabold text-[#111827]">
            <Mic className="h-5 w-5 text-[#C50000]" aria-hidden="true" />
            <span>Delivery & Analisis Kamera</span>
          </h2>
          <div className="mt-4 grid grid-cols-2 gap-3">
            <div className="rounded-[12px] border border-[#E5E7EB] bg-[#F9FAFB] p-3">
              <span className="text-[11px] font-bold uppercase text-[#5B6779]">Kecepatan</span>
              <p className="tnum-strict mt-1 text-2xl font-extrabold text-[#111827]">
                {report.delivery.avgWpm || "—"}
              </p>
              <span className="text-xs text-[#5B6779]">
                {report.delivery.avgWpm > 0
                  ? `WPM · ${report.delivery.wpmVerdict === "ideal" ? "Pas" : report.delivery.wpmVerdict === "too_fast" ? "Terlalu cepat" : "Agak lambat"}`
                  : "Belum terukur"}
              </span>
            </div>
            <div className="rounded-[12px] border border-[#E5E7EB] bg-[#F9FAFB] p-3">
              <span className="text-[11px] font-bold uppercase text-[#5B6779]">Filler Words</span>
              <p className="tnum-strict mt-1 text-2xl font-extrabold text-[#111827]">
                {report.delivery.totalFillers}
              </p>
              <span className="text-xs text-[#5B6779]">total terdeteksi</span>
            </div>
            {typeof report.delivery.pauseCount === "number" ? (
              <div className="rounded-[12px] border border-[#E5E7EB] bg-[#F9FAFB] p-3">
                <span className="text-[11px] font-bold uppercase text-[#5B6779]">
                  Jeda / Freeze
                </span>
                <p className="tnum-strict mt-1 text-xl font-extrabold text-[#111827]">
                  {report.delivery.pauseCount}×
                </p>
                <span className="text-xs text-[#5B6779]">
                  {report.delivery.longestPauseMs
                    ? `terlama ${(report.delivery.longestPauseMs / 1000).toFixed(1)} dtk`
                    : "jeda > 1.5 dtk"}
                </span>
              </div>
            ) : null}
            {typeof report.delivery.clarityScore === "number" ? (
              <div className="rounded-[12px] border border-[#E5E7EB] bg-[#F9FAFB] p-3">
                <span className="text-[11px] font-bold uppercase text-[#5B6779]">Artikulasi</span>
                <p className="tnum-strict mt-1 text-xl font-extrabold text-[#111827]">
                  {report.delivery.clarityScore}%
                </p>
                <span className="text-xs text-[#5B6779]">
                  {typeof report.delivery.responseLatencyMs === "number"
                    ? `respon ${(report.delivery.responseLatencyMs / 1000).toFixed(1)} dtk`
                    : `${report.delivery.lowConfidenceWords ?? 0} kata kurang jelas`}
                </span>
              </div>
            ) : null}
          </div>

          {report.delivery.topFillers.length > 0 ? (
            <div className="mt-3 flex flex-wrap gap-1.5">
              {report.delivery.topFillers.map((f) => (
                <span
                  key={f.word}
                  className="rounded-full border border-[#FDE68A] bg-[#FFFBEB] px-2.5 py-1 text-xs font-semibold text-[#B45309]"
                >
                  “{f.word}” × {f.count}
                </span>
              ))}
            </div>
          ) : null}

          <div className="mt-4 rounded-[12px] border border-[#E5E7EB] bg-[#FFF5F4] p-3.5 text-xs text-[#7F1D1D]">
            <div className="flex items-center gap-1.5 font-bold">
              <Camera className="h-4 w-4 text-[#C50000]" aria-hidden="true" />
              <span>
                Kamera Lokal:{" "}
                {report.delivery.eyeContactPercent !== null
                  ? `Kontak mata ${report.delivery.eyeContactPercent}%`
                  : "Kamera nonaktif saat sesi"}
              </span>
            </div>
            {report.delivery.framingNote ? (
              <p className="mt-1">{report.delivery.framingNote}</p>
            ) : null}
            {report.delivery.lightingNote ? (
              <p className="mt-0.5">{report.delivery.lightingNote}</p>
            ) : null}
          </div>

          <ul className="mt-4 space-y-1.5 text-xs leading-relaxed text-[#334155]">
            {report.delivery.actionableDeliveryTips.map((tip) => (
              <li key={tip} className="flex gap-2">
                <span className="font-bold text-[#C50000]">→</span>
                <span>{tip}</span>
              </li>
            ))}
          </ul>
        </section>
      </div>

      {/* 3. Turn-by-Turn Deep Dive */}
      {report.turnReviews.length > 0 ? (
        <section className="rounded-[18px] border border-[#E5E7EB] bg-white p-5 shadow-card sm:p-6">
          <h2 className="flex items-center gap-2 text-lg font-extrabold text-[#111827]">
            <Sparkles className="h-5 w-5 text-[#C50000]" aria-hidden="true" />
            <span>Bedah Jawaban Per Pertanyaan</span>
          </h2>
          <div className="mt-4 space-y-3">
            {report.turnReviews.map((turn, idx) => {
              const isOpen = expandedTurn === idx;
              return (
                <article
                  key={`${turn.turnIndex}-${turn.question.slice(0, 24)}`}
                  className="overflow-hidden rounded-[14px] border border-[#E5E7EB] bg-[#F9FAFB]"
                >
                  <button
                    type="button"
                    onClick={() => setExpandedTurn(isOpen ? null : idx)}
                    className="flex w-full items-center justify-between gap-3 px-4 py-3.5 text-left hover:bg-[#F1F5F9]"
                  >
                    <div className="min-w-0">
                      <span className="text-[11px] font-bold uppercase text-[#5B6779]">
                        Pertanyaan #{idx + 1}
                      </span>
                      <p className="truncate text-sm font-bold text-[#111827]">{turn.question}</p>
                    </div>
                    <div className="flex shrink-0 items-center gap-2.5">
                      <span className="tnum-strict rounded-full bg-white px-2.5 py-1 text-xs font-extrabold text-[#C50000] border border-[#FCD5D5]">
                        {turn.score}
                      </span>
                      {isOpen ? (
                        <ChevronUp className="h-4 w-4 text-[#5B6779]" aria-hidden="true" />
                      ) : (
                        <ChevronDown className="h-4 w-4 text-[#5B6779]" aria-hidden="true" />
                      )}
                    </div>
                  </button>

                  {isOpen ? (
                    <div className="space-y-4 border-t border-[#E5E7EB] bg-white p-4 text-sm">
                      <div>
                        <p className="text-xs font-bold uppercase text-[#5B6779]">Jawaban Kamu</p>
                        <p className="mt-1 rounded-[10px] bg-[#F5F7FA] p-3 text-[#334155]">
                          {turn.userAnswer || "(kosong)"}
                        </p>
                      </div>

                      <div className="flex flex-wrap gap-2">
                        {(["situation", "task", "action", "result"] as const).map((part) => (
                          <span
                            key={part}
                            className={cn(
                              "rounded-full border px-2.5 py-0.5 text-xs font-bold uppercase",
                              STAR_STYLE[turn.starBreakdown[part]],
                            )}
                          >
                            {part[0]}: {turn.starBreakdown[part]}
                          </span>
                        ))}
                      </div>

                      <p className="text-xs text-[#5B6779]">
                        <strong className="text-[#111827]">Yang dicari pewawancara:</strong>{" "}
                        {turn.interviewerGoal}
                      </p>

                      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                        {turn.strongPhrases.length > 0 ? (
                          <div className="rounded-[10px] border border-[#86EFAC] bg-[#DCFCE7]/50 p-3">
                            <p className="text-xs font-bold text-[#15803D]">Poin Kuat</p>
                            <ul className="mt-1 space-y-1 text-xs text-[#14532D]">
                              {turn.strongPhrases.map((p) => (
                                <li key={p}>• {p}</li>
                              ))}
                            </ul>
                          </div>
                        ) : null}
                        {turn.weakPhrases.length > 0 ? (
                          <div className="rounded-[10px] border border-[#FECDD3] bg-[#FFF1F2] p-3">
                            <p className="text-xs font-bold text-[#BE123C]">Perlu Diperbaiki</p>
                            <ul className="mt-1 space-y-1 text-xs text-[#881337]">
                              {turn.weakPhrases.map((p) => (
                                <li key={p}>• {p}</li>
                              ))}
                            </ul>
                          </div>
                        ) : null}
                      </div>

                      <div className="rounded-[12px] border border-[#FCD5D5] bg-[#FFF5F4] p-3.5">
                        <p className="text-xs font-extrabold uppercase text-[#C50000]">
                          Contoh Jawaban Ideal 60 Detik (Sesuai CV Kamu)
                        </p>
                        <p className="mt-1.5 text-sm leading-relaxed text-[#141414]">
                          {turn.idealRewrite60s}
                        </p>
                        <p className="mt-2 text-xs text-[#991B1B]">
                          <strong>Tips:</strong> {turn.tip}
                        </p>
                      </div>
                    </div>
                  ) : null}
                </article>
              );
            })}
          </div>
        </section>
      ) : null}

      {/* 5. Red Flags + 6. Action Plan 7 Hari */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <section className="rounded-[18px] border border-[#E5E7EB] bg-white p-5 shadow-card lg:col-span-5 sm:p-6">
          <h2 className="flex items-center gap-2 text-lg font-extrabold text-[#111827]">
            <AlertTriangle className="h-5 w-5 text-[#BE123C]" aria-hidden="true" />
            <span>Gap & Red Flags</span>
          </h2>
          {report.redFlags.length === 0 ? (
            <p className="mt-3 text-sm text-[#5B6779]">
              Tidak ditemukan celah besar yang mencolok pada sesi ini.
            </p>
          ) : (
            <div className="mt-4 space-y-3">
              {report.redFlags.map((flag) => (
                <div
                  key={flag.title}
                  className="rounded-[12px] border border-[#FECDD3] bg-[#FFF1F2] p-3.5 text-xs"
                >
                  <p className="font-extrabold text-[#BE123C]">{flag.title}</p>
                  <p className="mt-1 text-[#881337]">{flag.evidence}</p>
                  <p className="mt-2 text-[#111827]">
                    <strong>Prediksi follow-up HRD:</strong> “{flag.likelyRealFollowUp}”
                  </p>
                </div>
              ))}
            </div>
          )}

          <h3 className="mt-6 flex items-center gap-2 text-sm font-extrabold text-[#111827]">
            <HelpCircle className="h-4 w-4 text-[#C50000]" aria-hidden="true" />
            <span>3 Pertanyaan Balik Cerdas</span>
          </h3>
          <ul className="mt-2 space-y-2 text-xs leading-relaxed text-[#334155]">
            {report.actionPlan.smartClosingQuestions.map((q) => (
              <li key={q} className="rounded-[10px] border border-[#E5E7EB] bg-[#F9FAFB] p-2.5">
                “{q}”
              </li>
            ))}
          </ul>
        </section>

        <section className="rounded-[18px] border border-[#E5E7EB] bg-white p-5 shadow-card lg:col-span-7 sm:p-6">
          <h2 className="flex items-center gap-2 text-lg font-extrabold text-[#111827]">
            <Calendar className="h-5 w-5 text-[#C50000]" aria-hidden="true" />
            <span>Action Plan 7 Hari</span>
          </h2>
          <div className="mt-4 space-y-2.5">
            {report.actionPlan.days.map((d) => (
              <div
                key={d.day}
                className="flex items-start gap-3 rounded-[12px] border border-[#E5E7EB] bg-[#F9FAFB] p-3"
              >
                <span className="tnum-strict inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#C50000] text-xs font-extrabold text-white">
                  H{d.day}
                </span>
                <div className="min-w-0">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-[#C50000]">
                    {d.focus}
                  </span>
                  <p className="text-sm text-[#111827]">{d.task}</p>
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}

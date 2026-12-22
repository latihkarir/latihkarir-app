"use client";

import type { InterviewClipKey, InterviewPersonaKey } from "@lamarin/db";
import { useEffect, useMemo, useState } from "react";
import { cn } from "@/components/ui/cn";

export type RobotAvatarCallPhase =
  | "connecting"
  | "ai_speaking"
  | "user_idle"
  | "recording"
  | "thinking"
  | "ending";

export interface RobotPersonaTheme {
  firmware: string;
  bgGradient: string;
  haloColor: string;
  ledPrimary: string;
  ledCore: string;
  glowRgba: string;
  borderGlowRgba: string;
  baseTiltDeg: number;
}

export const ROBOT_PERSONA_THEMES: Readonly<Record<InterviewPersonaKey, RobotPersonaTheme>> = {
  rina: {
    firmware: "HR_STANDARD",
    bgGradient:
      "radial-gradient(ellipse 80% 72% at 50% 42%, #32161A 0%, #170B0E 56%, #090608 100%)",
    haloColor: "#FCA5A5",
    ledPrimary: "#F8FAFC",
    ledCore: "#FFFFFF",
    glowRgba: "rgba(248, 250, 252, 0.24)",
    borderGlowRgba: "rgba(252, 165, 165, 0.42)",
    baseTiltDeg: 0,
  },
  bima: {
    firmware: "ANALYST_PRO",
    bgGradient:
      "radial-gradient(ellipse 80% 72% at 50% 42%, #0C2538 0%, #07131E 56%, #05080D 100%)",
    haloColor: "#38BDF8",
    ledPrimary: "#38BDF8",
    ledCore: "#BAE6FD",
    glowRgba: "rgba(56, 189, 248, 0.34)",
    borderGlowRgba: "rgba(56, 189, 248, 0.50)",
    baseTiltDeg: -1.5,
  },
  dian: {
    firmware: "SARCASM_OS",
    bgGradient:
      "radial-gradient(ellipse 80% 72% at 50% 42%, #3B1E08 0%, #1C0D05 56%, #090605 100%)",
    haloColor: "#F59E0B",
    ledPrimary: "#FBBF24",
    ledCore: "#FEF3C7",
    glowRgba: "rgba(245, 158, 11, 0.34)",
    borderGlowRgba: "rgba(251, 191, 36, 0.50)",
    baseTiltDeg: 3.5,
  },
  raka: {
    firmware: "OVERCLOCK_REDLINE",
    bgGradient:
      "radial-gradient(ellipse 80% 72% at 50% 42%, #5C080E 0%, #240305 56%, #070203 100%)",
    haloColor: "#FF1E38",
    ledPrimary: "#FF2A3D",
    ledCore: "#FFE4E6",
    glowRgba: "rgba(255, 30, 56, 0.56)",
    borderGlowRgba: "rgba(255, 42, 61, 0.65)",
    baseTiltDeg: -2.5,
  },
};

export interface RobotVisorAvatarProps {
  personaKey: InterviewPersonaKey;
  clip?: InterviewClipKey;
  callPhase?: RobotAvatarCallPhase;
  /** Real-time normalized voice level (0..1) from InterviewAudioEngine AnalyserNode */
  speakLevel?: number;
  /** "stage" for fullscreen meeting room, "card" for lobby persona picker */
  mode?: "stage" | "card";
  /** Optional className applied to outer frame */
  className?: string;
}

const ROBOT_SRC = "/interview-avatars/lk-robot-bust.webp";

/** Exact normalized coordinates inside the cropped 960x896 LK Squircle transparent WebP */
const VISOR_RECT = {
  left: "30.97%",
  top: "21.76%",
  width: "37.98%",
  height: "36.00%",
} as const;

function useNaturalBlink(active: boolean): boolean {
  const [blinking, setBlinking] = useState(false);

  useEffect(() => {
    if (!active) {
      setBlinking(false);
      return;
    }
    let blinkTimer: number | null = null;
    let reopenTimer: number | null = null;

    const schedule = () => {
      const delay = 2600 + Math.random() * 2400;
      blinkTimer = window.setTimeout(() => {
        setBlinking(true);
        reopenTimer = window.setTimeout(() => {
          setBlinking(false);
          schedule();
        }, 125);
      }, delay);
    };
    schedule();
    return () => {
      if (blinkTimer !== null) window.clearTimeout(blinkTimer);
      if (reopenTimer !== null) window.clearTimeout(reopenTimer);
    };
  }, [active]);

  return blinking;
}

function useFrameTick(active: boolean, intervalMs = 65): number {
  const [tick, setTick] = useState(0);
  useEffect(() => {
    if (!active) return;
    const id = window.setInterval(() => {
      setTick((t) => (t + 1) % 10000);
    }, intervalMs);
    return () => window.clearInterval(id);
  }, [active, intervalMs]);
  return tick;
}

function computeEqHeights(
  barCount: number,
  level: number,
  tick: number,
  aggressive: boolean,
): number[] {
  const base = aggressive ? 14 : 8;
  const maxAmp = aggressive ? 46 : 30;
  const center = (barCount - 1) / 2;
  const out: number[] = [];

  for (let i = 0; i < barCount; i += 1) {
    const dist = Math.abs(i - center) / Math.max(1, center);
    const envelope = 1 - dist * (aggressive ? 0.42 : 0.62);
    const wave =
      0.55 + 0.45 * Math.sin(tick * (aggressive ? 0.92 : 0.58) + i * (aggressive ? 1.55 : 0.95));
    const energy = Math.max(0.08, Math.min(1, level * 1.45));
    const h = base + maxAmp * envelope * energy * wave;
    out.push(Math.round(h));
  }
  return out;
}

function EqualizerBars({
  cx,
  cy,
  heights,
  color,
  coreColor,
  filterId,
  barWidth = 9,
  gap = 7,
}: {
  cx: number;
  cy: number;
  heights: number[];
  color: string;
  coreColor?: string;
  filterId: string;
  barWidth?: number;
  gap?: number;
}) {
  const total = heights.length * barWidth + (heights.length - 1) * gap;
  const startX = cx - total / 2;
  return (
    <g>
      {heights.map((h, i) => {
        const x = startX + i * (barWidth + gap);
        return (
          <rect
            key={`eq-bar-${x.toFixed(1)}`}
            x={x}
            y={cy - h / 2}
            width={barWidth}
            height={h}
            rx={barWidth / 2}
            fill={color}
            filter={`url(#${filterId})`}
          />
        );
      })}
      {coreColor ? (
        <rect
          x={cx - total * 0.28}
          y={cy - 3}
          width={total * 0.56}
          height={6}
          rx={3}
          fill={coreColor}
          opacity={0.45}
        />
      ) : null}
    </g>
  );
}

export function RobotVisorAvatar({
  personaKey,
  clip = "idle_neutral",
  callPhase = "user_idle",
  speakLevel = 0,
  mode = "stage",
  className,
}: RobotVisorAvatarProps) {
  const theme = ROBOT_PERSONA_THEMES[personaKey];
  const isCard = mode === "card";
  const isSpeaking = callPhase === "ai_speaking" && !isCard;
  const isThinking = callPhase === "thinking" || clip === "thinking_notes";
  const isListening = callPhase === "recording" || clip === "listening_nod";
  const isAngry = clip === "speaking_angry" || (personaKey === "raka" && (isCard || isSpeaking));
  const isAnnoyed =
    clip === "speaking_annoyed" || (personaKey === "dian" && (isCard || isSpeaking));
  const isFacepalm = clip === "reaction_facepalm";
  const isMockLaugh = clip === "reaction_mock_laugh";
  const isClosing = clip === "closing_wave";

  const blink = useNaturalBlink(!isThinking && !isFacepalm && !isMockLaugh);
  const tick = useFrameTick(isSpeaking || isThinking || isListening, 65);
  const filterId = `lk-led-glow-${personaKey}-${mode}`;

  const eqHeights = useMemo(() => {
    if (isSpeaking) {
      return computeEqHeights(isAngry ? 9 : 7, Math.max(0.18, speakLevel), tick, isAngry);
    }
    if (isCard && personaKey === "rina") {
      return [10, 20, 30, 36, 26, 18, 9];
    }
    if (isCard && personaKey === "raka") {
      return [24, 46, 34, 54, 38, 48, 26, 40, 18];
    }
    return null;
  }, [isSpeaking, isAngry, speakLevel, tick, isCard, personaKey]);

  // Subtle dynamic physical tilt / shake scaled to voice amplitude
  const shakeX =
    isSpeaking && isAngry && speakLevel > 0.18
      ? Math.sin(tick * 2.7) * Math.min(7, speakLevel * 9)
      : 0;
  const shakeY =
    isSpeaking && isAngry && speakLevel > 0.18
      ? Math.cos(tick * 3.1) * Math.min(4, speakLevel * 5)
      : 0;
  const breatheY = !isCard && !isSpeaking ? (isListening ? Math.sin(tick * 0.25) * 3 : 0) : 0;
  // Base downward bleed keeps blazer bottom flush past frame edge even when tilted
  const baseBleedPx = isCard ? 10 : 22;
  const headRotate = isFacepalm
    ? -5
    : isAnnoyed
      ? theme.baseTiltDeg + (isSpeaking ? Math.sin(tick * 0.22) * 1.4 : 0)
      : isAngry
        ? theme.baseTiltDeg + (isSpeaking ? Math.sin(tick * 0.8) * 1.2 : 0)
        : isListening
          ? theme.baseTiltDeg * 0.4
          : theme.baseTiltDeg;

  const eyeScaleY = blink ? 0.14 : isSpeaking ? 1 + speakLevel * 0.12 : 1;
  const eyeOffsetX = isThinking ? Math.sin(tick * 0.35) * 10 : isAnnoyed ? 4 : 0;

  return (
    <div
      className={cn(
        "relative flex h-full w-full items-end justify-center overflow-hidden select-none",
        className,
      )}
      style={{ background: theme.bgGradient }}
      data-persona={personaKey}
      data-clip={clip}
      data-phase={callPhase}
    >
      {/* Layer 1: Subtle Studio Grid */}
      <div
        className="pointer-events-none absolute inset-0 opacity-20"
        style={{
          backgroundImage:
            "linear-gradient(to right, rgba(255,255,255,0.09) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.09) 1px, transparent 1px)",
          backgroundSize: isCard ? "24px 24px" : "42px 42px",
          maskImage: "radial-gradient(ellipse 75% 75% at 50% 48%, black 32%, transparent 100%)",
        }}
      />

      {/* Layer 1b: Dynamic Rim Halo Behind Robot */}
      <div
        className={cn(
          "pointer-events-none absolute bottom-[-10%] left-1/2 h-[88%] w-[56%] -translate-x-1/2 rounded-full blur-[44px] transition-opacity duration-200 motion-reduce:transition-none",
          isSpeaking && isAngry ? "opacity-80" : "opacity-55",
        )}
        style={{
          backgroundColor: theme.haloColor,
          transform: `translate(-50%, 0) scale(${isSpeaking ? 1 + speakLevel * 0.16 : 1})`,
        }}
      />

      {/* Layer 1c: Floating sparks for Raka Brutal / Redline */}
      {isAngry ? (
        <div className="pointer-events-none absolute inset-0 overflow-hidden">
          <span
            className="absolute bottom-[28%] left-[18%] h-1.5 w-1.5 animate-pulse rounded-full bg-[#FF4D5E] motion-reduce:animate-none"
            style={{ boxShadow: "0 0 12px #FF2A3D" }}
          />
          <span
            className="absolute right-[20%] bottom-[38%] h-1 w-1 animate-pulse rounded-full bg-[#FF8A96] motion-reduce:animate-none"
            style={{ boxShadow: "0 0 10px #FF2A3D", animationDelay: "180ms" }}
          />
          <span
            className="absolute top-[28%] left-[24%] h-1.5 w-1.5 animate-pulse rounded-full bg-[#FF2A3D] motion-reduce:animate-none"
            style={{ boxShadow: "0 0 14px #FF2A3D", animationDelay: "360ms" }}
          />
          <span
            className="absolute top-[34%] right-[16%] h-1 w-1 animate-pulse rounded-full bg-[#FCA5A5] motion-reduce:animate-none"
            style={{ boxShadow: "0 0 10px #FF2A3D", animationDelay: "540ms" }}
          />
        </div>
      ) : null}

      {/* Layer 2 & 3: Transparent LK Squircle Mascot Bust + Live LED Visor Overlay */}
      <div
        className={cn(
          "relative z-10 aspect-[960/896] origin-bottom transition-transform duration-100 ease-out motion-reduce:transition-none",
          isCard ? "h-[96%]" : "w-[92%] max-h-[96%] sm:h-[98%] sm:w-auto",
        )}
        style={{
          transform: `translate3d(${shakeX.toFixed(1)}px, ${(shakeY + breatheY + baseBleedPx).toFixed(1)}px, 0) rotate(${headRotate.toFixed(2)}deg)`,
          filter: `drop-shadow(0 0 ${isAngry ? "38px" : "26px"} ${theme.glowRgba})`,
        }}
      >
        {/* biome-ignore lint/performance/noImgElement: static transparent LK Squircle mascot WebP */}
        <img
          src={ROBOT_SRC}
          alt={`Avatar pewawancara ${personaKey}`}
          draggable={false}
          className="block h-full w-full object-contain"
        />

        {/* Layer 3: Live 60fps SVG LED Visor */}
        <div
          className="pointer-events-none absolute overflow-hidden"
          style={{
            left: VISOR_RECT.left,
            top: VISOR_RECT.top,
            width: VISOR_RECT.width,
            height: VISOR_RECT.height,
            borderRadius: "22% / 24%",
          }}
        >
          <svg
            viewBox="0 0 300 220"
            preserveAspectRatio="xMidYMid meet"
            className="block h-full w-full"
            aria-hidden="true"
          >
            <defs>
              <filter id={filterId} x="-50%" y="-50%" width="200%" height="200%">
                <feGaussianBlur stdDeviation={isAngry ? "6" : "4.5"} result="blur" />
                <feMerge>
                  <feMergeNode in="blur" />
                  <feMergeNode in="SourceGraphic" />
                </feMerge>
              </filter>
            </defs>

            {/* === EYES === */}
            <g
              style={{
                transform: `translate(${eyeOffsetX.toFixed(1)}px, 0px) scaleY(${eyeScaleY.toFixed(3)})`,
                transformOrigin: "150px 92px",
                transition: "transform 85ms ease-out",
              }}
            >
              {isMockLaugh ? (
                <>
                  <polyline
                    points="56,74 106,94 56,114"
                    fill="none"
                    stroke={theme.ledPrimary}
                    strokeWidth="14"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    filter={`url(#${filterId})`}
                  />
                  <polyline
                    points="244,74 194,94 244,114"
                    fill="none"
                    stroke={theme.ledPrimary}
                    strokeWidth="14"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    filter={`url(#${filterId})`}
                  />
                </>
              ) : isFacepalm ? (
                <>
                  <line
                    x1="58"
                    y1="96"
                    x2="118"
                    y2="96"
                    stroke={theme.ledPrimary}
                    strokeWidth="11"
                    strokeLinecap="round"
                    opacity={0.75}
                    filter={`url(#${filterId})`}
                  />
                  <line
                    x1="182"
                    y1="96"
                    x2="242"
                    y2="96"
                    stroke={theme.ledPrimary}
                    strokeWidth="11"
                    strokeLinecap="round"
                    opacity={0.75}
                    filter={`url(#${filterId})`}
                  />
                </>
              ) : isAngry ? (
                <>
                  {/* Sharp V-cut glowing redline eyes */}
                  <polygon
                    points="48,60 124,96 116,120 56,104"
                    fill={theme.ledPrimary}
                    filter={`url(#${filterId})`}
                  />
                  <polygon
                    points="252,60 176,96 184,120 244,104"
                    fill={theme.ledPrimary}
                    filter={`url(#${filterId})`}
                  />
                  <polygon
                    points="62,74 114,99 109,109 66,97"
                    fill={theme.ledCore}
                    opacity="0.88"
                  />
                  <polygon
                    points="238,74 186,99 191,109 234,97"
                    fill={theme.ledCore}
                    opacity="0.88"
                  />
                  {/* Corner warning ticks */}
                  <rect
                    x="26"
                    y="34"
                    width="24"
                    height="5"
                    rx="2"
                    fill={theme.ledPrimary}
                    opacity="0.75"
                  />
                  <rect
                    x="250"
                    y="34"
                    width="24"
                    height="5"
                    rx="2"
                    fill={theme.ledPrimary}
                    opacity="0.75"
                  />
                </>
              ) : personaKey === "bima" ? (
                <>
                  {/* HUD Analytical Glasses */}
                  <rect
                    x="40"
                    y="64"
                    width="96"
                    height="54"
                    rx="12"
                    fill="rgba(56,189,248,0.06)"
                    stroke={theme.ledPrimary}
                    strokeWidth="3.5"
                    opacity="0.92"
                    filter={`url(#${filterId})`}
                  />
                  <rect
                    x="164"
                    y="64"
                    width="96"
                    height="54"
                    rx="12"
                    fill="rgba(56,189,248,0.06)"
                    stroke={theme.ledPrimary}
                    strokeWidth="3.5"
                    opacity="0.92"
                    filter={`url(#${filterId})`}
                  />
                  <line
                    x1="136"
                    y1="90"
                    x2="164"
                    y2="90"
                    stroke={theme.ledPrimary}
                    strokeWidth="3.5"
                    filter={`url(#${filterId})`}
                  />
                  <rect
                    x="64"
                    y="82"
                    width="48"
                    height={isListening ? 24 : 20}
                    rx="10"
                    fill={theme.ledCore}
                    filter={`url(#${filterId})`}
                  />
                  <rect
                    x="188"
                    y="82"
                    width="48"
                    height={isListening ? 24 : 20}
                    rx="10"
                    fill={theme.ledCore}
                    filter={`url(#${filterId})`}
                  />
                  <line
                    x1="56"
                    y1="52"
                    x2="122"
                    y2="56"
                    stroke={theme.ledPrimary}
                    strokeWidth="5"
                    strokeLinecap="round"
                  />
                  <line
                    x1="178"
                    y1="56"
                    x2="244"
                    y2="52"
                    stroke={theme.ledPrimary}
                    strokeWidth="5"
                    strokeLinecap="round"
                  />
                </>
              ) : isAnnoyed || personaKey === "dian" ? (
                <>
                  {/* Sarcastic raised brow + flat skeptical brow */}
                  <path
                    d="M 52 60 Q 86 38 118 58"
                    fill="none"
                    stroke={theme.ledPrimary}
                    strokeWidth="7"
                    strokeLinecap="round"
                    filter={`url(#${filterId})`}
                  />
                  <line
                    x1="184"
                    y1="68"
                    x2="246"
                    y2="62"
                    stroke={theme.ledPrimary}
                    strokeWidth="7"
                    strokeLinecap="round"
                    filter={`url(#${filterId})`}
                  />
                  {/* Half-lidded eye-roll */}
                  <path
                    d="M 58 94 A 26 24 0 0 0 112 94 Z"
                    fill={theme.ledCore}
                    filter={`url(#${filterId})`}
                  />
                  <rect x="64" y="88" width="44" height="6" rx="3" fill="#0A0604" />
                  <path
                    d="M 188 98 A 26 22 0 0 0 242 98 Z"
                    fill={theme.ledCore}
                    filter={`url(#${filterId})`}
                  />
                  <circle cx="242" cy="46" r="4.5" fill={theme.ledPrimary} opacity="0.82" />
                </>
              ) : isClosing || (isCard && personaKey === "rina") || isSpeaking ? (
                <>
                  {/* Warm happy arc eyes */}
                  <path
                    d="M 52 98 Q 84 60 116 98"
                    fill="none"
                    stroke={theme.ledCore}
                    strokeWidth="15"
                    strokeLinecap="round"
                    filter={`url(#${filterId})`}
                  />
                  <path
                    d="M 184 98 Q 216 60 248 98"
                    fill="none"
                    stroke={theme.ledCore}
                    strokeWidth="15"
                    strokeLinecap="round"
                    filter={`url(#${filterId})`}
                  />
                  <ellipse
                    cx="54"
                    cy="126"
                    rx="15"
                    ry="6.5"
                    fill="#FCA5A5"
                    opacity="0.52"
                    filter={`url(#${filterId})`}
                  />
                  <ellipse
                    cx="246"
                    cy="126"
                    rx="15"
                    ry="6.5"
                    fill="#FCA5A5"
                    opacity="0.52"
                    filter={`url(#${filterId})`}
                  />
                </>
              ) : (
                <>
                  {/* Friendly rounded capsule eyes */}
                  <rect
                    x="60"
                    y={isListening ? 66 : 70}
                    width="48"
                    height={isListening ? 44 : 38}
                    rx="20"
                    fill={theme.ledCore}
                    filter={`url(#${filterId})`}
                  />
                  <rect
                    x="192"
                    y={isListening ? 66 : 70}
                    width="48"
                    height={isListening ? 44 : 38}
                    rx="20"
                    fill={theme.ledCore}
                    filter={`url(#${filterId})`}
                  />
                  <ellipse
                    cx="54"
                    cy="124"
                    rx="13"
                    ry="5.5"
                    fill="#FCA5A5"
                    opacity="0.38"
                    filter={`url(#${filterId})`}
                  />
                  <ellipse
                    cx="246"
                    cy="124"
                    rx="13"
                    ry="5.5"
                    fill="#FCA5A5"
                    opacity="0.38"
                    filter={`url(#${filterId})`}
                  />
                </>
              )}
            </g>

            {/* === MOUTH / AUDIO EQUALIZER === */}
            {eqHeights ? (
              <EqualizerBars
                cx={150}
                cy={isAngry ? 160 : 154}
                heights={eqHeights}
                color={isAngry ? theme.ledPrimary : theme.ledCore}
                coreColor={isAngry ? theme.ledCore : undefined}
                filterId={filterId}
                barWidth={isAngry ? 8 : 9}
                gap={isAngry ? 6 : 7}
              />
            ) : isThinking ? (
              <g>
                {[0, 1, 2].map((i) => {
                  const activeIdx = Math.floor(tick / 4) % 3;
                  return (
                    <circle
                      key={i}
                      cx={128 + i * 22}
                      cy={162}
                      r={i === activeIdx ? 7.5 : 5}
                      fill={theme.ledPrimary}
                      opacity={i === activeIdx ? 0.98 : 0.36}
                      filter={`url(#${filterId})`}
                    />
                  );
                })}
              </g>
            ) : isAnnoyed || personaKey === "dian" ? (
              <path
                d="M 102 158 Q 146 164 198 140"
                fill="none"
                stroke={theme.ledPrimary}
                strokeWidth="8.5"
                strokeLinecap="round"
                filter={`url(#${filterId})`}
              />
            ) : isListening ? (
              <path
                d="M 118 156 Q 150 172 182 156"
                fill="none"
                stroke={theme.ledCore}
                strokeWidth="7"
                strokeLinecap="round"
                opacity="0.88"
                filter={`url(#${filterId})`}
              />
            ) : (
              <line
                x1="112"
                y1="156"
                x2="188"
                y2="156"
                stroke={theme.ledPrimary}
                strokeWidth="6"
                strokeLinecap="round"
                opacity={isFacepalm ? 0.55 : 0.9}
                filter={`url(#${filterId})`}
              />
            )}

            {/* === MICRO READOUTS === */}
            {isAngry ? (
              <text
                x="150"
                y="204"
                textAnchor="middle"
                fill="#FF6B78"
                fontSize="11"
                fontFamily="monospace"
                fontWeight="800"
                letterSpacing="3"
                opacity={isSpeaking ? 0.72 + speakLevel * 0.28 : 0.84}
              >
                OVERHEAT
              </text>
            ) : personaKey === "bima" && !isSpeaking ? (
              <g>
                <circle cx="136" cy="182" r="3" fill="#38BDF8" opacity="0.9" />
                <circle cx="150" cy="182" r="3" fill="#38BDF8" opacity="0.5" />
                <circle cx="164" cy="182" r="3" fill="#38BDF8" opacity="0.25" />
              </g>
            ) : null}

            {/* Scanning beam during thinking */}
            {isThinking ? (
              <rect
                x="0"
                y={(tick * 7) % 210}
                width="300"
                height="4"
                fill={theme.ledPrimary}
                opacity="0.22"
              />
            ) : null}
          </svg>

          {/* Subtle LED scanlines & top glass specular shine */}
          <div
            className="pointer-events-none absolute inset-0 opacity-50"
            style={{
              background:
                "repeating-linear-gradient(to bottom, rgba(255,255,255,0.03) 0px, rgba(255,255,255,0.03) 1px, transparent 1px, transparent 4px)",
            }}
          />
          <div
            className="pointer-events-none absolute inset-0"
            style={{
              borderRadius: "22% / 24%",
              background:
                "linear-gradient(155deg, rgba(255,255,255,0.12) 0%, rgba(255,255,255,0.03) 22%, transparent 45%)",
            }}
          />
        </div>

        {/* Anger mark positioned cleanly above right coral K-wing */}
        {isAngry ? (
          <div
            className={cn(
              "pointer-events-none absolute z-20 select-none font-black text-[#FF2A3D]",
              isCard ? "top-[4%] right-[3%] text-lg" : "top-[4%] right-[2%] text-3xl sm:text-4xl",
            )}
            style={{
              filter: "drop-shadow(0 0 12px rgba(255, 42, 61, 0.95))",
              transform: isSpeaking ? `scale(${(1 + speakLevel * 0.25).toFixed(2)})` : "scale(1)",
            }}
            aria-hidden="true"
          >
            💢
          </div>
        ) : null}
      </div>

      {/* Layer 4: Redline Glitch Bars & Inner Alarm Vignette */}
      {isAngry ? (
        <>
          <div
            className="pointer-events-none absolute inset-0 z-20"
            style={{
              background:
                "linear-gradient(to bottom, transparent 22%, rgba(255,30,60,0.14) 22.5%, transparent 24%, transparent 66%, rgba(255,255,255,0.08) 66.5%, transparent 67.5%)",
              opacity: isSpeaking ? 0.55 + speakLevel * 0.45 : 0.45,
            }}
          />
          <div
            className="pointer-events-none absolute inset-0 z-20"
            style={{
              boxShadow: isSpeaking
                ? `inset 0 0 ${Math.round(70 + speakLevel * 50)}px rgba(220,38,38,0.62)`
                : "inset 0 0 70px rgba(220,38,38,0.42)",
            }}
          />
        </>
      ) : null}
    </div>
  );
}

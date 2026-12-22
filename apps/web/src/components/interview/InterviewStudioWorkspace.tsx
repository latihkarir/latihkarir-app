"use client";

import type {
  InterviewClipKey,
  InterviewLanguage,
  InterviewPersonaKey,
  InterviewSessionDetailDto,
  InterviewSessionSummaryDto,
} from "@lamarin/db";
import {
  AlertTriangle,
  ArrowRight,
  Camera,
  CameraOff,
  CheckCircle2,
  Clock,
  Eye,
  FileText,
  History,
  Loader2,
  Mic,
  MicOff,
  PhoneOff,
  Play,
  ShieldAlert,
  Sparkles,
  Subtitles,
  Trash2,
  Upload,
  Video,
  X,
} from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { Button, buttonVariants } from "@/components/ui/Button";
import { cn } from "@/components/ui/cn";
import { dispatchCreditsUpdated } from "@/lib/credits/client";
import { DeepgramStreamClient } from "./DeepgramStreamClient";
import { type AudioChunkPayload, InterviewAudioEngine } from "./InterviewAudioEngine";
import { InterviewDebriefView } from "./InterviewDebriefView";
import { INTERVIEW_PERSONA_UI, INTERVIEW_PERSONA_UI_LIST } from "./personas-ui";
import { ROBOT_PERSONA_THEMES, RobotVisorAvatar } from "./RobotVisorAvatar";
import { useLocalCameraMetrics } from "./useLocalCameraMetrics";

type StageKey = "lobby" | "room" | "debrief";
type CallPhase = "connecting" | "ai_speaking" | "user_idle" | "recording" | "thinking" | "ending";

const ROLE_PRESETS = [
  "Frontend Engineer",
  "Backend Engineer",
  "UI/UX Designer",
  "Data Analyst",
  "Product Manager",
  "Digital Marketing",
] as const;

export interface InterviewStudioWorkspaceProps {
  isAuthenticated: boolean;
  isVerified: boolean;
  creditCost: number;
  initialCreditBalance: number | null;
  activeCvTitle: string | null;
  activeCvTargetRole: string | null;
  preferredRoles?: readonly string[];
  initialHistory: InterviewSessionSummaryDto[];
  isFeatureEnabled: boolean;
  maintenanceMessage: string | null;
  deepgramEnabled?: boolean;
}

function formatTimer(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

export function InterviewStudioWorkspace({
  isAuthenticated,
  isVerified,
  creditCost,
  initialCreditBalance: _initialCreditBalance,
  activeCvTitle,
  activeCvTargetRole,
  preferredRoles = [],
  initialHistory,
  isFeatureEnabled,
  maintenanceMessage,
  deepgramEnabled = false,
}: InterviewStudioWorkspaceProps) {
  const [stage, setStage] = useState<StageKey>("lobby");
  const [history, setHistory] = useState<InterviewSessionSummaryDto[]>(initialHistory);

  // Lobby setup state
  const [personaKey, setPersonaKey] = useState<InterviewPersonaKey>("rina");
  const [language, setLanguage] = useState<InterviewLanguage>("id");
  const [durationPreset, setDurationPreset] = useState<"standard" | "quick">("standard");
  const [targetRole, setTargetRole] = useState(
    activeCvTargetRole || preferredRoles[0] || "Backend Engineer",
  );
  const rolePresets = Array.from(
    new Set([...preferredRoles.filter((r) => r.trim().length > 0), ...ROLE_PRESETS]),
  ).slice(0, 8);
  const [targetJdText, setTargetJdText] = useState("");
  const [useActiveCv, setUseActiveCv] = useState(Boolean(activeCvTitle));
  const [customCv, setCustomCv] = useState<{ fileName: string; text: string } | null>(null);
  const [busyCvUpload, setBusyCvUpload] = useState(false);
  const [cvUploadError, setCvUploadError] = useState<string | null>(null);
  const [brutalConsent, setBrutalConsent] = useState(false);
  const [camEnabled, setCamEnabled] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [busyStart, setBusyStart] = useState(false);
  const [loadingHistoryId, setLoadingHistoryId] = useState<string | null>(null);

  // Active session & room state
  const [activeSession, setActiveSession] = useState<InterviewSessionDetailDto | null>(null);
  const [callPhase, setCallPhase] = useState<CallPhase>("connecting");
  const [currentClip, setCurrentClip] = useState<InterviewClipKey>("idle_neutral");
  const [subtitleText, setSubtitleText] = useState("");
  const [showSubtitle, setShowSubtitle] = useState(true);
  const [speakLevel, setSpeakLevel] = useState(0);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [turnsRemaining, setTurnsRemaining] = useState(14);
  const [shouldEndNext, setShouldEndNext] = useState(false);
  const [recordingMs, setRecordingMs] = useState(0);
  const [confirmEndOpen, setConfirmEndOpen] = useState(false);
  const [ttsDegraded, setTtsDegraded] = useState(false);
  const [emotionHeat, setEmotionHeat] = useState(35);
  const [micStatus, setMicStatus] = useState<"unknown" | "granted" | "denied">("unknown");
  const [micTesting, setMicTesting] = useState(false);
  const [micTestLevel, setMicTestLevel] = useState(0);
  const [supportsWebSpeech, setSupportsWebSpeech] = useState<boolean | null>(null);
  const [browserBlockReason, setBrowserBlockReason] = useState<string | null>(null);
  const [liveUserTranscript, setLiveUserTranscript] = useState("");
  const [userVadSpeaking, setUserVadSpeaking] = useState(false);
  const [connectingMic, setConnectingMic] = useState(false);
  const [isReconnectingDg, setIsReconnectingDg] = useState(false);
  const [autoTurnEnabled, setAutoTurnEnabled] = useState(deepgramEnabled);
  const [autoTurnCountdown, setAutoTurnCountdown] = useState<number | null>(null);
  const [interruptNotice, setInterruptNotice] = useState<string | null>(null);

  // Refs
  const lobbyVideoRef = useRef<HTMLVideoElement | null>(null);
  const roomPipVideoRef = useRef<HTMLVideoElement | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const recordStartedAtRef = useRef<number>(0);
  const recordingActiveRef = useRef(false);
  const activeSttProviderRef = useRef<"deepgram_stream" | "web_speech">("web_speech");
  const deepgramClientRef = useRef<DeepgramStreamClient | null>(null);
  const aiEndedAtMsRef = useRef<number | null>(null);
  const liveWordCountRef = useRef<number>(0);
  const lastSpeechAtMsRef = useRef<number>(0);
  const lastFillerReactionRef = useRef<number>(0);
  const autoTurnTimerRef = useRef<number | null>(null);
  const autoTurnIntervalRef = useRef<number | null>(null);
  const reactionResetTimerRef = useRef<number | null>(null);
  const audioEngineRef = useRef<InterviewAudioEngine | null>(null);
  const cvFileInputRef = useRef<HTMLInputElement | null>(null);
  const micTestStreamRef = useRef<MediaStream | null>(null);
  const micTestCtxRef = useRef<AudioContext | null>(null);
  const micTestRafRef = useRef<number | null>(null);
  const speechRecRef = useRef<{
    stop: () => void;
    abort: () => void;
    onend: (() => void) | null;
  } | null>(null);
  const speechCommittedRef = useRef<string>("");
  const speechFinalRef = useRef<string>("");
  const speechInterimRef = useRef<string>("");
  const speechErrorRef = useRef<string | null>(null);

  const selectedPersona = INTERVIEW_PERSONA_UI[activeSession?.personaKey ?? personaKey];
  const selectedTheme = ROBOT_PERSONA_THEMES[selectedPersona.key];
  const camMetrics = useLocalCameraMetrics(roomPipVideoRef, camEnabled, stage === "room");

  const stopMicTest = useCallback(() => {
    if (micTestRafRef.current !== null) {
      cancelAnimationFrame(micTestRafRef.current);
      micTestRafRef.current = null;
    }
    if (micTestCtxRef.current) {
      void micTestCtxRef.current.close().catch(() => undefined);
      micTestCtxRef.current = null;
    }
    if (micTestStreamRef.current) {
      for (const track of micTestStreamRef.current.getTracks()) {
        track.stop();
      }
      micTestStreamRef.current = null;
    }
    setMicTesting(false);
    setMicTestLevel(0);
  }, []);

  // When Deepgram streaming is enabled, every browser with getUserMedia + WebSocket is supported.
  // Otherwise, fall back to strict Chrome/Edge allowlist for Web Speech API.
  useEffect(() => {
    if (typeof window === "undefined") return;
    if (deepgramEnabled) {
      const canStream =
        typeof navigator !== "undefined" &&
        typeof navigator.mediaDevices?.getUserMedia === "function" &&
        typeof window.WebSocket === "function";
      if (canStream) {
        setBrowserBlockReason(null);
        setSupportsWebSpeech(true);
      } else {
        setBrowserBlockReason(
          "Browser ini belum mendukung mikrofon atau WebSocket real-time. Perbarui browser kamu untuk melanjutkan.",
        );
        setSupportsWebSpeech(false);
      }
      return;
    }
    let cancelled = false;
    const detect = async () => {
      const w = window as unknown as {
        SpeechRecognition?: unknown;
        webkitSpeechRecognition?: unknown;
      };
      const hasApi = Boolean(w.SpeechRecognition || w.webkitSpeechRecognition);
      if (!hasApi) {
        if (!cancelled) {
          setBrowserBlockReason(
            "Browser ini belum mendukung pengenalan suara real-time. Fitur ini hanya tersedia di Google Chrome atau Microsoft Edge.",
          );
          setSupportsWebSpeech(false);
        }
        return;
      }

      const nav = navigator as Navigator & {
        brave?: { isBrave?: () => Promise<boolean> };
      };
      let isBrave = false;
      try {
        if (typeof nav.brave?.isBrave === "function") {
          isBrave = await nav.brave.isBrave();
        }
      } catch {
        isBrave = false;
      }
      if (isBrave) {
        if (!cancelled) {
          setBrowserBlockReason(
            "Browser Brave tidak didukung karena memblokir layanan pengenalan suara real-time. Buka halaman ini di Google Chrome atau Microsoft Edge.",
          );
          setSupportsWebSpeech(false);
        }
        return;
      }

      const ua = nav.userAgent || "";
      const isExcludedFork =
        /\b(OPR|Opera|Vivaldi|YaBrowser|SamsungBrowser|UCBrowser|DuckDuckGo|Arc|CriOS|FxiOS|EdgiOS)\b/i.test(
          ua,
        );
      const isEdge = /\bEdg\//.test(ua) || /\bEdgA\//.test(ua);
      const isChrome =
        /\bChrome\//.test(ua) &&
        !isEdge &&
        !isExcludedFork &&
        (nav.vendor === "Google Inc." || !nav.vendor);

      if (!cancelled) {
        if (isChrome || isEdge) {
          setBrowserBlockReason(null);
          setSupportsWebSpeech(true);
        } else {
          setBrowserBlockReason(
            "Browser ini tidak didukung untuk fitur suara real-time. Buka halaman ini di Google Chrome atau Microsoft Edge.",
          );
          setSupportsWebSpeech(false);
        }
      }
    };
    void detect();
    return () => {
      cancelled = true;
    };
  }, [deepgramEnabled]);

  // Quietly inspect existing mic permission on mount (no prompt dialog)
  useEffect(() => {
    if (typeof navigator === "undefined" || !navigator.permissions?.query) {
      return;
    }
    let mounted = true;
    let statusObj: PermissionStatus | null = null;
    const sync = (state: PermissionState) => {
      if (!mounted) return;
      if (state === "granted") setMicStatus("granted");
      else if (state === "denied") setMicStatus("denied");
      else setMicStatus("unknown");
    };
    navigator.permissions
      .query({ name: "microphone" as PermissionName })
      .then((res) => {
        statusObj = res;
        sync(res.state);
        res.onchange = () => sync(res.state);
      })
      .catch(() => undefined);
    return () => {
      mounted = false;
      if (statusObj) statusObj.onchange = null;
      stopMicTest();
    };
  }, [stopMicTest]);

  const toggleMicTest = useCallback(async () => {
    setErrorMsg(null);
    if (micTesting) {
      stopMicTest();
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      micTestStreamRef.current = stream;
      setMicStatus("granted");
      setMicTesting(true);
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) {
        return;
      }
      const ctx = new AudioCtx();
      micTestCtxRef.current = ctx;
      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      source.connect(analyser);
      const bins = new Uint8Array(analyser.frequencyBinCount);
      const tick = () => {
        analyser.getByteFrequencyData(bins);
        let sum = 0;
        for (let i = 0; i < bins.length; i += 1) {
          sum += bins[i] ?? 0;
        }
        const avg = sum / Math.max(1, bins.length);
        setMicTestLevel(Math.min(100, Math.round((avg / 90) * 100)));
        micTestRafRef.current = requestAnimationFrame(tick);
      };
      micTestRafRef.current = requestAnimationFrame(tick);
    } catch {
      setMicStatus("denied");
      stopMicTest();
      setErrorMsg(
        "Izin mikrofon ditolak atau perangkat tidak tersedia. Aktifkan izin mikrofon di browser terlebih dahulu.",
      );
    }
  }, [micTesting, stopMicTest]);

  const cancelAutoTurn = useCallback(() => {
    if (autoTurnTimerRef.current !== null) {
      window.clearTimeout(autoTurnTimerRef.current);
      autoTurnTimerRef.current = null;
    }
    if (autoTurnIntervalRef.current !== null) {
      window.clearInterval(autoTurnIntervalRef.current);
      autoTurnIntervalRef.current = null;
    }
    setAutoTurnCountdown(null);
  }, []);

  const flashLiveRobotReaction = useCallback((clip: InterviewClipKey) => {
    if (reactionResetTimerRef.current !== null) {
      window.clearTimeout(reactionResetTimerRef.current);
    }
    setCurrentClip(clip);
    reactionResetTimerRef.current = window.setTimeout(() => {
      reactionResetTimerRef.current = null;
      if (recordingActiveRef.current) {
        setCurrentClip("listening_nod");
      }
    }, 2100);
  }, []);

  // Lazily initialize Web Audio engine
  useEffect(() => {
    audioEngineRef.current = new InterviewAudioEngine();
    return () => {
      cancelAutoTurn();
      if (reactionResetTimerRef.current !== null) {
        window.clearTimeout(reactionResetTimerRef.current);
      }
      deepgramClientRef.current?.abort();
      deepgramClientRef.current = null;
      audioEngineRef.current?.dispose();
      audioEngineRef.current = null;
    };
  }, [cancelAutoTurn]);

  // Warm single transparent robot bust WebP (28 KB) in browser cache
  useEffect(() => {
    if (stage !== "lobby") {
      return;
    }
    const img = new Image();
    img.src = "/interview-avatars/lk-robot-bust.webp";
  }, [stage]);

  // Preload 3 cached backchannel MP3s (~7 KB each) for the active persona & language in the room
  useEffect(() => {
    if (stage !== "room" || !activeSession?.personaKey) {
      return;
    }
    void audioEngineRef.current?.preloadBackchannels(
      activeSession.personaKey,
      activeSession.language,
    );
  }, [stage, activeSession?.personaKey, activeSession?.language]);

  // Manage local webcam preview stream
  const stopMediaStream = useCallback(() => {
    if (mediaStreamRef.current) {
      for (const track of mediaStreamRef.current.getTracks()) {
        track.stop();
      }
      mediaStreamRef.current = null;
    }
  }, []);

  useEffect(() => {
    let mounted = true;
    const attachStream = async () => {
      if (!camEnabled || typeof navigator === "undefined" || !navigator.mediaDevices) {
        if (lobbyVideoRef.current) lobbyVideoRef.current.srcObject = null;
        if (roomPipVideoRef.current) roomPipVideoRef.current.srcObject = null;
        stopMediaStream();
        return;
      }
      try {
        if (!mediaStreamRef.current) {
          const stream = await navigator.mediaDevices.getUserMedia({
            video: { width: { ideal: 640 }, height: { ideal: 360 }, facingMode: "user" },
            audio: false,
          });
          if (!mounted) {
            for (const track of stream.getTracks()) track.stop();
            return;
          }
          mediaStreamRef.current = stream;
        }
        if (stage === "lobby" && lobbyVideoRef.current) {
          lobbyVideoRef.current.srcObject = mediaStreamRef.current;
        }
        if (stage === "room" && roomPipVideoRef.current) {
          roomPipVideoRef.current.srcObject = mediaStreamRef.current;
        }
      } catch {
        setCamEnabled(false);
      }
    };
    void attachStream();
    return () => {
      mounted = false;
    };
  }, [camEnabled, stage, stopMediaStream]);

  useEffect(() => {
    return () => stopMediaStream();
  }, [stopMediaStream]);

  // Active meeting timer
  useEffect(() => {
    if (stage !== "room" || callPhase === "ending") {
      return;
    }
    const id = window.setInterval(() => {
      setElapsedSeconds((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(id);
  }, [stage, callPhase]);

  // Recording duration ticker
  useEffect(() => {
    if (callPhase !== "recording") {
      setRecordingMs(0);
      return;
    }
    const id = window.setInterval(() => {
      setRecordingMs(Date.now() - recordStartedAtRef.current);
    }, 200);
    return () => window.clearInterval(id);
  }, [callPhase]);

  // Exit guard while in fullscreen meeting room
  useEffect(() => {
    if (stage !== "room") {
      return;
    }
    const handler = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [stage]);

  // Robot LED visor updates declaratively from currentClip, callPhase, and speakLevel

  const playAiResponse = useCallback(
    async (
      chunks: AudioChunkPayload[],
      emotionClip: InterviewClipKey,
      text: string,
      isFinal: boolean,
      options: { degraded?: boolean; reactionClip?: InterviewClipKey | null } = {},
    ) => {
      setSubtitleText(text);
      setCurrentClip(emotionClip);
      setCallPhase("ai_speaking");
      setTtsDegraded(Boolean(options.degraded));
      audioEngineRef.current?.stopTypingSfx();

      // Escalate Raka's emotion heat meter & play subtle SFX
      setEmotionHeat((prev) => {
        if (emotionClip === "speaking_angry") return Math.min(100, prev + 32);
        if (emotionClip === "speaking_annoyed" || options.reactionClip === "reaction_skeptical") {
          return Math.min(100, prev + 18);
        }
        if (emotionClip === "speaking_warm" || options.reactionClip === "reaction_impressed") {
          return Math.max(15, prev - 14);
        }
        return prev;
      });
      if (emotionClip === "speaking_angry") {
        audioEngineRef.current?.playEmotionSfx("angry");
      } else if (emotionClip === "speaking_annoyed") {
        audioEngineRef.current?.playEmotionSfx("annoyed");
      } else if (options.reactionClip === "reaction_impressed") {
        audioEngineRef.current?.playEmotionSfx("impressed");
      }

      if (chunks.length === 0) {
        setShowSubtitle(true);
      }

      await audioEngineRef.current?.playChunks(chunks, {
        onLevel: setSpeakLevel,
        onChunkStart: (chunk) => setSubtitleText(chunk.text),
        onEnd: () => {
          aiEndedAtMsRef.current = Date.now();
          setSubtitleText(text);
          setSpeakLevel(0);
          if (isFinal) {
            setShouldEndNext(true);
            setCurrentClip("closing_wave");
            setCallPhase("user_idle");
          } else {
            setCurrentClip("listening_nod");
            setCallPhase("user_idle");
          }
        },
      });
    },
    [],
  );

  const handleInlineCvUpload = async (file: File | null) => {
    if (!file) return;
    setCvUploadError(null);
    if (!isAuthenticated || !isVerified) {
      window.location.href = "/login?next=/interview";
      return;
    }
    if (file.size > 3 * 1024 * 1024) {
      setCvUploadError("Ukuran PDF maksimal 3 MB.");
      return;
    }
    setBusyCvUpload(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const res = await fetch("/api/interview/cv-extract", {
        method: "POST",
        body: formData,
      });
      const json = await res.json();
      if (!res.ok) {
        setCvUploadError(json?.error?.message ?? "Gagal membaca PDF CV.");
        return;
      }
      setCustomCv({
        fileName: json.data.fileName,
        text: json.data.text,
      });
      setUseActiveCv(false);
    } catch {
      setCvUploadError("Gagal mengunggah PDF. Coba lagi sebentar.");
    } finally {
      setBusyCvUpload(false);
      if (cvFileInputRef.current) {
        cvFileInputRef.current.value = "";
      }
    }
  };

  const handleStartSession = async () => {
    setErrorMsg(null);
    if (!isAuthenticated || !isVerified) {
      window.location.href = "/login?next=/interview";
      return;
    }
    const roleTrimmed = targetRole.trim();
    if (roleTrimmed.length < 2) {
      setErrorMsg("Isi posisi target terlebih dahulu.");
      return;
    }
    if (personaKey === "raka" && !brutalConsent) {
      setErrorMsg("Centang persetujuan Mode Brutal terlebih dahulu.");
      return;
    }
    if (supportsWebSpeech !== true) {
      setErrorMsg(
        browserBlockReason ??
          "Fitur ini hanya tersedia di Google Chrome atau Microsoft Edge. Buka kembali halaman di browser yang didukung.",
      );
      return;
    }

    // MUST run synchronously inside the tap gesture before any await so iOS Safari unlocks audio.
    audioEngineRef.current?.unlock();
    stopMicTest();
    if (micStatus !== "granted") {
      try {
        const probeStream = await navigator.mediaDevices.getUserMedia({ audio: true });
        for (const t of probeStream.getTracks()) t.stop();
        setMicStatus("granted");
      } catch {
        setMicStatus("denied");
        setErrorMsg(
          "Izinkan akses mikrofon terlebih dahulu sebelum masuk ruang meeting (kredit belum dipotong).",
        );
        return;
      }
    }

    camMetrics.resetMetrics();
    setBusyStart(true);

    try {
      const res = await fetch("/api/interview/sessions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          targetRole: roleTrimmed,
          targetJdText: targetJdText.trim() || null,
          personaKey,
          language,
          useActiveCv: !customCv && useActiveCv && Boolean(activeCvTitle),
          customCv: customCv ?? null,
          brutalConsent,
          durationPreset,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setErrorMsg(json?.error?.message ?? "Gagal memulai sesi wawancara.");
        if (typeof json?.error?.details?.creditBalance === "number") {
          dispatchCreditsUpdated(json.error.details.creditBalance);
        }
        return;
      }

      const { session, firstTurn, tts, creditBalance: nextBalance } = json.data;
      if (typeof nextBalance === "number") {
        dispatchCreditsUpdated(nextBalance);
      }

      const detail: InterviewSessionDetailDto = {
        ...session,
        cvProfileId: null,
        cvSnapshot: null,
        targetJdText: targetJdText.trim() || null,
        maxDurationSeconds: durationPreset === "quick" ? 480 : 720,
        cameraMetrics: null,
        report: null,
        turns: [firstTurn],
      };

      setActiveSession(detail);
      setElapsedSeconds(0);
      setTurnsRemaining(Math.max(0, session.maxTurns - 1));
      setShouldEndNext(false);
      setTtsDegraded(false);
      setEmotionHeat(session.personaKey === "raka" ? 40 : 20);
      setConfirmEndOpen(false);
      setStage("room");

      if (document.documentElement.requestFullscreen) {
        void document.documentElement.requestFullscreen().catch(() => undefined);
      }

      await playAiResponse(
        tts.chunks ?? [],
        firstTurn.emotionClip ?? "speaking_normal",
        firstTurn.transcriptText,
        false,
        { degraded: Boolean(tts.degraded) },
      );
    } catch {
      setErrorMsg("Koneksi gagal saat memulai sesi. Silakan coba lagi.");
    } finally {
      setBusyStart(false);
    }
  };

  const stopRecordingAndSend = useCallback(
    async (interruptOpts?: {
      interruptedByAi?: boolean;
      interruptReason?: "rambling" | "stalling";
    }) => {
      if (!recordingActiveRef.current || !activeSession) {
        return;
      }
      recordingActiveRef.current = false;
      cancelAutoTurn();
      if (reactionResetTimerRef.current !== null) {
        window.clearTimeout(reactionResetTimerRef.current);
        reactionResetTimerRef.current = null;
      }

      const interruptedByAi = Boolean(interruptOpts?.interruptedByAi);
      const interruptReason = interruptOpts?.interruptReason ?? null;
      if (interruptedByAi) {
        const personaName = INTERVIEW_PERSONA_UI[activeSession.personaKey].name;
        setInterruptNotice(
          interruptReason === "stalling"
            ? `${personaName} memotong karena terlalu lama diam.`
            : `${personaName} memotong — jawaban terlalu panjang.`,
        );
        audioEngineRef.current?.playEmotionSfx("annoyed");
        window.setTimeout(() => setInterruptNotice(null), 3500);
      }

      const durationMs = Math.max(0, Date.now() - recordStartedAtRef.current);
      setCallPhase("thinking");
      setCurrentClip("thinking_notes");
      setUserVadSpeaking(false);
      setIsReconnectingDg(false);
      if (!interruptedByAi) {
        audioEngineRef.current?.playBackchannel(
          activeSession.personaKey,
          activeSession.language,
          1200,
        );
      }
      audioEngineRef.current?.startTypingSfx();

      let transcript = "";
      let recErr: string | null = null;
      let deliveryMeta: Record<string, unknown> | null = null;
      const sttProvider = activeSttProviderRef.current;

      if (sttProvider === "deepgram_stream") {
        const dg = deepgramClientRef.current;
        deepgramClientRef.current = null;
        if (dg) {
          const res = await dg.stop();
          transcript = res.transcript;
          recErr = res.error;
          deliveryMeta = res.deliveryMeta as unknown as Record<string, unknown>;
        }
      } else {
        // Stop live Web Speech recognition and allow a brief flush of the final phrase.
        const speechRec = speechRecRef.current;
        speechRecRef.current = null;
        if (speechRec) {
          await new Promise<void>((resolve) => {
            let done = false;
            const finish = () => {
              if (done) return;
              done = true;
              resolve();
            };
            const timer = window.setTimeout(finish, 300);
            speechRec.onend = () => {
              window.clearTimeout(timer);
              finish();
            };
            try {
              speechRec.stop();
            } catch {
              window.clearTimeout(timer);
              finish();
            }
          });
        }
        transcript = [speechCommittedRef.current, speechFinalRef.current, speechInterimRef.current]
          .join(" ")
          .replace(/\s+/g, " ")
          .trim()
          .slice(0, 4000);
        recErr = speechErrorRef.current;
        speechCommittedRef.current = "";
        speechFinalRef.current = "";
        speechInterimRef.current = "";
        speechErrorRef.current = null;
      }
      setLiveUserTranscript("");

      if (transcript.length < 2 && !interruptedByAi) {
        audioEngineRef.current?.stopTypingSfx();
        if (recErr === "not-allowed" || recErr === "network") {
          setCallPhase("user_idle");
          setCurrentClip("listening_nod");
          setErrorMsg(
            recErr === "not-allowed"
              ? "Izin mikrofon ditolak di browser. Aktifkan izin lalu coba lagi."
              : sttProvider === "deepgram_stream"
                ? "Koneksi layanan suara real-time terputus. Pastikan internet stabil lalu coba lagi."
                : "Koneksi layanan suara Chrome terputus. Pastikan internet stabil lalu coba lagi.",
          );
          return;
        }

        const UNHEARD_LINES: Record<string, { id: [string, string]; en: [string, string] }> = {
          rina: {
            id: [
              "Maaf, suaranya kurang jelas ya. Bisa diulangi?",
              "Eh, tadi kayaknya kepotong deh. Boleh ulangi sebentar?",
            ],
            en: [
              "Sorry, I missed that. Could you repeat it?",
              "Oops, your voice cut out a bit. Mind saying that again?",
            ],
          },
          bima: {
            id: [
              "Suaranya nggak masuk. Coba ulangi lagi.",
              "Belum kedengeran jelas. Bisa ulangi singkat?",
            ],
            en: [
              "I didn't catch that. Please say it again.",
              "Your audio didn't come through clearly. One more time?",
            ],
          },
          dian: {
            id: [
              "Hmm? Nggak kedengeran tuh. Coba ulangi.",
              "Hah, kamu ngomong apa? Suaranya hilang.",
            ],
            en: [
              "Hmm? Didn't catch a word of that. Try again.",
              "Sorry, were you speaking? I heard nothing.",
            ],
          },
          raka: {
            id: [
              "Woi, ngomong apa sih lu? Nggak kedengeran!",
              "Hah? Suara lu nggak masuk, ulangi yang jelas!",
            ],
            en: [
              "What the hell did you just say? I couldn't hear you!",
              "Speak up—your audio didn't come through at all!",
            ],
          },
        };
        const linePair =
          UNHEARD_LINES[activeSession.personaKey]?.[
            activeSession.language === "en" ? "en" : "id"
          ] ?? UNHEARD_LINES.rina?.id;
        const isSharp = activeSession.personaKey === "raka" || activeSession.personaKey === "dian";
        setErrorMsg(null);
        setCallPhase("ai_speaking");
        setCurrentClip(isSharp ? "speaking_annoyed" : "speaking_normal");
        setSubtitleText(linePair?.[0] ?? "Maaf, suaranya kurang jelas. Bisa diulangi?");
        await audioEngineRef.current?.playUnheard(
          activeSession.personaKey,
          activeSession.language,
          {
            onStart: (idx) => {
              if (linePair?.[idx]) {
                setSubtitleText(linePair[idx]);
              }
            },
            onLevel: setSpeakLevel,
            onEnd: () => {
              setSpeakLevel(0);
              setCurrentClip("listening_nod");
              setCallPhase("user_idle");
            },
          },
        );
        if (!audioEngineRef.current) {
          setCurrentClip("listening_nod");
          setCallPhase("user_idle");
        }
        return;
      }

      try {
        const effectiveTranscript =
          transcript.length >= 2 ? transcript : "(kandidat terdiam lama dan belum mulai menjawab)";
        const form = new FormData();
        form.append("transcript", effectiveTranscript);
        form.append("sttProvider", sttProvider);
        form.append("audioDurationMs", String(Math.max(500, durationMs)));
        form.append("elapsedSeconds", String(elapsedSeconds));
        form.append("cameraMetrics", JSON.stringify(camMetrics.getMetricsSnapshot()));
        if (deliveryMeta) {
          form.append("deliveryMeta", JSON.stringify(deliveryMeta));
        }
        if (interruptedByAi && interruptReason) {
          form.append("interruptedByAi", "true");
          form.append("interruptReason", interruptReason);
        }

        const res = await fetch(`/api/interview/sessions/${activeSession.id}/turn?stream=1`, {
          method: "POST",
          body: form,
        });

        if (!res.ok || !res.body) {
          const json = await res.json().catch(() => null);
          audioEngineRef.current?.stopTypingSfx();
          setCallPhase("user_idle");
          setCurrentClip("idle_neutral");
          setErrorMsg(json?.error?.message ?? "Gagal memproses jawaban. Coba ulangi.");
          return;
        }

        setErrorMsg(null);
        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buffer = "";
        let streamOpenedPlayback = false;
        let streamedTextParts: string[] = [];
        let streamFinalMeta: {
          emotionClip: InterviewClipKey;
          reactionClip: InterviewClipKey | null;
          shouldEnd: boolean;
        } = { emotionClip: "speaking_normal", reactionClip: null, shouldEnd: false };

        const ensurePlaybackStarted = () => {
          if (streamOpenedPlayback) return;
          streamOpenedPlayback = true;
          audioEngineRef.current?.stopTypingSfx();
          setCallPhase("ai_speaking");
          setCurrentClip(streamFinalMeta.emotionClip);
          setEmotionHeat((prev) => {
            if (streamFinalMeta.emotionClip === "speaking_angry") return Math.min(100, prev + 32);
            if (
              streamFinalMeta.emotionClip === "speaking_annoyed" ||
              streamFinalMeta.reactionClip === "reaction_skeptical"
            ) {
              return Math.min(100, prev + 18);
            }
            if (
              streamFinalMeta.emotionClip === "speaking_warm" ||
              streamFinalMeta.reactionClip === "reaction_impressed"
            ) {
              return Math.max(15, prev - 14);
            }
            return prev;
          });
          if (streamFinalMeta.emotionClip === "speaking_angry") {
            audioEngineRef.current?.playEmotionSfx("angry");
          } else if (streamFinalMeta.emotionClip === "speaking_annoyed") {
            audioEngineRef.current?.playEmotionSfx("annoyed");
          } else if (streamFinalMeta.reactionClip === "reaction_impressed") {
            audioEngineRef.current?.playEmotionSfx("impressed");
          }
          audioEngineRef.current?.beginStreamPlayback({
            onLevel: setSpeakLevel,
            onChunkStart: (chunk) => setSubtitleText(chunk.text),
            onEnd: () => {
              aiEndedAtMsRef.current = Date.now();
              setSpeakLevel(0);
              setSubtitleText((prev) => prev || streamedTextParts.join(" "));
              if (streamFinalMeta.shouldEnd) {
                setShouldEndNext(true);
                setCurrentClip("closing_wave");
                setCallPhase("user_idle");
              } else {
                setCurrentClip("listening_nod");
                setCallPhase("user_idle");
              }
            },
          });
        };

        const processLine = (line: string) => {
          const trimmed = line.trim();
          if (!trimmed) return;
          let evt: Record<string, unknown>;
          try {
            evt = JSON.parse(trimmed) as Record<string, unknown>;
          } catch {
            return;
          }
          if (evt.type === "meta") {
            streamFinalMeta = {
              emotionClip: (evt.emotionClip as InterviewClipKey) ?? "speaking_normal",
              reactionClip: (evt.reactionClip as InterviewClipKey | null) ?? null,
              shouldEnd: Boolean(evt.shouldEnd),
            };
            setCurrentClip(streamFinalMeta.emotionClip);
          } else if (evt.type === "chunk" && evt.chunk) {
            const chunk = evt.chunk as AudioChunkPayload;
            streamedTextParts.push(chunk.text);
            setTtsDegraded(false);
            ensurePlaybackStarted();
            audioEngineRef.current?.pushStreamChunk(chunk);
          } else if (evt.type === "text_only") {
            const txt = typeof evt.text === "string" ? evt.text : "";
            if (txt) {
              streamedTextParts.push(txt);
              setTtsDegraded(true);
              setShowSubtitle(true);
              setSubtitleText(streamedTextParts.join(" "));
            }
          } else if (evt.type === "done") {
            const {
              userTurn,
              aiTurn,
              shouldEnd,
              turnsRemaining: left,
              ttsDegraded: degraded,
            } = evt as {
              userTurn: InterviewSessionDetailDto["turns"][number];
              aiTurn: InterviewSessionDetailDto["turns"][number];
              shouldEnd: boolean;
              turnsRemaining: number;
              ttsDegraded: boolean;
            };
            streamFinalMeta.shouldEnd = Boolean(shouldEnd);
            setTurnsRemaining(left);
            setTtsDegraded(Boolean(degraded));
            setActiveSession((prev) =>
              prev
                ? {
                    ...prev,
                    currentTurnIndex: aiTurn.turnIndex,
                    turns: [...prev.turns, userTurn, aiTurn],
                  }
                : prev,
            );
            if (streamOpenedPlayback) {
              audioEngineRef.current?.endStreamPlayback();
            } else {
              audioEngineRef.current?.stopTypingSfx();
              setSubtitleText(aiTurn.transcriptText);
              setShowSubtitle(true);
              aiEndedAtMsRef.current = Date.now();
              setShouldEndNext(Boolean(shouldEnd));
              setCurrentClip(shouldEnd ? "closing_wave" : "listening_nod");
              setCallPhase("user_idle");
            }
          } else if (evt.type === "error") {
            streamedTextParts = [];
            audioEngineRef.current?.stopSpeech();
            audioEngineRef.current?.stopTypingSfx();
            setCallPhase("user_idle");
            setCurrentClip("idle_neutral");
            setErrorMsg(
              typeof evt.message === "string"
                ? evt.message
                : "Gagal memproses jawaban. Coba ulangi.",
            );
          }
        };

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split("\n");
          buffer = lines.pop() ?? "";
          for (const line of lines) {
            processLine(line);
          }
        }
        if (buffer.trim()) {
          processLine(buffer);
        }
        if (streamOpenedPlayback) {
          audioEngineRef.current?.endStreamPlayback();
        }
      } catch {
        audioEngineRef.current?.stopSpeech();
        audioEngineRef.current?.stopTypingSfx();
        setCallPhase("user_idle");
        setCurrentClip("idle_neutral");
        setErrorMsg("Koneksi terputus saat mengirim jawaban. Coba ulangi.");
      }
    },
    [activeSession, camMetrics, cancelAutoTurn, elapsedSeconds],
  );

  const startRecording = useCallback(async () => {
    setErrorMsg(null);
    if (callPhase !== "user_idle" || connectingMic) {
      return;
    }
    audioEngineRef.current?.unlock();

    if (deepgramEnabled && activeSession) {
      audioEngineRef.current?.stopSpeech();
      stopMicTest();
      cancelAutoTurn();
      setLiveUserTranscript("");
      setUserVadSpeaking(false);
      setIsReconnectingDg(false);
      liveWordCountRef.current = 0;
      lastSpeechAtMsRef.current = Date.now();
      lastFillerReactionRef.current = 0;
      setConnectingMic(true);
      const client = new DeepgramStreamClient();
      deepgramClientRef.current = client;
      activeSttProviderRef.current = "deepgram_stream";
      const isSharpPersona =
        activeSession.personaKey === "raka" || activeSession.personaKey === "dian";
      try {
        await client.start(
          activeSession.id,
          {
            onTranscript: (preview, wordCount) => {
              setLiveUserTranscript(preview);
              if (wordCount > liveWordCountRef.current) {
                lastSpeechAtMsRef.current = Date.now();
                cancelAutoTurn();
              }
              liveWordCountRef.current = wordCount;
              // Real-time robot reaction when sharp personas hear repeated filler bursts.
              if (isSharpPersona && preview.length > 10) {
                const fillers =
                  preview.match(/\b(?:e{2,}|eh+|em{2,}|hmm+|anu|kayak(?:nya)?|uh+|um+)\b/gi) ?? [];
                if (fillers.length >= 3 && Date.now() - lastFillerReactionRef.current > 8000) {
                  lastFillerReactionRef.current = Date.now();
                  flashLiveRobotReaction("reaction_skeptical");
                }
              }
            },
            onSpeechActivity: (speaking) => {
              setUserVadSpeaking(speaking);
              if (speaking) {
                lastSpeechAtMsRef.current = Date.now();
                cancelAutoTurn();
              }
            },
            onUtteranceEnd: (_transcript, wordCount) => {
              if (!autoTurnEnabled || !recordingActiveRef.current || wordCount < 4) {
                return;
              }
              if (autoTurnTimerRef.current !== null) {
                return;
              }
              setAutoTurnCountdown(3);
              let left = 3;
              autoTurnIntervalRef.current = window.setInterval(() => {
                left -= 1;
                if (left > 0) setAutoTurnCountdown(left);
              }, 850);
              autoTurnTimerRef.current = window.setTimeout(() => {
                cancelAutoTurn();
                void stopRecordingAndSend();
              }, 2600);
            },
            onReconnecting: (reconnecting) => setIsReconnectingDg(reconnecting),
          },
          { aiEndedAtMs: aiEndedAtMsRef.current },
        );
        recordStartedAtRef.current = Date.now();
        lastSpeechAtMsRef.current = Date.now();
        recordingActiveRef.current = true;
        setCallPhase("recording");
        setCurrentClip("listening_nod");
      } catch (err) {
        client.abort();
        deepgramClientRef.current = null;
        recordingActiveRef.current = false;
        setIsReconnectingDg(false);
        setErrorMsg(
          err instanceof Error
            ? err.message
            : "Gagal menghubungkan layanan suara real-time. Pastikan izin mikrofon aktif lalu coba lagi.",
        );
      } finally {
        setConnectingMic(false);
      }
      return;
    }

    activeSttProviderRef.current = "web_speech";
    type SpeechRecResultEvent = {
      resultIndex: number;
      results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }>;
    };
    type SpeechRecErrorEvent = { error?: string };
    type SpeechRecInstance = {
      lang: string;
      continuous: boolean;
      interimResults: boolean;
      onresult: ((ev: SpeechRecResultEvent) => void) | null;
      onerror: ((ev: SpeechRecErrorEvent) => void) | null;
      onend: (() => void) | null;
      start: () => void;
      stop: () => void;
      abort: () => void;
    };
    const SpeechRecCtor =
      (
        window as unknown as {
          SpeechRecognition?: new () => SpeechRecInstance;
          webkitSpeechRecognition?: new () => SpeechRecInstance;
        }
      ).SpeechRecognition ||
      (
        window as unknown as {
          webkitSpeechRecognition?: new () => SpeechRecInstance;
        }
      ).webkitSpeechRecognition;

    if (!SpeechRecCtor) {
      setErrorMsg(
        "Browser ini belum mendukung pengenalan suara real-time. Gunakan Google Chrome atau Microsoft Edge.",
      );
      return;
    }

    try {
      audioEngineRef.current?.stopSpeech();
      stopMicTest();
      speechCommittedRef.current = "";
      speechFinalRef.current = "";
      speechInterimRef.current = "";
      speechErrorRef.current = null;
      setLiveUserTranscript("");
      recordStartedAtRef.current = Date.now();
      recordingActiveRef.current = true;

      // Exclusive mic ownership for Chrome Web Speech (avoids MediaRecorder conflict).
      const launchRecognition = () => {
        if (!recordingActiveRef.current) return;
        const rec = new SpeechRecCtor();
        rec.lang = (activeSession?.language ?? language) === "en" ? "en-US" : "id-ID";
        rec.continuous = true;
        rec.interimResults = true;
        rec.onresult = (ev) => {
          let finalText = "";
          let interimText = "";
          for (let i = 0; i < ev.results.length; i += 1) {
            const r = ev.results[i];
            const chunk = r?.[0]?.transcript ?? "";
            if (r?.isFinal) finalText += ` ${chunk}`;
            else interimText += ` ${chunk}`;
          }
          speechFinalRef.current = finalText.trim();
          speechInterimRef.current = interimText.trim();
          const preview = [
            speechCommittedRef.current,
            speechFinalRef.current,
            speechInterimRef.current,
          ]
            .join(" ")
            .replace(/\s+/g, " ")
            .trim();
          setLiveUserTranscript(preview);
        };
        rec.onerror = (ev) => {
          const code = ev?.error ?? "unknown";
          if (code !== "no-speech" && code !== "aborted") {
            speechErrorRef.current = code;
          }
        };
        rec.onend = () => {
          // Commit finalized segment and auto-restart if user hasn't stopped yet.
          if (speechFinalRef.current) {
            speechCommittedRef.current = `${speechCommittedRef.current} ${speechFinalRef.current}`
              .replace(/\s+/g, " ")
              .trim();
            speechFinalRef.current = "";
          }
          speechInterimRef.current = "";
          if (recordingActiveRef.current && speechErrorRef.current !== "not-allowed") {
            try {
              launchRecognition();
            } catch {
              // Wait for user to click Stop.
            }
          }
        };
        speechRecRef.current = rec;
        rec.start();
      };

      launchRecognition();
      setCallPhase("recording");
      setCurrentClip("listening_nod");
    } catch {
      recordingActiveRef.current = false;
      setErrorMsg("Gagal memulai pengenalan suara. Pastikan izin mikrofon aktif di Chrome/Edge.");
    }
  }, [
    callPhase,
    connectingMic,
    deepgramEnabled,
    activeSession,
    language,
    stopMicTest,
    autoTurnEnabled,
    cancelAutoTurn,
    flashLiveRobotReaction,
    stopRecordingAndSend,
  ]);

  // AI interruption & live silence reaction while candidate is recording (NO user barge-in into AI).
  useEffect(() => {
    if (callPhase !== "recording" || !activeSession) {
      return;
    }
    const pKey = activeSession.personaKey;
    const isSharp = pKey === "raka" || pKey === "dian";

    // Condition 1: Rambling limit (Raka cuts at 65s, Dian at 80s, others at 120s hard cap).
    const maxMs = pKey === "raka" ? 65_000 : pKey === "dian" ? 80_000 : 120_000;
    if (recordingMs >= maxMs) {
      void stopRecordingAndSend(
        isSharp ? { interruptedByAi: true, interruptReason: "rambling" } : undefined,
      );
      return;
    }

    // Condition 2: Stalling / freezing with <3 words for >= 11s (Raka / Dian only).
    if (isSharp && recordingMs >= 11_000 && liveWordCountRef.current < 3) {
      void stopRecordingAndSend({ interruptedByAi: true, interruptReason: "stalling" });
      return;
    }

    // Live skeptical glance when user freezes mid-answer >= 3.5s on Raka / Dian.
    if (
      isSharp &&
      liveWordCountRef.current >= 3 &&
      !userVadSpeaking &&
      Date.now() - lastSpeechAtMsRef.current >= 3500 &&
      Date.now() - lastFillerReactionRef.current > 7000
    ) {
      lastFillerReactionRef.current = Date.now();
      flashLiveRobotReaction("reaction_skeptical");
    }
  }, [
    callPhase,
    recordingMs,
    activeSession,
    userVadSpeaking,
    stopRecordingAndSend,
    flashLiveRobotReaction,
  ]);

  // Spacebar shortcut for hands-free push-to-finish
  useEffect(() => {
    if (stage !== "room" || confirmEndOpen) {
      return;
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code !== "Space" || e.repeat) {
        return;
      }
      const target = e.target as HTMLElement | null;
      if (target && ["INPUT", "TEXTAREA", "BUTTON", "A"].includes(target.tagName)) {
        return;
      }
      e.preventDefault();
      if (callPhase === "user_idle") {
        void startRecording();
      } else if (callPhase === "recording") {
        void stopRecordingAndSend();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [stage, confirmEndOpen, callPhase, startRecording, stopRecordingAndSend]);

  const handleFinishSession = async () => {
    if (!activeSession) {
      return;
    }
    setConfirmEndOpen(false);
    setCallPhase("ending");
    audioEngineRef.current?.stopSpeech();
    recordingActiveRef.current = false;
    cancelAutoTurn();
    setUserVadSpeaking(false);
    setIsReconnectingDg(false);
    if (deepgramClientRef.current) {
      deepgramClientRef.current.abort();
      deepgramClientRef.current = null;
    }
    if (speechRecRef.current) {
      try {
        speechRecRef.current.abort();
      } catch {
        // Ignore already-stopped recognition.
      }
      speechRecRef.current = null;
    }
    if (document.fullscreenElement) {
      void document.exitFullscreen().catch(() => undefined);
    }

    try {
      const res = await fetch(`/api/interview/sessions/${activeSession.id}/finish`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          elapsedSeconds,
          cameraMetrics: camMetrics.getMetricsSnapshot(),
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setErrorMsg(json?.error?.message ?? "Gagal menyusun rapor.");
        setCallPhase("user_idle");
        return;
      }
      const finished: InterviewSessionDetailDto = json.data.session;
      setActiveSession(finished);
      setHistory((prev) => [finished, ...prev.filter((s) => s.id !== finished.id)]);
      setStage("debrief");
    } catch {
      setErrorMsg("Koneksi gagal saat menyusun rapor. Coba klik Akhiri Sesi lagi.");
      setCallPhase("user_idle");
    }
  };

  const handleOpenHistorySession = async (sessionId: string) => {
    setLoadingHistoryId(sessionId);
    setErrorMsg(null);
    try {
      const res = await fetch(`/api/interview/sessions/${sessionId}`);
      const json = await res.json();
      if (!res.ok) {
        setErrorMsg(json?.error?.message ?? "Gagal membuka sesi.");
        return;
      }
      const detail: InterviewSessionDetailDto = json.data.session;
      setActiveSession(detail);
      setElapsedSeconds(detail.elapsedSeconds);
      if (detail.status === "completed" && detail.report) {
        setStage("debrief");
      } else if (detail.status === "active") {
        setTurnsRemaining(
          Math.max(0, detail.maxTurns - detail.turns.filter((t) => t.speaker === "ai").length),
        );
        const lastAi = [...detail.turns].reverse().find((t) => t.speaker === "ai");
        setSubtitleText(lastAi?.transcriptText ?? "");
        setCurrentClip("listening_nod");
        setCallPhase("user_idle");
        setStage("room");
      }
    } catch {
      setErrorMsg("Gagal memuat riwayat sesi.");
    } finally {
      setLoadingHistoryId(null);
    }
  };

  const handleDeleteHistory = async (sessionId: string) => {
    const res = await fetch(`/api/interview/sessions/${sessionId}`, { method: "DELETE" });
    if (res.ok) {
      setHistory((prev) => prev.filter((item) => item.id !== sessionId));
    }
  };

  // =========================================================================
  // STAGE 3: DEBRIEF REPORT
  // =========================================================================
  if (stage === "debrief" && activeSession?.report) {
    const pMeta = INTERVIEW_PERSONA_UI[activeSession.personaKey];
    return (
      <InterviewDebriefView
        report={activeSession.report}
        persona={pMeta}
        targetRole={activeSession.targetRole}
        elapsedSeconds={activeSession.elapsedSeconds}
        onStartNew={() => {
          setActiveSession(null);
          setStage("lobby");
        }}
        onBackToLobby={() => setStage("lobby")}
      />
    );
  }

  // =========================================================================
  // STAGE 2: FULLSCREEN ONLINE MEETING ROOM (100dvh, dark studio)
  // =========================================================================
  if (stage === "room" && activeSession) {
    const isBrutal = selectedPersona.key === "raka";
    const timeLeft = Math.max(0, activeSession.maxDurationSeconds - elapsedSeconds);

    return (
      <div className="fixed inset-0 z-50 flex h-[100dvh] w-screen flex-col overflow-hidden bg-[#0B0F14] text-white">
        {/* Top Minimal Meeting Header */}
        <header className="flex shrink-0 items-center justify-between gap-3 border-b border-white/10 bg-black/30 px-4 py-2.5 sm:px-6">
          <div className="flex min-w-0 items-center gap-2.5">
            <span
              className="h-2.5 w-2.5 shrink-0 rounded-full animate-pulse"
              style={{ backgroundColor: selectedPersona.accentHex }}
            />
            <div className="min-w-0">
              <p className="truncate text-sm font-extrabold">
                {selectedPersona.name} · {activeSession.targetRole}
              </p>
              <p className="truncate text-[11px] text-white/60">
                {callPhase === "ai_speaking"
                  ? "Sedang berbicara..."
                  : callPhase === "thinking"
                    ? "Sedang menyimak & mencatat..."
                    : callPhase === "recording"
                      ? `Merekam jawaban (${formatTimer(recordingMs / 1000)})...`
                      : callPhase === "ending"
                        ? "Menyusun rapor evaluasi..."
                        : "Giliran kamu bicara"}
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            {isBrutal ? (
              <div
                className={cn(
                  "hidden items-center gap-2 rounded-full border px-2.5 py-1 text-[10px] font-extrabold tracking-wide sm:inline-flex",
                  emotionHeat >= 85
                    ? "animate-pulse border-[#FF2A3D] bg-[#7F1D1D]/80 text-[#FFE4E6]"
                    : emotionHeat >= 60
                      ? "border-[#F97316]/60 bg-[#431407]/70 text-[#FED7AA]"
                      : "border-white/15 bg-white/10 text-white/85",
                )}
              >
                <span>{emotionHeat >= 85 ? "MELEDAK" : "EMOSI"}</span>
                <div className="h-1.5 w-14 overflow-hidden rounded-full bg-white/20">
                  <div
                    className="h-full rounded-full transition-all duration-300"
                    style={{
                      width: `${emotionHeat}%`,
                      backgroundColor:
                        emotionHeat >= 85 ? "#FF2A3D" : emotionHeat >= 60 ? "#F97316" : "#FCA5A5",
                    }}
                  />
                </div>
                <span className="tnum-strict">{emotionHeat}%</span>
              </div>
            ) : null}
            <span className="tnum-strict inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-xs font-bold">
              <Clock className="h-3.5 w-3.5 text-[#FCD5D5]" aria-hidden="true" />
              {formatTimer(timeLeft)}
            </span>
            <span className="hidden rounded-full bg-white/10 px-3 py-1 text-xs font-semibold text-white/80 sm:inline-flex">
              Sisa {turnsRemaining} giliran
            </span>
          </div>
        </header>

        {/* Center Main Stage */}
        <main className="relative flex flex-1 items-center justify-center overflow-hidden p-3 sm:p-5">
          <div
            className={cn(
              "relative flex h-full w-full max-w-[1160px] items-center justify-center overflow-hidden rounded-[22px] border bg-[#09090B] transition-all duration-150",
              callPhase === "ai_speaking"
                ? isBrutal
                  ? "border-[#FF2A3D]"
                  : "border-white/40"
                : "border-white/10",
            )}
            style={
              callPhase === "ai_speaking"
                ? {
                    boxShadow: `0 0 ${Math.round(30 + speakLevel * 22)}px ${selectedTheme.borderGlowRgba}`,
                    borderColor: selectedTheme.ledPrimary,
                  }
                : undefined
            }
          >
            <RobotVisorAvatar
              personaKey={selectedPersona.key}
              clip={currentClip}
              callPhase={callPhase}
              speakLevel={speakLevel}
              mode="stage"
            />

            {/* Interviewer Name Pill */}
            <div className="absolute top-4 left-4 z-30 flex items-center gap-2 rounded-full bg-black/65 px-3.5 py-1.5 text-xs font-bold backdrop-blur-md sm:top-auto sm:bottom-4">
              <span
                className="h-2 w-2 rounded-full"
                style={{ backgroundColor: selectedPersona.accentHex }}
              />
              <span>{selectedPersona.shortLabel}</span>
            </div>

            {/* Thinking Indicator Pill */}
            {callPhase === "thinking" ? (
              <div className="absolute top-14 left-4 z-30 inline-flex items-center gap-2 rounded-full bg-black/65 px-3.5 py-1.5 text-xs font-semibold backdrop-blur-md sm:top-4">
                <Loader2 className="h-3.5 w-3.5 animate-spin text-[#FCD5D5]" aria-hidden="true" />
                <span>Menyimak jawabanmu...</span>
              </div>
            ) : null}

            {/* TTS Degraded Subtle Notice */}
            {ttsDegraded ? (
              <div className="absolute bottom-14 left-1/2 z-30 -translate-x-1/2 rounded-full border border-[#FDE68A]/50 bg-black/75 px-3 py-1 text-[11px] font-semibold text-[#FDE68A] backdrop-blur-md sm:bottom-20">
                Suara lagi sibuk — tampil teks
              </div>
            ) : null}

            {/* Live Status Badges (Reconnect / Auto-turn / AI Interrupt) */}
            {isReconnectingDg ? (
              <div className="absolute top-14 left-4 z-30 inline-flex items-center gap-2 rounded-full border border-[#FDE68A]/40 bg-black/75 px-3 py-1 text-[11px] font-semibold text-[#FDE68A] backdrop-blur-md sm:top-4">
                <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />
                <span>Menyambung ulang mic...</span>
              </div>
            ) : interruptNotice ? (
              <div className="absolute top-14 left-4 z-30 inline-flex items-center gap-2 rounded-full border border-[#FF2A3D]/60 bg-[#7F1D1D]/90 px-3 py-1 text-[11px] font-bold text-[#FFE4E6] backdrop-blur-md sm:top-4">
                <span>{interruptNotice}</span>
              </div>
            ) : autoTurnCountdown !== null && callPhase === "recording" ? (
              <button
                type="button"
                onClick={cancelAutoTurn}
                className="absolute top-14 left-4 z-30 inline-flex items-center gap-1.5 rounded-full border border-[#4ADE80]/50 bg-black/80 px-3 py-1 text-[11px] font-bold text-[#4ADE80] backdrop-blur-md hover:bg-black sm:top-4"
              >
                <span>Kirim otomatis dalam {autoTurnCountdown}d · batal</span>
              </button>
            ) : null}

            {/* Live Subtitle / CC Overlay */}
            {showSubtitle && (callPhase === "recording" ? liveUserTranscript : subtitleText) ? (
              <div className="pointer-events-none absolute right-4 bottom-16 left-4 z-30 mx-auto max-w-2xl rounded-[14px] border border-white/10 bg-black/80 px-4 py-2.5 text-center text-sm leading-relaxed text-white shadow-lg backdrop-blur-md sm:bottom-14">
                {callPhase === "recording" ? (
                  <span>
                    <span className="mr-1.5 inline-flex items-center gap-1.5 text-xs font-bold text-[#FCA5A5]">
                      {userVadSpeaking ? (
                        <span className="h-2 w-2 animate-pulse rounded-full bg-[#4ADE80]" />
                      ) : null}
                      Kamu:
                    </span>
                    {liveUserTranscript}
                  </span>
                ) : (
                  subtitleText
                )}
              </div>
            ) : null}

            {/* User Self-View PiP */}
            <div className="absolute top-4 right-4 z-30 h-24 w-32 overflow-hidden rounded-[14px] border border-white/20 bg-[#18202A] shadow-xl sm:h-32 sm:w-48">
              {camEnabled ? (
                <video
                  ref={roomPipVideoRef}
                  autoPlay
                  muted
                  playsInline
                  className="h-full w-full -scale-x-100 object-cover"
                />
              ) : (
                <div className="flex h-full w-full flex-col items-center justify-center text-[11px] text-white/60">
                  <CameraOff className="mb-1 h-4 w-4" aria-hidden="true" />
                  Kamera mati
                </div>
              )}
              {camEnabled && camMetrics.liveStatus.lightingLabel !== "unknown" ? (
                <div className="absolute bottom-1.5 left-1.5 flex items-center gap-1 rounded-full bg-black/65 px-2 py-0.5 text-[10px] font-bold">
                  <span
                    className={cn(
                      "h-1.5 w-1.5 rounded-full",
                      camMetrics.liveStatus.lightingLabel === "optimal"
                        ? "bg-[#4ADE80]"
                        : "bg-[#FBBF24]",
                    )}
                  />
                  <span>
                    {camMetrics.liveStatus.lightingLabel === "optimal"
                      ? "Cahaya OK"
                      : camMetrics.liveStatus.lightingLabel === "too_dark"
                        ? "Agak gelap"
                        : "Terlalu terang"}
                  </span>
                </div>
              ) : null}
            </div>
          </div>
        </main>

        {/* Inline Error Toast */}
        {errorMsg ? (
          <div className="mx-auto mb-2 max-w-xl rounded-full bg-[#BE123C] px-4 py-1.5 text-center text-xs font-semibold text-white">
            {errorMsg}
          </div>
        ) : null}

        {/* Bottom Meeting Control Dock */}
        <footer className="shrink-0 border-t border-white/10 bg-black/50 px-3 py-3 backdrop-blur-md sm:px-4 sm:py-3.5">
          <div className="mx-auto flex max-w-2xl flex-nowrap items-center justify-center gap-2 sm:gap-3">
            {/* Primary Speak / Stop Button */}
            {shouldEndNext ? (
              <Button
                type="button"
                onClick={() => void handleFinishSession()}
                className="min-h-[44px] min-w-0 shrink rounded-full bg-[#C50000] px-4 text-xs font-extrabold text-white hover:bg-[#991B1B] sm:min-h-[48px] sm:px-6 sm:text-sm"
              >
                <Sparkles className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span className="truncate">Lihat Rapor</span>
              </Button>
            ) : callPhase === "recording" ? (
              <Button
                type="button"
                onClick={() => void stopRecordingAndSend()}
                className="min-h-[44px] min-w-0 shrink rounded-full bg-[#E11D48] px-4 text-xs font-extrabold text-white hover:bg-[#BE123C] sm:min-h-[48px] sm:px-6 sm:text-sm"
              >
                <MicOff className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span className="truncate">Selesai ({formatTimer(recordingMs / 1000)})</span>
              </Button>
            ) : (
              <Button
                type="button"
                disabled={callPhase !== "user_idle" || connectingMic}
                onClick={() => void startRecording()}
                className="min-h-[44px] min-w-0 shrink rounded-full bg-[#C50000] px-4 text-xs font-extrabold text-white hover:bg-[#991B1B] disabled:opacity-50 sm:min-h-[48px] sm:px-6 sm:text-sm"
              >
                {connectingMic ? (
                  <Loader2 className="h-4 w-4 shrink-0 animate-spin" aria-hidden="true" />
                ) : (
                  <Mic className="h-4 w-4 shrink-0" aria-hidden="true" />
                )}
                <span className="truncate">
                  {connectingMic
                    ? "Menghubungkan mic..."
                    : callPhase === "ai_speaking"
                      ? "Dengarkan..."
                      : callPhase === "thinking" || callPhase === "ending"
                        ? "Memproses..."
                        : "Mulai Bicara"}
                </span>
              </Button>
            )}

            <button
              type="button"
              onClick={() => setCamEnabled((p) => !p)}
              aria-label={camEnabled ? "Matikan Kamera" : "Nyalakan Kamera"}
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white/10 text-white hover:bg-white/20 sm:h-12 sm:w-12"
            >
              {camEnabled ? <Camera className="h-5 w-5" /> : <CameraOff className="h-5 w-5" />}
            </button>

            <button
              type="button"
              onClick={() => setShowSubtitle((p) => !p)}
              aria-label="Toggle Subtitle"
              className={cn(
                "flex h-11 w-11 shrink-0 items-center justify-center rounded-full transition-colors sm:h-12 sm:w-12",
                showSubtitle ? "bg-white/25 text-[#FCD5D5]" : "bg-white/10 text-white/70",
              )}
            >
              <Subtitles className="h-5 w-5" />
            </button>

            {deepgramEnabled ? (
              <button
                type="button"
                onClick={() => {
                  cancelAutoTurn();
                  setAutoTurnEnabled((p) => !p);
                }}
                aria-label="Toggle Auto Kirim Jawaban"
                className={cn(
                  "flex h-11 shrink-0 items-center justify-center rounded-full px-3 text-[11px] font-bold transition-colors sm:h-12",
                  autoTurnEnabled
                    ? "bg-[#15803D]/30 text-[#86EFAC] border border-[#4ADE80]/40"
                    : "bg-white/10 text-white/70 border border-transparent",
                )}
                title="Otomatis kirim jawaban setelah berhenti bicara ~2,5 detik"
              >
                {autoTurnEnabled ? "Auto: ON" : "Auto: OFF"}
              </button>
            ) : null}

            <button
              type="button"
              onClick={() => setConfirmEndOpen(true)}
              aria-label="Akhiri Panggilan"
              className="flex h-11 w-11 shrink-0 items-center justify-center gap-2 rounded-full bg-[#BE123C] text-xs font-extrabold text-white hover:bg-[#9F1239] sm:h-12 sm:w-auto sm:px-4"
            >
              <PhoneOff className="h-4 w-4" aria-hidden="true" />
              <span className="hidden sm:inline">Akhiri</span>
            </button>
          </div>
        </footer>

        {/* Confirm End Dialog */}
        {confirmEndOpen ? (
          <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
            <div className="w-full max-w-sm rounded-[20px] border border-white/15 bg-[#11161D] p-6 text-white shadow-2xl">
              <h2 className="text-lg font-extrabold">Akhiri panggilan & susun rapor?</h2>
              <p className="mt-2 text-xs leading-relaxed text-white/75">
                Rapor evaluasi 6 bagian akan dibuat dari jawaban yang sudah kamu berikan sampai
                sekarang.
              </p>
              <div className="mt-5 flex items-center justify-end gap-2.5">
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => setConfirmEndOpen(false)}
                  className="text-white hover:bg-white/10"
                >
                  Lanjut Ngobrol
                </Button>
                <Button
                  type="button"
                  onClick={() => void handleFinishSession()}
                  className="bg-[#BE123C] text-white hover:bg-[#9F1239]"
                >
                  Akhiri & Nilai
                </Button>
              </div>
            </div>
          </div>
        ) : null}
      </div>
    );
  }

  // Stage 1 uses Latih Karir brand surface cleanly with /interview canonical route
  const lobbyPersona = INTERVIEW_PERSONA_UI[personaKey];
  const needsBrutalConsent = lobbyPersona.requiresConsent && !brutalConsent;

  return (
    <div className="mx-auto w-full max-w-[1280px] space-y-8 px-4 pt-6 pb-24 sm:px-6 sm:py-10 lg:pb-10">
      {/* Hero Banner */}
      <section className="bg-crimson-hero shadow-crimson overflow-hidden rounded-[24px] p-6 text-white sm:p-8 lg:p-10">
        <div className="grid grid-cols-1 items-center gap-8 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-7">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-3 py-1 text-xs font-bold">
              <Video className="h-3.5 w-3.5 text-[#FCD5D5]" aria-hidden="true" />
              <span>Simulasi Online Meeting AI · {creditCost} Kredit / Sesi</span>
            </span>
            <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl lg:text-[42px] lg:leading-[1.1]">
              Latihan Wawancara Real Seperti Video Call Asli
            </h1>
            <p className="max-w-xl text-sm leading-relaxed text-white/85 sm:text-base">
              Dibuka dengan basa-basi santai, digali tajam langsung dari CV kamu dengan follow-up
              dinamis, ditutup rapor komprehensif 6 bagian — tanpa mode teks.
            </p>
            <div className="flex flex-wrap items-center gap-2.5 text-xs font-semibold text-white/90">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1">
                <Mic className="h-3.5 w-3.5 text-[#FCA5A5]" aria-hidden="true" />
                Deteksi &ldquo;hmm&rdquo; &amp; &ldquo;ehh&rdquo;
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1">
                <Eye className="h-3.5 w-3.5 text-[#FCA5A5]" aria-hidden="true" />
                Eye tracking &amp; framing
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1">
                <CheckCircle2 className="h-3.5 w-3.5 text-[#4ADE80]" aria-hidden="true" />
                Video tidak disimpan
              </span>
            </div>
          </div>

          {/* Local Camera Check Card */}
          <div className="lg:col-span-5">
            <div className="relative overflow-hidden rounded-[18px] border border-white/20 bg-black/50 shadow-2xl aspect-video">
              {camEnabled ? (
                <video
                  ref={lobbyVideoRef}
                  autoPlay
                  muted
                  playsInline
                  className="h-full w-full -scale-x-100 object-cover"
                />
              ) : (
                <div className="flex h-full w-full flex-col items-center justify-center p-4 text-center text-white/70">
                  <CameraOff className="mb-2 h-8 w-8" aria-hidden="true" />
                  <p className="text-xs font-semibold">Kamera nonaktif</p>
                  <p className="text-[11px] text-white/50">
                    Nyalakan kamera untuk evaluasi kontak mata & pencahayaan
                  </p>
                </div>
              )}
              <div className="absolute right-3 bottom-3 left-3 flex items-center justify-between gap-2">
                <span className="rounded-full bg-black/65 px-2.5 py-1 text-[11px] font-semibold backdrop-blur-sm">
                  Cek Kamera & Framing
                </span>
                <button
                  type="button"
                  onClick={() => setCamEnabled((p) => !p)}
                  className="rounded-full bg-white/20 px-3 py-1 text-[11px] font-bold backdrop-blur-sm hover:bg-white/30"
                >
                  {camEnabled ? "Matikan" : "Nyalakan"}
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {!isFeatureEnabled ? (
        <div className="rounded-[14px] border border-[#FDE68A] bg-[#FFFBEB] p-4 text-sm font-medium text-[#B45309]">
          {maintenanceMessage ??
            "Layanan Simulasi Wawancara AI sedang dalam pemeliharaan sementara."}
        </div>
      ) : null}

      {/* Setup Grid */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left: Persona Picker */}
        <section className="space-y-4 lg:col-span-7">
          <h2 className="text-lg font-extrabold text-[#111827]">1. Pilih Karakter Pewawancara</h2>
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            {INTERVIEW_PERSONA_UI_LIST.map((p) => {
              const active = personaKey === p.key;
              return (
                <button
                  key={p.key}
                  type="button"
                  onClick={() => {
                    setPersonaKey(p.key);
                    setErrorMsg(null);
                  }}
                  className={cn(
                    "flex flex-col overflow-hidden rounded-[16px] border text-left transition-all",
                    active
                      ? p.key === "raka"
                        ? "border-[#BE123C] bg-[#FFF1F2] ring-2 ring-[#BE123C]/20"
                        : "border-[#C50000] bg-[#FFF5F4] ring-2 ring-[#C50000]/20"
                      : "border-[#E5E7EB] bg-white hover:border-[#CBD5E1]",
                  )}
                >
                  <div className="relative aspect-video w-full overflow-hidden bg-[#09090B]">
                    <RobotVisorAvatar personaKey={p.key} mode="card" />
                    {p.requiresConsent ? (
                      <span
                        className="absolute top-2.5 right-2.5 z-20 rounded-full px-2.5 py-0.5 text-[10px] font-extrabold text-white shadow-sm"
                        style={{ backgroundColor: p.accentHex }}
                      >
                        18+
                      </span>
                    ) : null}
                  </div>
                  <div className="p-3.5">
                    <p className="text-sm font-extrabold text-[#111827]">{p.shortLabel}</p>
                    <p className="mt-1 text-xs leading-relaxed text-[#5B6779]">{p.description}</p>
                  </div>
                </button>
              );
            })}
          </div>

          {personaKey === "raka" ? (
            <label className="flex cursor-pointer items-start gap-3 rounded-[14px] border border-[#FECDD3] bg-[#FFF1F2] p-4 text-xs text-[#881337]">
              <input
                type="checkbox"
                checked={brutalConsent}
                onChange={(e) => setBrutalConsent(e.target.checked)}
                className="mt-0.5 h-4 w-4 accent-[#BE123C]"
              />
              <div>
                <p className="flex items-center gap-1.5 font-extrabold text-[#BE123C]">
                  <ShieldAlert className="h-4 w-4" aria-hidden="true" />
                  <span>Persetujuan Mode Brutal (Opt-In 18+)</span>
                </p>
                <p className="mt-1 leading-relaxed">
                  Saya sadar Raka akan memarahi jawaban dangkal dengan <strong>bahasa kasar</strong>{" "}
                  dan tekanan tinggi. Kritik hanya ditujukan pada performa jawaban, bebas SARA dan
                  ancaman fisik.
                </p>
              </div>
            </label>
          ) : null}
        </section>

        {/* Right: Context & Start CTA */}
        <section className="space-y-4 rounded-[18px] border border-[#E5E7EB] bg-white p-5 shadow-card lg:col-span-5 sm:p-6">
          <h2 className="text-lg font-extrabold text-[#111827]">2. Konfigurasi Sesi</h2>

          <div>
            <label htmlFor="targetRole" className="text-xs font-bold text-[#334155]">
              Posisi Target
            </label>
            <input
              id="targetRole"
              type="text"
              value={targetRole}
              onChange={(e) => setTargetRole(e.target.value)}
              placeholder="Mis. Backend Engineer (Node.js)"
              className="mt-1.5 w-full rounded-[10px] border border-[#CBD5E1] bg-[#F9FAFB] px-3 py-2.5 text-sm text-[#111827] focus:border-[#C50000] focus:outline-none"
            />
            <div className="mt-2 flex flex-wrap gap-1.5">
              {rolePresets.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setTargetRole(preset)}
                  className={cn(
                    "rounded-full border px-2.5 py-1 text-[11px] font-semibold transition-colors",
                    targetRole === preset
                      ? "border-[#C50000] bg-[#FFF5F4] text-[#C50000]"
                      : "border-[#E5E7EB] bg-white text-[#5B6779] hover:bg-[#F5F7FA]",
                  )}
                >
                  {preset}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label htmlFor="targetJd" className="text-xs font-bold text-[#334155]">
              Deskripsi Lowongan (Opsional)
            </label>
            <textarea
              id="targetJd"
              rows={3}
              value={targetJdText}
              onChange={(e) => setTargetJdText(e.target.value)}
              placeholder="Tempel ringkasan JD supaya pertanyaan makin spesifik..."
              className="mt-1.5 w-full rounded-[10px] border border-[#CBD5E1] bg-[#F9FAFB] px-3 py-2 text-xs text-[#111827] focus:border-[#C50000] focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <span className="text-xs font-bold text-[#334155]">Bahasa</span>
              <div className="mt-1.5 flex rounded-[10px] border border-[#E5E7EB] bg-[#F1F5F9] p-1 text-xs font-bold">
                {(
                  [
                    ["id", "ID"],
                    ["mix", "Mix"],
                    ["en", "EN"],
                  ] as const
                ).map(([k, label]) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => setLanguage(k)}
                    className={cn(
                      "flex-1 rounded-[7px] py-1.5 transition-colors",
                      language === k ? "bg-white text-[#C50000] shadow-xs" : "text-[#5B6779]",
                    )}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <span className="text-xs font-bold text-[#334155]">Durasi</span>
              <div className="mt-1.5 flex rounded-[10px] border border-[#E5E7EB] bg-[#F1F5F9] p-1 text-xs font-bold">
                <button
                  type="button"
                  onClick={() => setDurationPreset("quick")}
                  className={cn(
                    "flex-1 rounded-[7px] py-1.5",
                    durationPreset === "quick"
                      ? "bg-white text-[#C50000] shadow-xs"
                      : "text-[#5B6779]",
                  )}
                >
                  8 mnt
                </button>
                <button
                  type="button"
                  onClick={() => setDurationPreset("standard")}
                  className={cn(
                    "flex-1 rounded-[7px] py-1.5",
                    durationPreset === "standard"
                      ? "bg-white text-[#C50000] shadow-xs"
                      : "text-[#5B6779]",
                  )}
                >
                  12 mnt
                </button>
              </div>
            </div>
          </div>

          <div className="space-y-2.5 rounded-[12px] border border-[#E5E7EB] bg-[#F9FAFB] p-3 text-xs">
            <input
              ref={cvFileInputRef}
              type="file"
              accept="application/pdf,.pdf"
              className="hidden"
              onChange={(e) => void handleInlineCvUpload(e.target.files?.[0] ?? null)}
            />

            {customCv ? (
              <div className="flex items-center justify-between gap-2 rounded-[8px] border border-[#86EFAC] bg-[#DCFCE7] px-2.5 py-2 text-[#15803D]">
                <span className="flex min-w-0 items-center gap-2 font-bold">
                  <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span className="truncate">{customCv.fileName}</span>
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setCustomCv(null);
                    setCvUploadError(null);
                    if (activeCvTitle) setUseActiveCv(true);
                  }}
                  aria-label="Hapus CV sesi ini"
                  className="shrink-0 rounded-full p-0.5 hover:bg-[#BBF7D0]"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            ) : activeCvTitle ? (
              <label className="flex cursor-pointer items-center justify-between gap-2">
                <span className="flex min-w-0 items-center gap-2 font-bold text-[#111827]">
                  <FileText className="h-4 w-4 shrink-0 text-[#C50000]" aria-hidden="true" />
                  <span className="truncate">{`Gunakan CV Aktif (${activeCvTitle})`}</span>
                </span>
                <input
                  type="checkbox"
                  checked={useActiveCv}
                  onChange={(e) => setUseActiveCv(e.target.checked)}
                  className="h-4 w-4 shrink-0 accent-[#C50000]"
                />
              </label>
            ) : (
              <div className="flex items-center gap-2 font-bold text-[#111827]">
                <FileText className="h-4 w-4 shrink-0 text-[#C50000]" aria-hidden="true" />
                <span>Belum ada CV terpasang</span>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                disabled={busyCvUpload}
                onClick={() => cvFileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 rounded-[8px] border border-[#CBD5E1] bg-white px-2.5 py-1.5 font-bold text-[#111827] hover:border-[#C50000] hover:text-[#C50000] disabled:opacity-60"
              >
                {busyCvUpload ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                ) : (
                  <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                <span>
                  {busyCvUpload
                    ? "Membaca PDF..."
                    : customCv
                      ? "Ganti PDF"
                      : "Upload PDF (tanpa Review CV)"}
                </span>
              </button>
              <Link
                href="/cv"
                className="text-[11px] font-semibold text-[#5B6779] hover:text-[#C50000] hover:underline"
              >
                Review CV dulu →
              </Link>
            </div>

            {cvUploadError ? (
              <p className="text-[11px] font-semibold text-[#BE123C]">{cvUploadError}</p>
            ) : customCv ? (
              <p className="text-[11px] text-[#15803D]">
                Hanya dipakai untuk sesi ini · tidak menimpa CV aktifmu.
              </p>
            ) : (
              <p className="text-[11px] text-[#64748B]">
                PDF berbasis teks (maks 3 MB), langsung dipakai tanpa kredit Review CV.
              </p>
            )}
          </div>

          <div className="space-y-2 rounded-[12px] border border-[#E5E7EB] bg-[#F9FAFB] p-3 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex min-w-0 items-center gap-2">
                {micStatus === "granted" ? (
                  <Mic className="h-4 w-4 shrink-0 text-[#15803D]" aria-hidden="true" />
                ) : micStatus === "denied" ? (
                  <MicOff className="h-4 w-4 shrink-0 text-[#BE123C]" aria-hidden="true" />
                ) : (
                  <Mic className="h-4 w-4 shrink-0 text-[#5B6779]" aria-hidden="true" />
                )}
                <span className="font-bold text-[#111827]">
                  {micStatus === "granted"
                    ? "Mikrofon siap"
                    : micStatus === "denied"
                      ? "Izin mikrofon ditolak"
                      : "Cek izin mikrofon"}
                </span>
              </div>
              <button
                type="button"
                onClick={() => void toggleMicTest()}
                className={cn(
                  "rounded-[8px] border px-2.5 py-1.5 text-[11px] font-bold transition-colors",
                  micTesting
                    ? "border-[#15803D] bg-[#DCFCE7] text-[#15803D]"
                    : "border-[#CBD5E1] bg-white text-[#111827] hover:border-[#C50000] hover:text-[#C50000]",
                )}
              >
                {micTesting
                  ? "Selesai tes"
                  : micStatus === "granted"
                    ? "Tes suara"
                    : "Izinkan & tes mic"}
              </button>
            </div>
            {micTesting ? (
              <div className="space-y-1">
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#E2E8F0]">
                  <div
                    className="h-full rounded-full bg-[#16A34A] transition-all duration-75"
                    style={{ width: `${Math.max(4, micTestLevel)}%` }}
                  />
                </div>
                <p className="text-[11px] text-[#15803D]">
                  Coba ngomong — pastikan bar hijau bergerak sebelum masuk meeting.
                </p>
              </div>
            ) : micStatus === "denied" ? (
              <p className="text-[11px] text-[#BE123C]">
                Klik ikon gembok di address bar browser → izinkan Mikrofon, lalu coba lagi.
              </p>
            ) : (
              <p className="text-[11px] text-[#64748B]">
                Izin diminta sebelum masuk meeting supaya kredit nggak kepotong percuma.
              </p>
            )}
            <p className="border-t border-[#E5E7EB] pt-2 text-[11px] text-[#475569]">
              {deepgramEnabled ? (
                <>
                  Mendukung semua browser modern (Chrome, Brave, Edge, Firefox, dan Safari) dengan
                  transkrip real-time.
                </>
              ) : (
                <>
                  Untuk hasil &amp; kecepatan suara terbaik, gunakan{" "}
                  <strong className="font-bold text-[#111827]">Google Chrome</strong> (atau
                  Microsoft Edge).
                </>
              )}
            </p>
          </div>

          {supportsWebSpeech === false ? (
            <p
              role="alert"
              className="flex items-start gap-2 rounded-[10px] border border-[#FECDD3] bg-[#FFF1F2] p-3 text-xs font-semibold text-[#BE123C]"
            >
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>
                {browserBlockReason ?? (
                  <>
                    Browser ini tidak didukung. Buka halaman ini di <strong>Google Chrome</strong>{" "}
                    atau <strong>Microsoft Edge</strong> untuk menjalankan simulasi wawancara.
                  </>
                )}
              </span>
            </p>
          ) : null}

          {errorMsg ? (
            <p
              role="alert"
              className="flex items-start gap-2 rounded-[10px] border border-[#FECDD3] bg-[#FFF1F2] p-3 text-xs font-semibold text-[#BE123C]"
            >
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{errorMsg}</span>
            </p>
          ) : null}

          {isAuthenticated && isVerified ? (
            <Button
              type="button"
              disabled={
                busyStart || !isFeatureEnabled || needsBrutalConsent || supportsWebSpeech !== true
              }
              onClick={() => void handleStartSession()}
              className={cn(
                "min-h-[48px] w-full text-sm font-extrabold",
                personaKey === "raka" ? "bg-[#BE123C] hover:bg-[#9F1239]" : "",
              )}
            >
              {busyStart ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  <span>Menghubungkan ke ruang rapat...</span>
                </>
              ) : (
                <>
                  <Play className="h-4 w-4" aria-hidden="true" />
                  <span>Masuk Meeting ({creditCost} Kredit)</span>
                </>
              )}
            </Button>
          ) : (
            <Link
              href="/login?next=/interview"
              className={buttonVariants({ size: "lg", className: "min-h-[48px] w-full" })}
            >
              <span>Masuk untuk Mulai Simulasi</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          )}
          <p className="text-center text-[11px] text-[#5B6779]">
            Jika gagal terhubung di awal, {creditCost} Kredit otomatis dikembalikan 100%.
          </p>
        </section>
      </div>

      {/* History Section */}
      {history.length > 0 ? (
        <section className="rounded-[18px] border border-[#E5E7EB] bg-white p-5 shadow-card sm:p-6">
          <h2 className="flex items-center gap-2 text-lg font-extrabold text-[#111827]">
            <History className="h-5 w-5 text-[#C50000]" aria-hidden="true" />
            <span>Riwayat Sesi & Rapor</span>
          </h2>
          <div className="mt-4 divide-y divide-[#E5E7EB]">
            {history.map((item) => {
              const p = INTERVIEW_PERSONA_UI[item.personaKey];
              return (
                <div
                  key={item.id}
                  className="flex flex-wrap items-center justify-between gap-3 py-3"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-bold text-[#111827]">
                      {item.targetRole} · {p.shortLabel}
                    </p>
                    <p className="text-xs text-[#5B6779]">
                      {item.status === "completed"
                        ? `Selesai · Skor ${item.overallScore ?? "-"}/100`
                        : item.status === "active"
                          ? "Aktif (bisa dilanjut)"
                          : item.status}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    {item.status === "completed" || item.status === "active" ? (
                      <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        disabled={loadingHistoryId === item.id}
                        onClick={() => void handleOpenHistorySession(item.id)}
                      >
                        {loadingHistoryId === item.id
                          ? "Memuat..."
                          : item.status === "active"
                            ? "Lanjutkan"
                            : "Lihat Rapor"}
                      </Button>
                    ) : null}
                    <button
                      type="button"
                      onClick={() => void handleDeleteHistory(item.id)}
                      aria-label="Hapus riwayat sesi"
                      className="rounded-lg p-2 text-[#5B6779] hover:bg-[#FFF1F2] hover:text-[#BE123C]"
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      ) : null}
    </div>
  );
}

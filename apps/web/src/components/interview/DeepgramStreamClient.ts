const TARGET_SAMPLE_RATE = 16_000;
const MAX_PENDING_CHUNKS = 32;
const MAX_RECONNECT_ATTEMPTS = 2;
const PAUSE_THRESHOLD_SEC = 1.5;

export interface DeepgramWordTiming {
  start: number;
  end: number;
  confidence: number;
}

export interface DeepgramDeliverySnapshot {
  pauseCount: number;
  longestPauseMs: number;
  clarityScore: number | null;
  lowConfidenceWords: number;
  responseLatencyMs: number | null;
  pureWpm: number;
}

export interface DeepgramStreamCallbacks {
  onTranscript: (preview: string, wordCount: number) => void;
  onSpeechActivity?: (speaking: boolean) => void;
  onUtteranceEnd?: (transcript: string, wordCount: number) => void;
  onReconnecting?: (reconnecting: boolean) => void;
  onError?: (message: string) => void;
}

export interface DeepgramStopResult {
  transcript: string;
  error: string | null;
  deliveryMeta: DeepgramDeliverySnapshot;
}

/**
 * Downsamples Float32 PCM from the browser AudioContext rate (often 48kHz on Safari/macOS)
 * to 16kHz signed 16-bit little-endian PCM expected by Deepgram streaming.
 */
function floatTo16BitPcm(input: Float32Array, inputSampleRate: number): ArrayBuffer {
  if (inputSampleRate === TARGET_SAMPLE_RATE) {
    const buffer = new ArrayBuffer(input.length * 2);
    const view = new DataView(buffer);
    for (let i = 0; i < input.length; i += 1) {
      const sample = Math.max(-1, Math.min(1, input[i] ?? 0));
      view.setInt16(i * 2, sample < 0 ? sample * 0x8000 : sample * 0x7fff, true);
    }
    return buffer;
  }

  const ratio = inputSampleRate / TARGET_SAMPLE_RATE;
  const outputLength = Math.max(1, Math.round(input.length / ratio));
  const buffer = new ArrayBuffer(outputLength * 2);
  const view = new DataView(buffer);
  for (let i = 0; i < outputLength; i += 1) {
    const start = Math.floor(i * ratio);
    const end = Math.min(input.length, Math.floor((i + 1) * ratio));
    let sum = 0;
    let count = 0;
    for (let j = start; j < end; j += 1) {
      sum += input[j] ?? 0;
      count += 1;
    }
    const sample = Math.max(-1, Math.min(1, count > 0 ? sum / count : (input[start] ?? 0)));
    view.setInt16(i * 2, sample < 0 ? sample * 0x8000 : sample * 0x7fff, true);
  }
  return buffer;
}

function countWords(text: string): number {
  return text.trim().split(/\s+/).filter(Boolean).length;
}

function setIosAudioSessionMode(mode: "play-and-record" | "playback"): void {
  if (typeof navigator === "undefined") return;
  const nav = navigator as Navigator & { audioSession?: { type: string } };
  try {
    if (nav.audioSession && nav.audioSession.type !== mode) {
      nav.audioSession.type = mode;
    }
  } catch {
    // Ignore unsupported audioSession APIs.
  }
}

export class DeepgramStreamClient {
  private sessionId = "";
  private callbacks: DeepgramStreamCallbacks | null = null;
  private ws: WebSocket | null = null;
  private stream: MediaStream | null = null;
  private audioCtx: AudioContext | null = null;
  private sourceNode: MediaStreamAudioSourceNode | null = null;
  private processorNode: ScriptProcessorNode | null = null;
  private silentGainNode: GainNode | null = null;
  private pendingChunks: ArrayBuffer[] = [];
  private finalSegments: string[] = [];
  private wordTimings: DeepgramWordTiming[] = [];
  private streamTimeOffsetSec = 0;
  private lastWordEndSec = 0;
  private interimText = "";
  private lastError: string | null = null;
  private stopped = false;
  private reconnecting = false;
  private reconnectAttempts = 0;
  private closeResolver: (() => void) | null = null;
  private aiEndedAtMs: number | null = null;
  private firstSpeechStartedAtMs: number | null = null;

  public async start(
    sessionId: string,
    callbacks: DeepgramStreamCallbacks,
    options: { aiEndedAtMs?: number | null } = {},
  ): Promise<void> {
    this.sessionId = sessionId;
    this.callbacks = callbacks;
    this.stopped = false;
    this.reconnecting = false;
    this.reconnectAttempts = 0;
    this.finalSegments = [];
    this.wordTimings = [];
    this.streamTimeOffsetSec = 0;
    this.lastWordEndSec = 0;
    this.interimText = "";
    this.lastError = null;
    this.pendingChunks = [];
    this.aiEndedAtMs = options.aiEndedAtMs ?? null;
    this.firstSpeechStartedAtMs = null;

    // Switch iOS 17+ audio session to play-and-record BEFORE getUserMedia so mic capture works,
    // and create/resume AudioContext synchronously inside the tap gesture before any await.
    setIosAudioSessionMode("play-and-record");
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const audioCtx = new AudioCtx();
    this.audioCtx = audioCtx;
    if (audioCtx.state === "suspended") {
      void audioCtx.resume().catch(() => undefined);
    }

    // Fetch short-lived JWT and acquire mic in parallel to cut startup latency.
    const [{ token, wsUrl }, stream] = await Promise.all([
      this.fetchTempToken(sessionId),
      navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      }),
    ]);

    if (this.stopped) {
      for (const track of stream.getTracks()) track.stop();
      return;
    }

    this.stream = stream;
    if (audioCtx.state !== "running") {
      await audioCtx.resume().catch(() => undefined);
    }

    const source = audioCtx.createMediaStreamSource(stream);
    const processor = audioCtx.createScriptProcessor(2048, 1, 1);
    const silentGain = audioCtx.createGain();
    silentGain.gain.value = 0;
    this.sourceNode = source;
    this.processorNode = processor;
    this.silentGainNode = silentGain;

    processor.onaudioprocess = (ev) => {
      if (this.stopped) return;
      const pcm = floatTo16BitPcm(ev.inputBuffer.getChannelData(0), audioCtx.sampleRate);
      const activeWs = this.ws;
      if (activeWs && activeWs.readyState === WebSocket.OPEN) {
        activeWs.send(pcm);
      } else {
        if (this.pendingChunks.length >= MAX_PENDING_CHUNKS) {
          this.pendingChunks.shift();
        }
        this.pendingChunks.push(pcm);
      }
    };

    source.connect(processor);
    processor.connect(silentGain);
    silentGain.connect(audioCtx.destination);

    try {
      await this.openSocket(wsUrl, token);
    } catch {
      if (this.stopped) return;
      this.ws = null;
      // One automatic retry with a fresh token handles cold TLS/edge handshake blips cleanly.
      this.callbacks?.onReconnecting?.(true);
      try {
        const refreshed = await this.fetchTempToken(sessionId);
        if (this.stopped) return;
        await this.openSocket(refreshed.wsUrl, refreshed.token);
      } catch (retryErr) {
        this.abort();
        throw retryErr;
      } finally {
        this.callbacks?.onReconnecting?.(false);
      }
    }
  }

  private async fetchTempToken(sessionId: string): Promise<{ token: string; wsUrl: string }> {
    const tokenRes = await fetch(`/api/interview/sessions/${sessionId}/stt-token`, {
      method: "POST",
      cache: "no-store",
    });
    const tokenJson = (await tokenRes.json().catch(() => null)) as {
      data?: { token?: string; wsUrl?: string };
      error?: { message?: string };
    } | null;

    if (!tokenRes.ok || !tokenJson?.data?.token || !tokenJson.data.wsUrl) {
      throw new Error(
        tokenJson?.error?.message ?? "Gagal menyiapkan koneksi suara real-time. Coba lagi.",
      );
    }
    return { token: tokenJson.data.token, wsUrl: tokenJson.data.wsUrl };
  }

  private async openSocket(wsUrl: string, token: string): Promise<void> {
    // Live-verified: Deepgram JWT temporary tokens require the ["bearer", jwt] subprotocol.
    const ws = new WebSocket(wsUrl, ["bearer", token]);
    this.ws = ws;

    ws.onmessage = (ev) => {
      if (typeof ev.data !== "string") return;
      let msg: {
        type?: string;
        is_final?: boolean;
        speech_final?: boolean;
        channel?: {
          alternatives?: Array<{
            transcript?: string;
            words?: Array<{ start?: number; end?: number; confidence?: number }>;
          }>;
        };
      };
      try {
        msg = JSON.parse(ev.data);
      } catch {
        return;
      }

      if (msg.type === "SpeechStarted") {
        if (this.firstSpeechStartedAtMs === null) {
          this.firstSpeechStartedAtMs = Date.now();
        }
        this.callbacks?.onSpeechActivity?.(true);
        return;
      }

      if (msg.type === "UtteranceEnd") {
        this.callbacks?.onSpeechActivity?.(false);
        const preview = this.buildTranscript();
        this.callbacks?.onUtteranceEnd?.(preview, countWords(preview));
        return;
      }

      if (msg.type === "Results") {
        const alt = msg.channel?.alternatives?.[0];
        const text = alt?.transcript?.trim() ?? "";
        if (msg.is_final) {
          if (text) {
            this.finalSegments.push(text);
          }
          if (Array.isArray(alt?.words) && alt.words.length > 0) {
            for (const w of alt.words) {
              if (
                typeof w.start === "number" &&
                typeof w.end === "number" &&
                typeof w.confidence === "number"
              ) {
                const start = this.streamTimeOffsetSec + w.start;
                const end = this.streamTimeOffsetSec + w.end;
                this.wordTimings.push({ start, end, confidence: w.confidence });
                if (end > this.lastWordEndSec) {
                  this.lastWordEndSec = end;
                }
              }
            }
          }
          this.interimText = "";
        } else {
          this.interimText = text;
        }
        const preview = this.buildTranscript();
        const wordsCount = countWords(preview);
        this.callbacks?.onTranscript(preview, wordsCount);

        if (msg.speech_final && text) {
          this.callbacks?.onUtteranceEnd?.(preview, wordsCount);
        }
      }
    };

    ws.onerror = () => {
      if (this.stopped || this.reconnectAttempts < MAX_RECONNECT_ATTEMPTS) {
        return;
      }
      this.lastError = "network";
      this.callbacks?.onError?.("Koneksi suara real-time terputus. Coba ulangi.");
    };

    ws.onclose = (ev) => {
      this.callbacks?.onSpeechActivity?.(false);
      if (this.closeResolver) {
        const resolve = this.closeResolver;
        this.closeResolver = null;
        resolve();
        return;
      }

      // Unexpected close while still recording -> preserve segments & auto-reconnect.
      if (
        !this.stopped &&
        this.ws === ws &&
        ev.code !== 1000 &&
        this.reconnectAttempts < MAX_RECONNECT_ATTEMPTS &&
        !this.reconnecting
      ) {
        void this.attemptReconnect();
      } else if (!this.stopped && this.ws === ws && ev.code !== 1000) {
        this.lastError = "network";
        this.callbacks?.onError?.("Koneksi suara real-time terputus.");
      }
    };

    await new Promise<void>((resolve, reject) => {
      let settled = false;
      const done = (fn: () => void) => {
        if (settled) return;
        settled = true;
        window.clearTimeout(timer);
        fn();
      };
      const timer = window.setTimeout(() => {
        done(() => {
          try {
            ws.close();
          } catch {
            // Ignore close error.
          }
          reject(new Error("Koneksi layanan suara terlalu lama. Periksa internet lalu coba lagi."));
        });
      }, 12_000);

      ws.addEventListener(
        "open",
        () => {
          this.reconnectAttempts = 0;
          for (const chunk of this.pendingChunks) {
            if (ws.readyState === WebSocket.OPEN) {
              ws.send(chunk);
            }
          }
          this.pendingChunks = [];
          done(resolve);
        },
        { once: true },
      );

      ws.addEventListener(
        "error",
        () => {
          done(() => {
            try {
              ws.close();
            } catch {
              // Ignore close error.
            }
            reject(new Error("Gagal membuka koneksi layanan suara real-time. Coba lagi."));
          });
        },
        { once: true },
      );

      ws.addEventListener(
        "close",
        () => {
          done(() => {
            reject(new Error("Koneksi layanan suara tertutup sebelum aktif. Coba lagi."));
          });
        },
        { once: true },
      );
    });
  }

  private async attemptReconnect(): Promise<void> {
    this.reconnecting = true;
    this.reconnectAttempts += 1;
    this.streamTimeOffsetSec = this.lastWordEndSec + 0.35;
    this.callbacks?.onReconnecting?.(true);
    try {
      await new Promise((r) => window.setTimeout(r, 450 * this.reconnectAttempts));
      if (this.stopped) return;
      const { token, wsUrl } = await this.fetchTempToken(this.sessionId);
      if (this.stopped) return;
      await this.openSocket(wsUrl, token);
      this.lastError = null;
    } catch {
      if (!this.stopped && this.reconnectAttempts >= MAX_RECONNECT_ATTEMPTS) {
        this.lastError = "network";
        this.callbacks?.onError?.("Koneksi suara real-time terputus. Coba ulangi.");
      }
    } finally {
      this.reconnecting = false;
      this.callbacks?.onReconnecting?.(false);
    }
  }

  public async stop(): Promise<DeepgramStopResult> {
    this.stopped = true;
    this.teardownAudio();

    const ws = this.ws;
    this.ws = null;
    if (ws && ws.readyState === WebSocket.OPEN) {
      await new Promise<void>((resolve) => {
        let done = false;
        const finish = () => {
          if (done) return;
          done = true;
          this.closeResolver = null;
          window.clearTimeout(timer);
          resolve();
        };
        const timer = window.setTimeout(() => {
          try {
            ws.close();
          } catch {
            // Ignore already closed socket.
          }
          finish();
        }, 1200);
        this.closeResolver = finish;
        try {
          ws.send(JSON.stringify({ type: "CloseStream" }));
        } catch {
          finish();
        }
      });
    } else if (ws && ws.readyState === WebSocket.CONNECTING) {
      try {
        ws.close();
      } catch {
        // Ignore close error.
      }
    }

    return {
      transcript: this.buildTranscript().slice(0, 4000),
      error: this.lastError,
      deliveryMeta: this.computeDeliverySnapshot(),
    };
  }

  public abort(): void {
    this.stopped = true;
    this.closeResolver = null;
    this.teardownAudio();
    if (this.ws) {
      try {
        this.ws.close();
      } catch {
        // Ignore close error.
      }
      this.ws = null;
    }
    this.pendingChunks = [];
  }

  private computeDeliverySnapshot(): DeepgramDeliverySnapshot {
    const words = this.wordTimings;
    let pauseCount = 0;
    let longestPauseMs = 0;
    let confSum = 0;
    let lowConfidenceWords = 0;

    for (let i = 0; i < words.length; i += 1) {
      const w = words[i];
      if (!w) continue;
      confSum += w.confidence;
      if (w.confidence < 0.65) {
        lowConfidenceWords += 1;
      }
      if (i > 0) {
        const prev = words[i - 1];
        if (prev) {
          const gapSec = w.start - prev.end;
          if (gapSec >= PAUSE_THRESHOLD_SEC) {
            pauseCount += 1;
          }
          const gapMs = Math.max(0, Math.round(gapSec * 1000));
          if (gapMs > longestPauseMs) {
            longestPauseMs = gapMs;
          }
        }
      }
    }

    const clarityScore = words.length > 0 ? Math.round((confSum / words.length) * 100) : null;
    let pureWpm = 0;
    if (words.length >= 4) {
      const firstStart = words[0]?.start ?? 0;
      const lastEnd = words[words.length - 1]?.end ?? 0;
      const spanMin = (lastEnd - firstStart) / 60;
      if (spanMin >= 2 / 60) {
        pureWpm = Math.max(0, Math.min(320, Math.round(words.length / spanMin)));
      }
    }

    const responseLatencyMs =
      this.aiEndedAtMs !== null &&
      this.firstSpeechStartedAtMs !== null &&
      this.firstSpeechStartedAtMs >= this.aiEndedAtMs
        ? Math.min(60_000, this.firstSpeechStartedAtMs - this.aiEndedAtMs)
        : null;

    return {
      pauseCount,
      longestPauseMs,
      clarityScore,
      lowConfidenceWords,
      responseLatencyMs,
      pureWpm,
    };
  }

  private buildTranscript(): string {
    return [...this.finalSegments, this.interimText].join(" ").replace(/\s+/g, " ").trim();
  }

  private teardownAudio(): void {
    if (this.processorNode) {
      this.processorNode.onaudioprocess = null;
      try {
        this.processorNode.disconnect();
      } catch {
        // Ignore disconnect error.
      }
      this.processorNode = null;
    }
    if (this.sourceNode) {
      try {
        this.sourceNode.disconnect();
      } catch {
        // Ignore disconnect error.
      }
      this.sourceNode = null;
    }
    if (this.silentGainNode) {
      try {
        this.silentGainNode.disconnect();
      } catch {
        // Ignore disconnect error.
      }
      this.silentGainNode = null;
    }
    if (this.audioCtx) {
      void this.audioCtx.close().catch(() => undefined);
      this.audioCtx = null;
    }
    if (this.stream) {
      for (const track of this.stream.getTracks()) {
        track.stop();
      }
      this.stream = null;
    }
    // Restore loudspeaker playback routing on iOS 17+ after releasing the mic.
    setIosAudioSessionMode("playback");
  }
}

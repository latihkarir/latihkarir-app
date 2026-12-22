"use client";

export interface AudioChunkPayload {
  index: number;
  text: string;
  audioBase64: string;
  mimeType: string;
  durationMs: number;
}

/**
 * Lightweight client audio manager:
 * - Plays base64 TTS chunks sequentially via Web Audio AnalyserNode for speaking ring amplitude.
 * - Synthesizes subtle typing SFX during thinking_notes latency hiding (zero extra files).
 */
export class InterviewAudioEngine {
  private ctx: AudioContext | null = null;
  private analyser: AnalyserNode | null = null;
  private currentSource: AudioBufferSourceNode | null = null;
  private typingTimer: number | null = null;
  private backchannelTimer: number | null = null;
  private rafId: number | null = null;
  private stopped = false;
  private streamQueue: AudioChunkPayload[] = [];
  private streamEnded = false;
  private streamPlaying = false;
  private streamCallbacks: {
    onLevel?: (level: number) => void;
    onChunkStart?: (chunk: AudioChunkPayload) => void;
    onEnd?: () => void;
  } | null = null;
  private streamWaiter: (() => void) | null = null;
  private backchannelCache = new Map<string, AudioBuffer[]>();
  private backchannelCursor = new Map<string, number>();
  private unheardCache = new Map<string, AudioBuffer[]>();
  private unheardCursor = new Map<string, number>();

  private ensureContext(): AudioContext | null {
    if (typeof window === "undefined") {
      return null;
    }
    if (!this.ctx) {
      const Ctor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) {
        return null;
      }
      this.ctx = new Ctor();
      this.analyser = this.ctx.createAnalyser();
      this.analyser.fftSize = 256;
      this.analyser.connect(this.ctx.destination);
    }
    if (this.ctx.state === "suspended") {
      void this.ctx.resume().catch(() => undefined);
    }
    return this.ctx;
  }

  public unlock(): void {
    this.ensureContext();
  }

  /** Preload tiny static backchannel clips (~7 KB each) so replies acknowledge in <100ms. */
  public async preloadBackchannels(personaKey: string, language = "id"): Promise<void> {
    const cacheKey = `${personaKey}:${language === "en" ? "en" : "id"}`;
    if (this.backchannelCache.has(cacheKey)) {
      return;
    }
    const ctx = this.ensureContext();
    if (!ctx) {
      return;
    }
    const prefix = language === "en" ? `${personaKey}-en` : personaKey;
    const loaded: AudioBuffer[] = [];
    for (const idx of [1, 2, 3]) {
      try {
        const res = await fetch(`/interview-audio/backchannel/${prefix}-${idx}.mp3`, {
          cache: "force-cache",
        });
        if (!res.ok) continue;
        const arr = await res.arrayBuffer();
        const decoded = await ctx.decodeAudioData(arr);
        loaded.push(decoded);
      } catch {
        // Non-fatal: backchannel is optional latency hiding.
      }
    }
    if (loaded.length > 0) {
      this.backchannelCache.set(cacheKey, loaded);
    }
    if (!this.unheardCache.has(cacheKey)) {
      const unheardLoaded: AudioBuffer[] = [];
      for (const idx of [1, 2]) {
        try {
          const res = await fetch(`/interview-audio/unheard/${prefix}-${idx}.mp3`, {
            cache: "force-cache",
          });
          if (!res.ok) continue;
          const arr = await res.arrayBuffer();
          const decoded = await ctx.decodeAudioData(arr);
          unheardLoaded.push(decoded);
        } catch {
          // Non-fatal.
        }
      }
      if (unheardLoaded.length > 0) {
        this.unheardCache.set(cacheKey, unheardLoaded);
      }
    }
  }

  /** Play an instant in-character "didn't hear you" prompt and return which index (0 or 1) played. */
  public async playUnheard(
    personaKey: string,
    language = "id",
    options: {
      onStart?: (idx: number) => void;
      onLevel?: (level: number) => void;
      onEnd?: () => void;
    } = {},
  ): Promise<number> {
    this.stopSpeech();
    this.stopped = false;
    const cacheKey = `${personaKey}:${language === "en" ? "en" : "id"}`;
    const cursor = this.unheardCursor.get(cacheKey) ?? 0;
    const buffers = this.unheardCache.get(cacheKey);
    const chosenIdx = cursor % 2;
    this.unheardCursor.set(cacheKey, cursor + 1);
    const buffer = buffers?.[chosenIdx] ?? buffers?.[0];
    options.onStart?.(chosenIdx);
    const ctx = this.ensureContext();
    if (!buffer || ctx?.state !== "running" || !this.analyser) {
      options.onLevel?.(0);
      options.onEnd?.();
      return chosenIdx;
    }

    await new Promise<void>((resolve) => {
      if (this.stopped || !this.analyser) {
        resolve();
        return;
      }
      const source = ctx.createBufferSource();
      source.buffer = buffer;
      source.connect(this.analyser);
      this.currentSource = source;
      const bins = new Uint8Array(this.analyser.frequencyBinCount);
      const tick = () => {
        if (this.stopped || !this.analyser || this.currentSource !== source) {
          options.onLevel?.(0);
          return;
        }
        this.analyser.getByteFrequencyData(bins);
        let sum = 0;
        for (let i = 0; i < bins.length; i += 1) {
          sum += bins[i] ?? 0;
        }
        const avg = sum / Math.max(1, bins.length);
        options.onLevel?.(Math.min(1, avg / 110));
        this.rafId = window.requestAnimationFrame(tick);
      };
      this.rafId = window.requestAnimationFrame(tick);
      source.onended = () => {
        if (this.rafId !== null) {
          window.cancelAnimationFrame(this.rafId);
          this.rafId = null;
        }
        if (this.currentSource === source) {
          this.currentSource = null;
        }
        options.onLevel?.(0);
        resolve();
      };
      source.start();
    });

    options.onEnd?.();
    return chosenIdx;
  }

  /** Cancel any pending delayed backchannel timer. */
  public cancelBackchannel(): void {
    if (this.backchannelTimer !== null) {
      window.clearTimeout(this.backchannelTimer);
      this.backchannelTimer = null;
    }
  }

  /** Play a cached neutral thinking cue after a natural pause (auto-cancelled if reply arrives first). */
  public playBackchannel(personaKey: string, language = "id", delayMs = 1200): void {
    this.cancelBackchannel();
    const run = () => {
      this.backchannelTimer = null;
      const cacheKey = `${personaKey}:${language === "en" ? "en" : "id"}`;
      const buffers = this.backchannelCache.get(cacheKey);
      if (!buffers || buffers.length === 0) {
        return;
      }
      const ctx = this.ensureContext();
      if (ctx?.state !== "running" || !this.analyser) {
        return;
      }
      if (this.currentSource) {
        try {
          this.currentSource.stop();
        } catch {
          // Ignore already-stopped source.
        }
        this.currentSource = null;
      }
      const cursor = this.backchannelCursor.get(cacheKey) ?? 0;
      const buffer = buffers[cursor % buffers.length];
      this.backchannelCursor.set(cacheKey, cursor + 1);
      if (!buffer) return;
      const source = ctx.createBufferSource();
      source.buffer = buffer;
      source.connect(this.analyser);
      this.currentSource = source;
      source.onended = () => {
        if (this.currentSource === source) {
          this.currentSource = null;
        }
      };
      source.start();
    };
    if (delayMs > 0 && typeof window !== "undefined") {
      this.backchannelTimer = window.setTimeout(run, delayMs);
    } else {
      run();
    }
  }

  /** Subtle synthesized cue for emotion spikes (zero external audio files). */
  public playEmotionSfx(kind: "angry" | "annoyed" | "impressed"): void {
    const ctx = this.ensureContext();
    if (ctx?.state !== "running") {
      return;
    }
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    if (kind === "angry") {
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(118, now);
      osc.frequency.exponentialRampToValueAtTime(64, now + 0.19);
      gain.gain.setValueAtTime(0.045, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.21);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.22);
    } else if (kind === "annoyed") {
      osc.type = "triangle";
      osc.frequency.setValueAtTime(220, now);
      osc.frequency.exponentialRampToValueAtTime(150, now + 0.12);
      gain.gain.setValueAtTime(0.028, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.14);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.15);
    } else {
      osc.type = "sine";
      osc.frequency.setValueAtTime(520, now);
      osc.frequency.exponentialRampToValueAtTime(760, now + 0.13);
      gain.gain.setValueAtTime(0.022, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.17);
    }
  }

  public startTypingSfx(): void {
    this.stopTypingSfx();
    const ctx = this.ensureContext();
    if (!ctx) {
      return;
    }
    const tick = () => {
      if (this.ctx?.state !== "running") {
        return;
      }
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(140 + Math.random() * 90, now);
      gain.gain.setValueAtTime(0.012, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.032);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.035);
    };

    const loop = () => {
      tick();
      this.typingTimer = window.setTimeout(loop, 110 + Math.random() * 140);
    };
    loop();
  }

  public stopTypingSfx(): void {
    this.cancelBackchannel();
    if (this.typingTimer !== null) {
      window.clearTimeout(this.typingTimer);
      this.typingTimer = null;
    }
  }

  public stopSpeech(): void {
    this.stopped = true;
    this.streamEnded = true;
    this.streamQueue = [];
    this.streamCallbacks = null;
    if (this.streamWaiter) {
      const wake = this.streamWaiter;
      this.streamWaiter = null;
      wake();
    }
    this.cancelBackchannel();
    this.stopTypingSfx();
    if (this.rafId !== null) {
      window.cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    if (this.currentSource) {
      try {
        this.currentSource.stop();
      } catch {
        // Ignore already-stopped source.
      }
      this.currentSource = null;
    }
  }

  public async playChunks(
    chunks: readonly AudioChunkPayload[],
    options: {
      onLevel?: (level: number) => void;
      onChunkStart?: (chunk: AudioChunkPayload) => void;
      onEnd?: () => void;
    } = {},
  ): Promise<void> {
    this.stopSpeech();
    this.stopped = false;
    const ctx = this.ensureContext();
    if (!ctx || !this.analyser || chunks.length === 0) {
      options.onLevel?.(0);
      options.onEnd?.();
      return;
    }

    const sorted = [...chunks].sort((a, b) => a.index - b.index);
    const freq = new Uint8Array(this.analyser.frequencyBinCount);
    const pollLevel = () => {
      if (this.stopped || !this.analyser) {
        options.onLevel?.(0);
        return;
      }
      this.analyser.getByteFrequencyData(freq);
      let sum = 0;
      for (let i = 0; i < freq.length; i += 1) {
        sum += freq[i] ?? 0;
      }
      const norm = Math.min(1, sum / (freq.length * 105));
      options.onLevel?.(norm);
      this.rafId = window.requestAnimationFrame(pollLevel);
    };
    this.rafId = window.requestAnimationFrame(pollLevel);

    for (const chunk of sorted) {
      if (this.stopped) {
        break;
      }
      options.onChunkStart?.(chunk);
      try {
        const binary = atob(chunk.audioBase64);
        const bytes = new Uint8Array(binary.length);
        for (let i = 0; i < binary.length; i += 1) {
          bytes[i] = binary.charCodeAt(i);
        }
        const decoded = await ctx.decodeAudioData(bytes.buffer.slice(0));
        if (this.stopped) {
          break;
        }
        await new Promise<void>((resolve) => {
          const source = ctx.createBufferSource();
          source.buffer = decoded;
          source.connect(this.analyser as AnalyserNode);
          source.onended = () => {
            if (this.currentSource === source) {
              this.currentSource = null;
            }
            resolve();
          };
          this.currentSource = source;
          source.start();
        });
      } catch {
        // Skip broken chunk and continue sequence gracefully.
      }
    }

    if (this.rafId !== null) {
      window.cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    options.onLevel?.(0);
    if (!this.stopped) {
      options.onEnd?.();
    }
  }

  /**
   * Begins incremental streaming audio playback so chunk #0 plays immediately
   * while sentences #1/#2 are still being generated server-side.
   */
  public beginStreamPlayback(options: {
    onLevel?: (level: number) => void;
    onChunkStart?: (chunk: AudioChunkPayload) => void;
    onEnd?: () => void;
  }): void {
    this.stopSpeech();
    this.stopped = false;
    this.streamEnded = false;
    this.streamQueue = [];
    this.streamCallbacks = options;
    if (this.streamPlaying) {
      return;
    }
    void this.runStreamLoop();
  }

  public pushStreamChunk(chunk: AudioChunkPayload): void {
    if (this.stopped) return;
    this.streamQueue.push(chunk);
    if (this.streamWaiter) {
      const wake = this.streamWaiter;
      this.streamWaiter = null;
      wake();
    }
  }

  public endStreamPlayback(): void {
    this.streamEnded = true;
    if (this.streamWaiter) {
      const wake = this.streamWaiter;
      this.streamWaiter = null;
      wake();
    }
  }

  private async runStreamLoop(): Promise<void> {
    this.streamPlaying = true;
    const ctx = this.ensureContext();
    const callbacks = this.streamCallbacks;
    if (ctx && this.analyser) {
      const freq = new Uint8Array(this.analyser.frequencyBinCount);
      const pollLevel = () => {
        if (this.stopped || !this.analyser || !this.streamPlaying) {
          callbacks?.onLevel?.(0);
          return;
        }
        this.analyser.getByteFrequencyData(freq);
        let sum = 0;
        for (let i = 0; i < freq.length; i += 1) {
          sum += freq[i] ?? 0;
        }
        callbacks?.onLevel?.(Math.min(1, sum / (freq.length * 105)));
        this.rafId = window.requestAnimationFrame(pollLevel);
      };
      this.rafId = window.requestAnimationFrame(pollLevel);
    }

    while (!this.stopped) {
      const next = this.streamQueue.shift();
      if (!next) {
        if (this.streamEnded) {
          break;
        }
        await new Promise<void>((resolve) => {
          this.streamWaiter = resolve;
        });
        continue;
      }

      this.cancelBackchannel();
      callbacks?.onChunkStart?.(next);
      if (!ctx || !this.analyser) {
        continue;
      }
      try {
        const binary = atob(next.audioBase64);
        const bytes = new Uint8Array(binary.length);
        for (let i = 0; i < binary.length; i += 1) {
          bytes[i] = binary.charCodeAt(i);
        }
        const decoded = await ctx.decodeAudioData(bytes.buffer.slice(0));
        if (this.stopped) break;
        await new Promise<void>((resolve) => {
          const source = ctx.createBufferSource();
          source.buffer = decoded;
          source.connect(this.analyser as AnalyserNode);
          source.onended = () => {
            if (this.currentSource === source) {
              this.currentSource = null;
            }
            resolve();
          };
          this.currentSource = source;
          source.start();
        });
      } catch {
        // Skip broken chunk and continue sequence gracefully.
      }
    }

    this.streamPlaying = false;
    if (this.rafId !== null) {
      window.cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    callbacks?.onLevel?.(0);
    if (!this.stopped) {
      callbacks?.onEnd?.();
    }
  }

  public dispose(): void {
    this.stopSpeech();
    if (this.ctx) {
      void this.ctx.close().catch(() => undefined);
      this.ctx = null;
      this.analyser = null;
    }
  }
}

export function pickSupportedRecorderMimeType(): string {
  if (typeof MediaRecorder === "undefined") {
    return "audio/webm";
  }
  const candidates = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/ogg;codecs=opus"];
  for (const mime of candidates) {
    if (MediaRecorder.isTypeSupported(mime)) {
      return mime;
    }
  }
  return "";
}

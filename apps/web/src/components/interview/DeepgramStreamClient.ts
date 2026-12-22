const TARGET_SAMPLE_RATE = 16_000;
const MAX_PENDING_CHUNKS = 32;

export interface DeepgramStreamCallbacks {
  onTranscript: (preview: string) => void;
  onSpeechActivity?: (speaking: boolean) => void;
  onError?: (message: string) => void;
}

export interface DeepgramStopResult {
  transcript: string;
  error: string | null;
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

export class DeepgramStreamClient {
  private ws: WebSocket | null = null;
  private stream: MediaStream | null = null;
  private audioCtx: AudioContext | null = null;
  private sourceNode: MediaStreamAudioSourceNode | null = null;
  private processorNode: ScriptProcessorNode | null = null;
  private pendingChunks: ArrayBuffer[] = [];
  private finalSegments: string[] = [];
  private interimText = "";
  private lastError: string | null = null;
  private stopped = false;
  private closeResolver: (() => void) | null = null;

  public async start(sessionId: string, callbacks: DeepgramStreamCallbacks): Promise<void> {
    this.stopped = false;
    this.finalSegments = [];
    this.interimText = "";
    this.lastError = null;
    this.pendingChunks = [];

    // Fetch short-lived JWT and acquire mic in parallel to cut startup latency.
    const [tokenRes, stream] = await Promise.all([
      fetch(`/api/interview/sessions/${sessionId}/stt-token`, {
        method: "POST",
        cache: "no-store",
      }),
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

    const tokenJson = (await tokenRes.json().catch(() => null)) as {
      data?: { token?: string; wsUrl?: string };
      error?: { message?: string };
    } | null;

    if (!tokenRes.ok || !tokenJson?.data?.token || !tokenJson.data.wsUrl) {
      for (const track of stream.getTracks()) track.stop();
      throw new Error(
        tokenJson?.error?.message ?? "Gagal menyiapkan koneksi suara real-time. Coba lagi.",
      );
    }

    const { token, wsUrl } = tokenJson.data;
    this.stream = stream;

    // Live-verified: Deepgram JWT temporary tokens require the ["bearer", jwt] subprotocol.
    const ws = new WebSocket(wsUrl, ["bearer", token]);
    this.ws = ws;

    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const audioCtx = new AudioCtx();
    this.audioCtx = audioCtx;
    if (audioCtx.state === "suspended") {
      await audioCtx.resume().catch(() => undefined);
    }

    const source = audioCtx.createMediaStreamSource(stream);
    // 2048 frames keeps latency low across Chrome, Brave, Firefox, and Safari without worker CSP issues.
    const processor = audioCtx.createScriptProcessor(2048, 1, 1);
    this.sourceNode = source;
    this.processorNode = processor;

    processor.onaudioprocess = (ev) => {
      if (this.stopped) return;
      const pcm = floatTo16BitPcm(ev.inputBuffer.getChannelData(0), audioCtx.sampleRate);
      if (ws.readyState === WebSocket.OPEN) {
        ws.send(pcm);
      } else if (ws.readyState === WebSocket.CONNECTING) {
        if (this.pendingChunks.length >= MAX_PENDING_CHUNKS) {
          this.pendingChunks.shift();
        }
        this.pendingChunks.push(pcm);
      }
    };

    source.connect(processor);
    processor.connect(audioCtx.destination);

    ws.onmessage = (ev) => {
      if (typeof ev.data !== "string") return;
      let msg: {
        type?: string;
        is_final?: boolean;
        channel?: { alternatives?: Array<{ transcript?: string }> };
      };
      try {
        msg = JSON.parse(ev.data);
      } catch {
        return;
      }

      if (msg.type === "SpeechStarted") {
        callbacks.onSpeechActivity?.(true);
        return;
      }

      if (msg.type === "UtteranceEnd") {
        callbacks.onSpeechActivity?.(false);
        return;
      }

      if (msg.type === "Results") {
        const text = msg.channel?.alternatives?.[0]?.transcript?.trim() ?? "";
        if (msg.is_final) {
          if (text) {
            this.finalSegments.push(text);
          }
          this.interimText = "";
        } else {
          this.interimText = text;
        }
        const preview = this.buildTranscript();
        callbacks.onTranscript(preview);
      }
    };

    ws.onerror = () => {
      this.lastError = "network";
      callbacks.onError?.("Koneksi suara real-time terputus. Coba ulangi.");
    };

    ws.onclose = () => {
      callbacks.onSpeechActivity?.(false);
      if (this.closeResolver) {
        const resolve = this.closeResolver;
        this.closeResolver = null;
        resolve();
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
          this.abort();
          reject(new Error("Koneksi layanan suara terlalu lama. Periksa internet lalu coba lagi."));
        });
      }, 8000);

      ws.addEventListener(
        "open",
        () => {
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
            this.abort();
            reject(new Error("Gagal membuka koneksi layanan suara real-time. Coba lagi."));
          });
        },
        { once: true },
      );
    });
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
  }
}

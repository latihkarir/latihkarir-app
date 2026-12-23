"use client";

import {
  DEFAULT_INTERVIEW_BRIDGING_PHRASES,
  extractInterviewBridgingOverrides,
  extractInterviewSttProvider,
  INTERVIEW_BRIDGING_LANGUAGES,
  INTERVIEW_BRIDGING_PERSONAS,
  type InterviewBridgingOverrides,
  type InterviewSttProviderMode,
  MAX_BRIDGING_PHRASE_CHARS,
  MAX_BRIDGING_PHRASES_PER_SLOT,
} from "@lamarin/ai/interview-client";
import type {
  AiActionType,
  AiFeatureConfigDto,
  InterviewLanguage,
  InterviewPersonaKey,
} from "@lamarin/db";
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  RotateCcw,
  Save,
  SlidersHorizontal,
} from "lucide-react";
import { type SyntheticEvent, useEffect, useState } from "react";
import { Button } from "@/components/ui/Button";
import { Chip } from "@/components/ui/Chip";

export interface SerializedAiFeatureConfig extends Omit<AiFeatureConfigDto, "updatedAt"> {
  updatedAt: string;
}

export interface AdminAiConfigsPanelProps {
  initialConfigs: SerializedAiFeatureConfig[];
  tableMissing: boolean;
  deepgramConfigured?: boolean;
  onConfigUpdated: (nextConfig: SerializedAiFeatureConfig) => void;
}

const FEATURE_META: Readonly<
  Record<
    AiActionType,
    {
      title: string;
      subtitle: string;
      supportsLlmTuning: boolean;
      supportsDailyQuota: boolean;
    }
  >
> = {
  cv_review: {
    title: "AI CV Review & OCR",
    subtitle: "Ekstraksi CV PDF, skor 4 pilar, saran perbaikan kalimat, dan indeks profil.",
    supportsLlmTuning: true,
    supportsDailyQuota: true,
  },
  cv_builder: {
    title: "AI CV Builder",
    subtitle: "Penyusunan CV ATS anti-halusinasi, verifikasi perubahan, dan indeks profil.",
    supportsLlmTuning: true,
    supportsDailyQuota: true,
  },
  interview: {
    title: "Simulasi Wawancara Video AI",
    subtitle: "Wawancara interaktif turn-based berbasis CV, suara TTS, dan rapor 6 bagian.",
    supportsLlmTuning: true,
    supportsDailyQuota: true,
  },
  deep_match: {
    title: "AI Deep Review",
    subtitle: "Analisis kecocokan, celah keahlian, sorotan CV, dan prediksi wawancara.",
    supportsLlmTuning: true,
    supportsDailyQuota: false,
  },
  nl_search: {
    title: "Pencarian Pintar AI",
    subtitle:
      "Parser kueri natural + query embedding gemini-embedding-001 (768-dim) + hybrid search.",
    supportsLlmTuning: false,
    supportsDailyQuota: false,
  },
};

const MODEL_SUGGESTIONS = [
  "",
  "gemini-3.5-flash-lite",
  "gemini-2.5-flash",
  "gemini-2.5-flash-lite",
] as const;

interface SingleFeatureConfigCardProps {
  config: SerializedAiFeatureConfig;
  tableMissing: boolean;
  deepgramConfigured: boolean;
  onSaved: (updated: SerializedAiFeatureConfig) => void;
}

function SingleFeatureConfigCard({
  config,
  tableMissing,
  deepgramConfigured,
  onSaved,
}: SingleFeatureConfigCardProps) {
  const meta = FEATURE_META[config.featureKey];
  const [isEnabled, setIsEnabled] = useState(config.isEnabled);
  const [creditCost, setCreditCost] = useState(String(config.creditCost));
  const [geminiModel, setGeminiModel] = useState(config.geminiModel ?? "");
  const [temperature, setTemperature] = useState(
    config.temperature !== null ? String(config.temperature) : "",
  );
  const [maxOutputTokens, setMaxOutputTokens] = useState(
    config.maxOutputTokens !== null ? String(config.maxOutputTokens) : "",
  );
  const [burstLimitPerMin, setBurstLimitPerMin] = useState(String(config.burstLimitPerMin));
  const [dailyQuotaLimit, setDailyQuotaLimit] = useState(
    config.dailyQuotaLimit !== null ? String(config.dailyQuotaLimit) : "",
  );
  const [maintenanceMessage, setMaintenanceMessage] = useState(config.maintenanceMessage ?? "");
  const [customGuidance, setCustomGuidance] = useState(config.customGuidance ?? "");
  const [sttProvider, setSttProvider] = useState<InterviewSttProviderMode>(() =>
    extractInterviewSttProvider(config.configJson),
  );
  const [bridgingOverrides, setBridgingOverrides] = useState<InterviewBridgingOverrides>(
    () => extractInterviewBridgingOverrides(config.configJson) ?? {},
  );
  const [showBridgingEditor, setShowBridgingEditor] = useState(false);
  const [activeBridgingPersona, setActiveBridgingPersona] = useState<InterviewPersonaKey>("rina");
  const [activeBridgingLang, setActiveBridgingLang] = useState<InterviewLanguage>("id");
  const [isSaving, setIsSaving] = useState(false);
  const [notice, setNotice] = useState<{ tone: "match" | "danger"; message: string } | null>(null);

  useEffect(() => {
    setIsEnabled(config.isEnabled);
    setCreditCost(String(config.creditCost));
    setGeminiModel(config.geminiModel ?? "");
    setTemperature(config.temperature !== null ? String(config.temperature) : "");
    setMaxOutputTokens(config.maxOutputTokens !== null ? String(config.maxOutputTokens) : "");
    setBurstLimitPerMin(String(config.burstLimitPerMin));
    setDailyQuotaLimit(config.dailyQuotaLimit !== null ? String(config.dailyQuotaLimit) : "");
    setMaintenanceMessage(config.maintenanceMessage ?? "");
    setCustomGuidance(config.customGuidance ?? "");
    setSttProvider(extractInterviewSttProvider(config.configJson));
    setBridgingOverrides(extractInterviewBridgingOverrides(config.configJson) ?? {});
  }, [config]);

  const activeSlotCustom = bridgingOverrides[activeBridgingPersona]?.[activeBridgingLang];
  const activeSlotLines =
    activeSlotCustom ??
    DEFAULT_INTERVIEW_BRIDGING_PHRASES[activeBridgingPersona][activeBridgingLang];

  function updateActiveBridgingText(raw: string) {
    const lines = raw
      .split(/\r?\n/)
      .map((l) => l.trim().slice(0, MAX_BRIDGING_PHRASE_CHARS))
      .slice(0, MAX_BRIDGING_PHRASES_PER_SLOT);
    const nonEmpty = lines.filter(Boolean);
    setBridgingOverrides((prev) => {
      const next: InterviewBridgingOverrides = { ...prev };
      const personaMap = { ...(next[activeBridgingPersona] ?? {}) };
      if (nonEmpty.length === 0) {
        delete personaMap[activeBridgingLang];
      } else {
        personaMap[activeBridgingLang] = nonEmpty;
      }
      if (Object.keys(personaMap).length === 0) {
        delete next[activeBridgingPersona];
      } else {
        next[activeBridgingPersona] = personaMap;
      }
      return next;
    });
  }

  function resetActiveBridgingSlot() {
    setBridgingOverrides((prev) => {
      const next: InterviewBridgingOverrides = { ...prev };
      const personaMap = { ...(next[activeBridgingPersona] ?? {}) };
      delete personaMap[activeBridgingLang];
      if (Object.keys(personaMap).length === 0) {
        delete next[activeBridgingPersona];
      } else {
        next[activeBridgingPersona] = personaMap;
      }
      return next;
    });
  }

  async function handleSubmit(event: SyntheticEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isSaving) {
      return;
    }
    setNotice(null);

    const parsedCost = Number(creditCost);
    const parsedBurst = Number(burstLimitPerMin);
    if (!Number.isInteger(parsedCost) || parsedCost < 0 || parsedCost > 1000) {
      setNotice({ tone: "danger", message: "Tarif kredit harus bilangan bulat 0–1000." });
      return;
    }
    if (!Number.isInteger(parsedBurst) || parsedBurst < 1 || parsedBurst > 120) {
      setNotice({ tone: "danger", message: "Burst rate limit harus antara 1–120 req/menit." });
      return;
    }

    const parsedTemp =
      meta.supportsLlmTuning && temperature.trim().length > 0 ? Number(temperature) : null;
    if (parsedTemp !== null && (!Number.isFinite(parsedTemp) || parsedTemp < 0 || parsedTemp > 2)) {
      setNotice({ tone: "danger", message: "Temperature harus antara 0.0 dan 2.0." });
      return;
    }

    const parsedTokens =
      meta.supportsLlmTuning && maxOutputTokens.trim().length > 0 ? Number(maxOutputTokens) : null;
    if (
      parsedTokens !== null &&
      (!Number.isInteger(parsedTokens) || parsedTokens < 256 || parsedTokens > 8192)
    ) {
      setNotice({ tone: "danger", message: "Max output tokens harus antara 256–8192." });
      return;
    }

    const parsedDaily =
      meta.supportsDailyQuota && dailyQuotaLimit.trim().length > 0 ? Number(dailyQuotaLimit) : null;
    if (
      parsedDaily !== null &&
      (!Number.isInteger(parsedDaily) || parsedDaily < 1 || parsedDaily > 5000)
    ) {
      setNotice({ tone: "danger", message: "Batas harian gagal harus antara 1–5000." });
      return;
    }

    setIsSaving(true);
    try {
      const res = await fetch("/api/admin/ai-usage/configs", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          featureKey: config.featureKey,
          isEnabled,
          creditCost: parsedCost,
          geminiModel: geminiModel.trim() || null,
          temperature: parsedTemp,
          maxOutputTokens: parsedTokens,
          burstLimitPerMin: parsedBurst,
          dailyQuotaLimit: parsedDaily,
          maintenanceMessage: maintenanceMessage.trim() || null,
          customGuidance: meta.supportsLlmTuning ? customGuidance.trim() || null : null,
          ...(config.featureKey === "interview"
            ? {
                configJson: {
                  sttProvider,
                  ...(Object.keys(bridgingOverrides).length > 0
                    ? { bridgingPhrases: bridgingOverrides }
                    : {}),
                },
              }
            : {}),
        }),
      });
      const json = (await res.json().catch(() => null)) as {
        data?: { config?: SerializedAiFeatureConfig };
        error?: { message?: string };
      } | null;

      if (!res.ok || !json?.data?.config) {
        throw new Error(json?.error?.message ?? "Gagal menyimpan konfigurasi AI.");
      }

      onSaved(json.data.config);
      setNotice({
        tone: "match",
        message: `Konfigurasi ${meta.title} disimpan dan langsung berlaku.`,
      });
    } catch (err) {
      setNotice({
        tone: "danger",
        message: err instanceof Error ? err.message : "Gagal menyimpan konfigurasi AI.",
      });
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="flex flex-col justify-between rounded-[20px] border border-hairline bg-white p-5 shadow-card"
    >
      <div className="space-y-4">
        <div className="flex min-h-[76px] items-start justify-between gap-3 border-b border-hairline pb-3.5">
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-base font-bold text-ink">{meta.title}</h3>
              <Chip variant={isEnabled ? "match" : "rose"}>
                {isEnabled ? "Aktif" : "Maintenance"}
              </Chip>
            </div>
            <p className="mt-1 text-xs text-ink-muted">{meta.subtitle}</p>
          </div>
          <SlidersHorizontal className="h-4 w-4 shrink-0 text-crimson" aria-hidden="true" />
        </div>

        {/* Toggle */}
        <label className="flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-hairline bg-canvas px-3.5 py-2.5 text-xs font-semibold text-ink">
          <span>Aktifkan Fitur untuk Pengguna</span>
          <input
            type="checkbox"
            checked={isEnabled}
            onChange={(e) => setIsEnabled(e.target.checked)}
            className="h-4 w-4 accent-crimson"
          />
        </label>

        {!isEnabled ? (
          <div>
            <label
              htmlFor={`ai-maint-${config.featureKey}`}
              className="block text-xs font-semibold text-ink-secondary"
            >
              Pesan Mode Pemeliharaan
            </label>
            <input
              id={`ai-maint-${config.featureKey}`}
              type="text"
              maxLength={320}
              value={maintenanceMessage}
              onChange={(e) => setMaintenanceMessage(e.target.value)}
              placeholder="Contoh: Layanan sedang dioptimasi sementara."
              className="mt-1 min-h-[40px] w-full rounded-lg border border-accent-gap-border bg-accent-gap-soft px-3 text-xs text-ink"
            />
          </div>
        ) : null}

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label
              htmlFor={`ai-cost-${config.featureKey}`}
              className="block text-xs font-semibold text-ink-secondary"
            >
              Tarif Kredit
            </label>
            <input
              id={`ai-cost-${config.featureKey}`}
              type="number"
              min={0}
              max={1000}
              value={creditCost}
              onChange={(e) => setCreditCost(e.target.value)}
              className="tnum-strict mt-1 min-h-[40px] w-full rounded-lg border border-input-border bg-white px-3 text-sm font-bold text-crimson"
            />
          </div>

          <div>
            <label
              htmlFor={`ai-burst-${config.featureKey}`}
              className="block text-xs font-semibold text-ink-secondary"
            >
              Burst / Menit
            </label>
            <input
              id={`ai-burst-${config.featureKey}`}
              type="number"
              min={1}
              max={120}
              value={burstLimitPerMin}
              onChange={(e) => setBurstLimitPerMin(e.target.value)}
              className="tnum-strict mt-1 min-h-[40px] w-full rounded-lg border border-input-border bg-white px-3 text-sm text-ink"
            />
          </div>
        </div>

        {meta.supportsLlmTuning ? (
          <>
            <div>
              <label
                htmlFor={`ai-model-${config.featureKey}`}
                className="block text-xs font-semibold text-ink-secondary"
              >
                Model Gemini (Kosong = Default Env)
              </label>
              <input
                id={`ai-model-${config.featureKey}`}
                type="text"
                list={`ai-models-${config.featureKey}`}
                maxLength={120}
                value={geminiModel}
                onChange={(e) => setGeminiModel(e.target.value)}
                placeholder="gemini-3.5-flash-lite"
                className="mt-1 min-h-[40px] w-full rounded-lg border border-input-border bg-white px-3 font-mono text-xs text-ink"
              />
              <datalist id={`ai-models-${config.featureKey}`}>
                {MODEL_SUGGESTIONS.filter(Boolean).map((m) => (
                  <option key={m} value={m} />
                ))}
              </datalist>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor={`ai-temp-${config.featureKey}`}
                  className="block text-xs font-semibold text-ink-secondary"
                >
                  Temperature (0–2)
                </label>
                <input
                  id={`ai-temp-${config.featureKey}`}
                  type="number"
                  step="0.05"
                  min={0}
                  max={2}
                  value={temperature}
                  onChange={(e) => setTemperature(e.target.value)}
                  className="tnum-strict mt-1 min-h-[40px] w-full rounded-lg border border-input-border bg-white px-3 text-sm text-ink"
                />
              </div>

              <div>
                <label
                  htmlFor={`ai-tokens-${config.featureKey}`}
                  className="block text-xs font-semibold text-ink-secondary"
                >
                  Max Tokens
                </label>
                <input
                  id={`ai-tokens-${config.featureKey}`}
                  type="number"
                  min={256}
                  max={8192}
                  value={maxOutputTokens}
                  onChange={(e) => setMaxOutputTokens(e.target.value)}
                  className="tnum-strict mt-1 min-h-[40px] w-full rounded-lg border border-input-border bg-white px-3 text-sm text-ink"
                />
              </div>
            </div>

            {meta.supportsDailyQuota ? (
              <div>
                <label
                  htmlFor={`ai-daily-${config.featureKey}`}
                  className="block text-xs font-semibold text-ink-secondary"
                >
                  Batas Percobaan Gagal Harian
                </label>
                <input
                  id={`ai-daily-${config.featureKey}`}
                  type="number"
                  min={1}
                  max={5000}
                  value={dailyQuotaLimit}
                  onChange={(e) => setDailyQuotaLimit(e.target.value)}
                  className="tnum-strict mt-1 min-h-[40px] w-full rounded-lg border border-input-border bg-white px-3 text-sm text-ink"
                />
              </div>
            ) : null}

            <div>
              <label
                htmlFor={`ai-guidance-${config.featureKey}`}
                className="block text-xs font-semibold text-ink-secondary"
              >
                Panduan Tambahan Prompt (Opsional)
              </label>
              <textarea
                id={`ai-guidance-${config.featureKey}`}
                rows={3}
                maxLength={1500}
                value={customGuidance}
                onChange={(e) => setCustomGuidance(e.target.value)}
                placeholder="Tambahan pedoman kurasi yang disisipkan aman setelah aturan inti anti-injection..."
                className="mt-1 w-full rounded-lg border border-input-border bg-white p-2.5 text-xs text-ink"
              />
            </div>

            {config.featureKey === "interview" ? (
              <div className="space-y-3 rounded-xl border border-hairline bg-canvas p-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-ink">Mode Pengenalan Suara (STT)</span>
                  <Chip variant={sttProvider === "deepgram" ? "match" : "neutral"}>
                    {sttProvider === "deepgram" ? "Deepgram" : "Web Speech"}
                  </Chip>
                </div>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <button
                    type="button"
                    onClick={() => setSttProvider("web_speech")}
                    className={
                      sttProvider === "web_speech"
                        ? "rounded-xl border border-crimson bg-white p-2.5 text-left ring-1 ring-crimson/25"
                        : "rounded-xl border border-hairline bg-white/70 p-2.5 text-left hover:bg-white"
                    }
                  >
                    <p className="text-xs font-bold text-ink">1. Web Speech (Gratis)</p>
                    <p className="mt-0.5 text-[11px] leading-snug text-ink-muted">
                      Khusus Chrome &amp; Edge. Browser lain (Brave, Safari, Firefox, iPhone)
                      diblokir.
                    </p>
                  </button>
                  <button
                    type="button"
                    onClick={() => setSttProvider("deepgram")}
                    className={
                      sttProvider === "deepgram"
                        ? "rounded-xl border border-crimson bg-white p-2.5 text-left ring-1 ring-crimson/25"
                        : "rounded-xl border border-hairline bg-white/70 p-2.5 text-left hover:bg-white"
                    }
                  >
                    <p className="text-xs font-bold text-ink">2. Deepgram Nova-3</p>
                    <p className="mt-0.5 text-[11px] leading-snug text-ink-muted">
                      Semua browser modern (Brave, Safari, iPhone), live CC &amp; filler words.
                    </p>
                  </button>
                </div>
                {sttProvider === "deepgram" && !deepgramConfigured ? (
                  <p className="flex items-start gap-1.5 rounded-lg border border-accent-gap-border bg-accent-gap-soft px-2.5 py-2 text-[11px] font-medium text-accent-gap">
                    <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>
                      <code className="font-mono">DEEPGRAM_API_KEYS</code> belum diset di server.
                      Saat ini user otomatis tetap memakai Web Speech sampai key aktif.
                    </span>
                  </p>
                ) : null}
              </div>
            ) : null}

            {config.featureKey === "interview" ? (
              <div className="rounded-xl border border-hairline bg-canvas p-3">
                <button
                  type="button"
                  onClick={() => setShowBridgingEditor((v) => !v)}
                  className="flex w-full items-center justify-between gap-2 text-left text-xs font-bold text-ink"
                >
                  <span>
                    Bank Kata Bridging (DB){" "}
                    <span className="ml-1.5 font-medium text-ink-muted">
                      {Object.keys(bridgingOverrides).length > 0 ? "· Custom" : "· Default"}
                    </span>
                  </span>
                  {showBridgingEditor ? (
                    <ChevronUp className="h-4 w-4 text-ink-muted" aria-hidden="true" />
                  ) : (
                    <ChevronDown className="h-4 w-4 text-ink-muted" aria-hidden="true" />
                  )}
                </button>

                {showBridgingEditor ? (
                  <div className="mt-3 space-y-3 border-t border-hairline pt-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap gap-1">
                        {INTERVIEW_BRIDGING_PERSONAS.map((p) => (
                          <button
                            key={p}
                            type="button"
                            onClick={() => setActiveBridgingPersona(p)}
                            className={
                              activeBridgingPersona === p
                                ? "rounded-full bg-ink px-2.5 py-1 text-[11px] font-bold capitalize text-white"
                                : "rounded-full border border-hairline bg-white px-2.5 py-1 text-[11px] font-semibold capitalize text-ink-secondary"
                            }
                          >
                            {p}
                          </button>
                        ))}
                      </div>
                      <div className="flex gap-1">
                        {INTERVIEW_BRIDGING_LANGUAGES.map((l) => (
                          <button
                            key={l}
                            type="button"
                            onClick={() => setActiveBridgingLang(l)}
                            className={
                              activeBridgingLang === l
                                ? "rounded-md bg-brand px-2 py-0.5 text-[11px] font-bold uppercase text-white"
                                : "rounded-md border border-hairline bg-white px-2 py-0.5 text-[11px] font-semibold uppercase text-ink-secondary"
                            }
                          >
                            {l}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div>
                      <div className="flex items-center justify-between text-[11px] text-ink-muted">
                        <span>
                          1 baris = 1 kalimat bridging ({activeSlotLines.length}/
                          {MAX_BRIDGING_PHRASES_PER_SLOT} frasa ·{" "}
                          {activeSlotCustom ? "Custom DB" : "Default"})
                        </span>
                        <button
                          type="button"
                          onClick={resetActiveBridgingSlot}
                          disabled={!activeSlotCustom}
                          className="inline-flex items-center gap-1 font-semibold text-ink-secondary hover:text-ink disabled:opacity-40"
                        >
                          <RotateCcw className="h-3 w-3" aria-hidden="true" />
                          Reset slot
                        </button>
                      </div>
                      <textarea
                        rows={7}
                        value={activeSlotLines.join("\n")}
                        onChange={(e) => updateActiveBridgingText(e.target.value)}
                        placeholder="Satu kalimat bridging per baris..."
                        className="mt-1.5 w-full rounded-lg border border-input-border bg-white p-2.5 font-mono text-[11px] leading-relaxed text-ink"
                      />
                    </div>

                    {Object.keys(bridgingOverrides).length > 0 ? (
                      <button
                        type="button"
                        onClick={() => setBridgingOverrides({})}
                        className="text-[11px] font-semibold text-danger hover:underline"
                      >
                        Reset semua persona &amp; bahasa ke default
                      </button>
                    ) : null}
                  </div>
                ) : null}
              </div>
            ) : null}
          </>
        ) : (
          <div className="rounded-xl border border-hairline bg-canvas p-3 text-xs text-ink-muted">
            Model embedding terkunci pada <code className="font-mono">gemini-embedding-001</code>{" "}
            (768 dimensi) agar konsisten dengan indeks vektor HNSW lowongan.
          </div>
        )}
      </div>

      <div className="mt-5 space-y-2.5 border-t border-hairline pt-4">
        {notice ? (
          <div
            role={notice.tone === "danger" ? "alert" : "status"}
            className={
              notice.tone === "match"
                ? "flex items-center gap-1.5 rounded-lg border border-match-border bg-match-soft px-3 py-2 text-xs font-medium text-match"
                : "flex items-center gap-1.5 rounded-lg border border-danger-border bg-danger-soft px-3 py-2 text-xs font-medium text-danger"
            }
          >
            {notice.tone === "match" ? (
              <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            ) : (
              <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            )}
            <span>{notice.message}</span>
          </div>
        ) : null}

        <Button
          type="submit"
          variant="primary"
          size="md"
          disabled={isSaving || tableMissing}
          className="min-h-[42px] w-full"
        >
          <Save className="h-4 w-4" aria-hidden="true" />
          <span>{isSaving ? "Menyimpan..." : "Simpan Pengaturan"}</span>
        </Button>
      </div>
    </form>
  );
}

export function AdminAiConfigsPanel({
  initialConfigs,
  tableMissing,
  deepgramConfigured = false,
  onConfigUpdated,
}: AdminAiConfigsPanelProps) {
  return (
    <div className="space-y-5">
      {tableMissing ? (
        <div
          role="status"
          className="flex items-start gap-2.5 rounded-xl border border-accent-gap-border bg-accent-gap-soft p-4 text-xs font-medium text-accent-gap"
        >
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <div>
            <p className="font-bold">Tabel ai_feature_configs belum terpasang di database aktif.</p>
            <p className="mt-0.5">
              Saat ini nilai default statis sedang aktif. Jalankan{" "}
              <code className="rounded bg-white px-1.5 py-0.5 font-mono">pnpm db:migrate</code>{" "}
              (migrasi <code className="font-mono">0007_ai_control_center.sql</code>) untuk
              mengaktifkan perubahan tarif &amp; konfigurasi live.
            </p>
          </div>
        </div>
      ) : null}

      <div className="grid gap-5 xl:grid-cols-2">
        {initialConfigs.map((cfg) => (
          <SingleFeatureConfigCard
            key={cfg.featureKey}
            config={cfg}
            tableMissing={tableMissing}
            deepgramConfigured={deepgramConfigured}
            onSaved={onConfigUpdated}
          />
        ))}
      </div>
    </div>
  );
}

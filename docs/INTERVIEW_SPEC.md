# AI Video Interview Studio — Technical Specification

> **Status:** Spec siap implementasi (mengikuti pola migrasi `0015_cv_builder.sql`).  
> **Basis UI:** Adaptasi dari branch `staging` (`apps/web/src/app/(public)/wawancara/page.tsx`, `apps/web/src/components/interview/InterviewStudioClient.tsx`, `apps/web/src/app/(public)/harga/page.tsx`, `apps/web/src/components/pricing/PricingCalculator.tsx`).

---

## 1. Keputusan Produk Terkunci

| Aspek | Keputusan |
| :--- | :--- |
| **Format** | **Online Meeting fullscreen only** (`100dvh × 100vw`, tanpa navbar/footer web) — **tidak ada mode teks**. |
| **Mekanisme Interaksi** | **Turn-based suara** (mic aktif + klik *Selesai Bicara* / tahan-lepas `Spacebar`). *Live streaming/Jev ditunda ke v2.* |
| **Alur Sesi** | Lobby (pra-meeting, 0 cr) → Small talk basa-basi (1–2 turn) → Core Q&A berbasis CV + adaptive follow-up → Closing & Rapor Komprehensif 6 bagian. |
| **Integrasi Eksternal** | Terhubung opsional ke **CV aktif** (`cv_profiles`) & input manual **Target Posisi / JD**. **Tidak** terhubung ke kartu Tracker. |
| **Persona & Voice Casting** | 4 persona terkunci pada Gemini TTS:<br>• **Rina (Profesional / HRD)** → `Aoede`<br>• **Bima (Kritis / Hiring Manager)** → `Charon`<br>• **Dian (Nyebelin / Pasif-Agresif)** → `Leda`<br>• **Raka (Brutal / Stress-Test)** → `Fenrir` *(opt-in consent)* |
| **Avatar Visual** | **Pre-rendered video loop** (14 micro-clip/persona, dihasilkan dengan **Seedance Image-to-Video**). Placeholder `ffmpeg` tersedia di `test-results/interview-clips/` (gitignored) untuk dev awal. |
| **Analisis Kamera & Delivery** | **Lapis 1 lokal di browser** (MediaPipe Face Landmarker + Web Audio: *eye contact*, framing, pencahayaan, ekspresi dasar, WPM, jeda, *filler words*). **Rp 0**, 100% privat — **video tidak pernah di-upload**. Tidak ada Lapis 2 snapshot server. |
| **LLM** | `gemini-3.5-flash-lite` (turns + follow-up + small talk; default repo di `packages/ai/src/provider/gemini.ts`). *Catatan: `gemini-2.5-flash` mengembalikan HTTP 404 pada key baru (terverifikasi 2026-12-22).* |
| **TTS + Fallback** | Wrapper `TTSProvider`: **ElevenLabs** (opsional, rotasi multi-key `ELEVENLABS_API_KEYS`) → **`gemini-2.5-flash-preview-tts`** (multi-key pool `GEMINI_API_KEY`, **terverifikasi lulus 100% kata kasar ID**) → **OpenAI `gpt-4o-mini-tts`** (opsional). Gunakan **sentence-split parallel** untuk memangkas TTFA **~44%** (`6.2s → 3.5s`). |
| **Harga & Limit** | **40 Kredit / sesi** (`CREDIT_COSTS.INTERVIEW = 40`). Hard cap default: **max 14 turn** / **max 12 menit aktif** / **max 120 detik audio per turn**. Resumeable hingga **24 jam**. |

### Validasi Ekonomi Unit (Terverifikasi Benchmark Live 2026-12-22)

- **LLM turn aktual:** `~591 tokens/turn` (`463 in / 128 out`, latency `~2.2s`). Total 14 turn ≈ `~8k–15k` token text + 1 call rapor besar (`~10k in / ~4k out`).
- **TTS audio aktual (`gemini-2.5-flash-preview-tts`):** **`25 tokens/detik`** (`10.77s = 269 out tokens`). 4 menit AI bicara = `6.000` audio output token (`~$0.06` ≈ **Rp 1.000 / sesi** @ kurs Rp 16.500/USD).
- **Total COGS / sesi (tanpa ElevenLabs berbayar):** **~Rp 1.000 – Rp 1.800 / sesi** (STT via Gemini Flash-Lite audio direct ~Rp 70, atau Deepgram batch ~Rp 515).
- **Tarif 40 Kredit:** `Rp 14.760` (`All-Out`) s.d. `Rp 22.240` (`Mini`), net VA **`~Rp 13.760`** → **margin kotor ~86% – 92%**.
  - `All-Out Rp 59k (160 cr)` = **4× sesi interview penuh**.
  - `Pejuang Rp 29k (70 cr)` = **1× interview + 1× CV Review (65 cr)**.
  - Bonus akun baru (`+20` daftar + `+10` profil = `30 cr`) kurang `10 cr` → mendorong 1 misi tambahan / top-up `Mini Rp 10k` (tahan bot farming).

---

## 2. Arsitektur & Alur End-to-End

```mermaid
flowchart TD
    A["Lobby (/wawancara, 0 cr)<br/>Mic/Cam check + CV + Posisi + Persona + Bahasa + Consent Brutal"] -->|"Preload 14 clip Persona (.mp4)"| B["POST /api/interview/sessions<br/>Atomic Debit 40 cr + Generate Turn #1 (Small Talk)"]
    B -->|"Gagal"| B2["Auto-Refund 40 cr"]
    B -->|"Sukses"| C["Fullscreen Meeting Room (100dvh)<br/>Play audio Turn #N + crossfade clip emotion"]
    C --> D["User Bicara (Mic) + MediaPipe lokal<br/>(listening_nod clip)"]
    D -->|"Spacebar / Selesai Bicara"| E["Putar thinking_notes + typing SFX<br/>POST /api/interview/sessions/[id]/turn (FormData audio)"]
    E --> F["STT (Gemini audio / Deepgram)<br/>+ LLM Next Turn JSON + Sentence-Split TTS Parallel"]
    F -->|"has_ended = false & turn < max"| C
    F -->|"closing / max turn / Klik Akhiri"| G["POST /api/interview/sessions/[id]/finish<br/>Generate Rapor Komprehensif 6 Bagian"]
    G --> H["Summary / Debrief Permanen<br/>+ Share Roast Card PNG/Link"]
```

### Pengalaman Meeting Fullscreen (`Room`)
- **Hide global chrome:** sembunyikan header/footer web biasa, kunci viewport `h-[100dvh] w-screen overflow-hidden bg-[#0B0F14]`.
- **Stage utama (Pewawancara):** 2 `<video>` layer stacked (`active` & `preload/next`) untuk **crossfade halus 200ms** tanpa layar kedip hitam.
- **Speaking Ring:** Web Audio `AnalyserNode` membaca amplitudo TTS real-time → ring hijau/merah di sekeliling frame pewawancara.
- **Latency Hiding:** tepat saat user melepas `Spacebar` / klik *Selesai Bicara*, langsung putar klip **`thinking_notes`** (+ opsi ambient suara ketik keyboard pelan) sementara menunggu STT → LLM → chunk #1 TTS (`~3.5s` untuk TTS saja, total target `< 6s` ke suara pertama!).
- **PiP Kamera User:** mirror lokal + overlay indikator kecil MediaPipe (*Eye Contact %*, *Pencahayaan*, *Framing*). Bisa hide self-view.
- **Bottom Control Dock (fixed):** `Mic / Spacebar Selesai`, `Kamera On/Off`, `CC Subtitle Toggle`, `Timer Countdown`, `Akhiri Sesi`.
- **Exit Guard:** `beforeunload` warning + dialog konfirmasi saat menekan back/Esc.

---

## 3. Guardrail Mode Brutal (`raka`)
1. **Opt-in eksplisit di Lobby:** kartu persona `Raka (Brutal)` menampilkan badge peringatan *"18+ · Bahasa Kasar & Tekanan Tinggi"* dan **wajib centang consent** sebelum tombol *Mulai Sesi* aktif.
2. **System Prompt Guardrail:**
   - Diperbolehkan: kata kasar/slang tajam Bahasa Indonesia (`goblok`, `tolol`, `bego`, `anjing`, `bacot`), nada ngegas, sarkas, menantang klaim CV.
   - **Dilarang keras:** SARA (suku, agama, ras, gender), penghinaan fisik/keluarga, ancaman kekerasan, ajakan menyakiti diri.
   - Target kritik **wajib 100%** tentang kualitas jawaban, kejelasan berpikir, dan klaim CV kandidat.
3. **Graceful Safety Recovery:** jika LLM atau TTS suatu saat memblokir respons tertentu (`finishReason !== "STOP"`), otomatis retry 1× dengan prompt versi tegas tanpa kata kasar ekstrem agar sesi user tidak hang.

---

## 4. Perubahan Database (`packages/db/drizzle/0017_interview_studio.sql`)

Ikuti konvensi migrasi `0015_cv_builder.sql`:

### 4.1 Extend Enum & Feature Config
- `packages/db/src/credits/constants.ts`: tambah `INTERVIEW: 40` ke `CREDIT_COSTS`.
- `packages/db/src/schema/index.ts`: tambah `"interview"` ke `AiActionType`.
- `packages/db/src/repositories/admin-ai.ts`: tambah `interview` ke `CANONICAL_AI_FEATURE_ORDER` & `DEFAULT_AI_FEATURE_CONFIGS`:
  - `creditCost: 40`
  - `temperature: 0.65` (natural untuk percakapan/persona)
  - `maxOutputTokens: 500` (untuk turn; rapor pakai `4500`)
  - `burstLimitPerMin: 12` (mendukung multi-turn)
  - `dailyQuotaLimit: 10` (sesi/user/hari)
- SQL migration `0017_interview_studio.sql`:
  - Perluas `CHECK` constraint `action_type` pada `public.ai_usage_logs` agar mencakup `'interview'`.
  - Perluas `CHECK` constraint `feature_key` pada `public.ai_feature_configs` agar mencakup `'interview'`.
  - Seed default row `feature_key = 'interview'`, `credit_cost = 40`.

### 4.2 Tabel Baru

#### `public.interview_sessions`
| Kolom | Tipe | Keterangan |
| :--- | :--- | :--- |
| `id` | `uuid PK` | Default `gen_random_uuid()` |
| `user_id` | `uuid FK -> auth.users(id) ON DELETE CASCADE` | Pemilik sesi (RLS enabled) |
| `cv_profile_id` | `uuid NULL FK -> public.cv_profiles(id) ON DELETE SET NULL` | Opsional CV aktif |
| `cv_snapshot_json` | `jsonb NULL` | Snapshot ringkas CV (disanitasi tanpa NIK/kontak sensitif) |
| `target_role` | `text NOT NULL` | Posisi target (max 160 char) |
| `target_jd_text` | `text NULL` | Deskripsi lowongan tempel manual (max 4.000 char) |
| `persona_key` | `text NOT NULL CHECK (persona_key IN ('rina','bima','dian','raka'))` | Karakter pewawancara |
| `language` | `text NOT NULL CHECK (language IN ('id','en','mix'))` | Bahasa sesi |
| `brutal_consent_at` | `timestamptz NULL` | Wajib `NOT NULL` bila `persona_key = 'raka'` |
| `status` | `text NOT NULL` | `active \| debriefing \| completed \| abandoned \| refunded` |
| `current_turn_index` | `integer NOT NULL DEFAULT 0` | Counter turn terakhir |
| `max_turns` | `integer NOT NULL DEFAULT 14` | Hard cap turn |
| `max_duration_seconds` | `integer NOT NULL DEFAULT 720` | Hard cap 12 menit aktif |
| `elapsed_seconds` | `integer NOT NULL DEFAULT 0` | Durasi aktif tercatat |
| `credits_charged` | `integer NOT NULL` | Nominal debit (40) |
| `credit_ref_id` | `text NOT NULL UNIQUE` | Idempotency key `reserveCreditsForAiAction` |
| `camera_metrics_json` | `jsonb NULL` | Ringkasan MediaPipe lokal (eye contact %, framing %, lighting score) |
| `report_json` | `jsonb NULL` | Rapor komprehensif 6 bagian (Bagian 7) |
| `roast_quote` | `text NULL` | 1 kutipan terbaik/terpedas untuk Share Card |
| `overall_score` | `smallint NULL CHECK (overall_score BETWEEN 0 AND 100)` | Skor keseluruhan |
| `verdict` | `text NULL` | `hire \| consider \| no_hire` |
| `expires_at` | `timestamptz NOT NULL` | `created_at + 24 hours` (batas resume) |
| `completed_at` | `timestamptz NULL` | Waktu selesai debrief |
| `created_at` / `updated_at` | `timestamptz NOT NULL` | Audit timestamps |

- **Indexes:** `(user_id, created_at DESC)`, `(user_id, status)` partial untuk active session lookup.
- **RLS:** `user_id = auth.uid()` untuk `SELECT`; mutasi hanya lewat service role / API server.

#### `public.interview_turns`
| Kolom | Tipe | Keterangan |
| :--- | :--- | :--- |
| `id` | `uuid PK` | Default `gen_random_uuid()` |
| `session_id` | `uuid FK -> public.interview_sessions(id) ON DELETE CASCADE` | Induk sesi |
| `turn_index` | `integer NOT NULL` | Urutan (unique per `session_id`) |
| `phase` | `text NOT NULL` | `small_talk \| core \| followup \| closing` |
| `speaker` | `text NOT NULL` | `ai \| user` |
| `transcript_text` | `text NOT NULL` | Teks ucapan (user hasil STT; AI hasil LLM) |
| `emotion_clip` | `text NULL` | Key state video (mis. `speaking_angry`) |
| `reaction_clip` | `text NULL` | Klip reaksi transisi sebelum bicara (mis. `reaction_facepalm`) |
| `action` | `text NULL` | `small_talk \| ask_cv \| followup_probe \| challenge_claim \| close` |
| `tts_direction` | `text NULL` | Instruksi gaya nada untuk TTS |
| `tts_provider` | `text NULL` | `elevenlabs \| gemini_tts \| openai_tts` |
| `audio_duration_ms` | `integer NULL` | Durasi audio ucapan |
| `filler_words_json` | `jsonb NULL` | Khusus user: `{ "eee": 4, "kayak": 2 }` |
| `wpm` | `smallint NULL` | Khusus user: kecepatan bicara |
| `latency_ms` | `integer NULL` | Khusus AI: STT + LLM + TTFA |
| `created_at` | `timestamptz NOT NULL` | Timestamp |

- **Constraint:** `UNIQUE (session_id, turn_index, speaker)` + RLS via join ownership `interview_sessions.user_id = auth.uid()`.

---

## 5. Kontrak API (`apps/web/src/app/api/interview/`)

Semua endpoint wajib `verified user` (`email_confirmed_at IS NOT NULL`) + rate-limit per user.

| Method & Path | Fungsi | Detail Penting |
| :--- | :--- | :--- |
| `POST /api/interview/sessions` | Mulai sesi baru | Validasi `brutalConsent` jika `personaKey = 'raka'`, **atomic debit 40 cr** via `reserveCreditsForAiAction`, generate **Turn #1 (basa-basi)** + audio TTS chunk pertama. **Auto-refund** via `refundCreditsForAiAction` jika generate Turn #1 gagal. |
| `GET /api/interview/sessions` | List riwayat sesi user | Cursor pagination, ringkas tanpa transcript penuh. |
| `GET /api/interview/sessions/[id]` | Detail / resume sesi | Kembalikan state terakhir, transcript, `report_json` jika sudah selesai. |
| `POST /api/interview/sessions/[id]/turn` | Kirim jawaban suara user | Terima `multipart/form-data`: `audio` (`.webm`/`.wav`/`.mp4`, max 10MB / 120s), `elapsedSeconds`, `clientMetrics` (WPM/filler lokal), `cameraSnapshotStats` (agregat MediaPipe). Proses: **STT → simpan user turn → LLM next turn JSON → sentence-split parallel TTS**. Streaming respons JSON/NDJSON atau kirim `audioChunks[]` base64 (chunk #1 siap `~3.5s`!). |
| `POST /api/interview/sessions/[id]/finish` | Akhiri & generate rapor | Terima `cameraMetrics` agregat akhir. Set status `debriefing` → 1 call LLM evaluasi komprehensif 6 bagian → simpan `report_json`, `overall_score`, `verdict`, `roast_quote`, status `completed`. Idempotent (panggil ulang gratis mengembalikan hasil tersimpan). |
| `DELETE /api/interview/sessions/[id]` | Hapus sesi (privasi) | Cascade hapus `interview_turns`. |

---

## 6. Wrapper `TTSProvider` (`packages/ai/src/interview/tts-provider.ts`)

Meniru pola rotasi multi-key & failover dari `packages/ai/src/provider/gemini.ts`.

### Urutan Fallback
1. **`elevenlabs` (opsional, aktif jika `ELEVENLABS_API_KEYS` + voice ID persona di-set)**
   - Pool key dipisah koma (`ELEVENLABS_API_KEYS=k1,k2,...`), round-robin + cooldown `401/403` (5 mnt) & `429` (1 mnt).
   - Default model: `eleven_v3` (discrete `stability: 0.0` + audio tag emosi) atau `eleven_flash_v2_5` (`stability: 0.28, style: 0.7`).
2. **`gemini_tts` (default aktif — `gemini-2.5-flash-preview-tts`)**
   - Menggunakan pool `GEMINI_API_KEY` / `GEMINI_API_KEYS` existing (`executeWithGeminiClient`).
   - Casting terkunci: `{ rina: "Aoede", bima: "Charon", dian: "Leda", raka: "Fenrir" }`.
   - Output PCM 24kHz 16-bit mono dibungkus header RIFF/WAVE.
3. **`openai_tts` (opsional, aktif jika `OPENAI_API_KEY` valid)**
   - Model `gpt-4o-mini-tts` dengan parameter `instructions`.

### Sentence-Split Parallel (Wajib)
- Pecah `reply_text` menjadi kalimat (maks 3–4 chunk; gabung kalimat < 18 char ke kalimat sebelah agar intonasi natural).
- Panggil TTS secara paralel melintasi key pool → kirim chunk #1 segera untuk diputar sementara chunk #2..N selesai di background.
- *Hasil benchmark aktual:* TTFA turun dari **`6.21s` → `3.48s` (`-44%`)**.

### Env Vars Tambahan (Opsional)
```env
GEMINI_TTS_MODEL=gemini-2.5-flash-preview-tts
ELEVENLABS_API_KEYS=
ELEVENLABS_MODEL_ID=eleven_v3
ELEVENLABS_VOICE_RINA=
ELEVENLABS_VOICE_BIMA=
ELEVENLABS_VOICE_DIAN=
ELEVENLABS_VOICE_RAKA=
OPENAI_TTS_API_KEY=
```

---

## 7. State Machine Video & Prompt Sheet **Seedance** (14 Clip / Persona)

Taruh file final di CDN / Cloudflare R2 / `public/interview-videos/{persona}/{clip}.mp4` dengan `Cache-Control: public, max-age=31536000, immutable`.  
Spec encode: **1280×720, H.264 `yuv420p`, `-an` (tanpa audio), 3–5 detik, 24fps, target 400KB–1MB/clip** (~8–12MB/persona, di-preload di Lobby).

### Base Portraits (Reference Frame Image-to-Video)
- **Rina (`Profesional`):** sudah dibuat — `test-results/interview-clips/rina-profesional-base.jpg`
- **Bima (`Kritis`):** sudah dibuat — `test-results/interview-clips/bima-kritis-base.jpg`
- **Dian (`Nyebelin`):** sudah dibuat — `test-results/interview-clips/dian-nyebelin-base.jpg`
- **Raka (`Brutal`):** prompt siap generate manual (quota `image-generator` reset ~5 jam):
  > `Photorealistic 16:9 eye-level laptop webcam frame of "Raka", an intense, stern, intimidating Indonesian male director (~37yo) wearing a fitted dark charcoal button-down shirt with top button open, neat short hair and light stubble. Chest-up centered with headroom, leaning slightly forward with furrowed brows, clenched jaw, piercing annoyed glare. Moody modern dark executive home office with warm desk lamp accent and blurred bookshelf. Natural skin texture, crisp webcam depth-of-field. No text, no watermarks, no UI overlays.`

### Daftar 14 Clip Seedance Image-to-Video (Generate dari Base Portrait Identik)
Tambahkan suffix di semua prompt Seedance: **`locked static webcam camera, exact same lighting and background, no cuts, no text, seamless natural loop, realistic micro-expressions, 16:9`**.

| # | Key Clip | Kapan Diputar | Prompt Gerakan Seedance |
| :-: | :--- | :--- | :--- |
| 1 | `idle_neutral` | Default diam / tunggu | Subtle breathing, natural blinking, calm attentive eye contact directly at the webcam, mouth gently closed, slight micro head shifts. |
| 2 | `listening_nod` | Saat mic user aktif | Attentive listening, gentle slow nods, eyes focused on the webcam, slight eyebrow engagement, calm reassuring posture. |
| 3 | `thinking_notes` | Saat menunggu STT+LLM+TTS | Looks slightly down to desk taking brief notes or typing gently on keyboard, thoughtful furrowed brow, glances back up toward camera near end. |
| 4 | `speaking_normal` | Bicara standar | Natural conversational talking to the webcam with subtle head movement, expressive eyebrows, natural mouth articulation, occasional relaxed hand gesture near chest. |
| 5 | `speaking_warm` | Small talk / opening / closing | Warm friendly smile while speaking to the webcam, relaxed open shoulders, gentle inviting nodding, approachable welcoming energy. |
| 6 | `closing_wave` | Akhir sesi | Warm polite smile, slight nod of appreciation, raises one hand for a brief natural goodbye wave toward the webcam. |
| 7 | `reaction_impressed` | User jawab tajam/bermetrik | Subtly raises eyebrows with an impressed nod, genuine approving half-smile, leans back comfortably satisfied. |
| 8 | `reaction_skeptical` | Jawaban meragukan | Slowly tilts head slightly, narrows eyes analytically, raises one eyebrow skeptically while holding sharp gaze at the webcam. |
| 9 | `reaction_bored` | Jawaban bertele-tele (`dian`/`raka`) | Subtle impatient sigh, glances briefly off-camera to check the time, shifts shoulder slightly looking unimpressed and bored. |
| 10 | `reaction_facepalm` | Jawaban ngawur (`dian`/`raka`) | Slowly shakes head in disbelief, briefly rubs forehead/bridge of nose with one hand, exhales deeply with disappointed expression. |
| 11 | `speaking_annoyed` | Follow-up ketus / judes | Speaks impatiently with narrowed eyes, sharp irritated tone posture, terse dismissive hand gesture, tense jaw and furrowed brows. |
| 12 | `speaking_angry` | **Mode Brutal** (viral clip!) | Leans forward intensely toward the webcam, angry furrowed brows, sharp pointing gesture while speaking forcefully with raw frustrated energy. *(Khusus `raka`, tambahkan: `slams palm firmly onto desk edge off-frame once`).* |
| 13 | `reaction_mock_laugh` | Klaim kosong / lucu (`dian`/`raka`) | Brief sarcastic chuckle with head tilted slightly back, skeptical smirk, shaking head faintly in disbelief before staring back sharply. |
| 14 | `reaction_stop_hand` | User bicara > 90 detik | Firmly raises one open palm toward the webcam gesturing "wait, hold on, stop there", leans slightly forward to interrupt politely/firmly. |

*Catatan MVP bertahap:* 4 persona boleh mulai dari 6 clip inti (#1–#5, #12 untuk `raka`, #11 untuk `dian`), lalu dilengkapi bertahap ke 14 clip tanpa ubah kode!

---

## 8. JSON Schema Rapor Komprehensif 6 Bagian (`report_json`)

```ts
export interface InterviewDebriefReport {
  // 1. Verdict Eksekutif
  executive: {
    overallScore: number; // 0-100
    verdict: "hire" | "consider" | "no_hire";
    verdictLabel: string; // e.g. "Siap Lanjut ke User Interview"
    summary: string; // 2-3 kalimat ringkas & tajam
    topStrengths: string[]; // 3 poin
    topPriorities: string[]; // 3 poin paling mendesak
    roastQuote: string; // 1 kutipan paling memorable/nyelekit untuk Share Card
  };
  // 2. Breakdown 6 Dimensi (0-100)
  dimensions: {
    relevanceDepth: { score: number; note: string };
    starStructure: { score: number; note: string };
    clarityCommunication: { score: number; note: string };
    cvConsistency: { score: number; note: string };
    confidenceBodyLanguage: { score: number; note: string };
    attitudeSmallTalkClosing: { score: number; note: string };
  };
  // 3. Evaluasi Per Pertanyaan (Turn-by-Turn Deep Dive)
  turnReviews: Array<{
    turnIndex: number;
    question: string;
    userAnswer: string;
    score: number; // 0-100
    interviewerGoal: string; // Apa yang sebenarnya dicari
    strongPhrases: string[]; // Kutipan kuat dari jawaban user
    weakPhrases: string[]; // Kutipan lemah / berisiko
    starBreakdown: {
      situation: "strong" | "weak" | "missing";
      task: "strong" | "weak" | "missing";
      action: "strong" | "weak" | "missing";
      result: "strong" | "weak" | "missing";
    };
    idealRewrite60s: string; // Ditulis ulang HANYA dari fakta CV user (anti-ngarang)
    tip: string;
  }>;
  // 4. Analisis Delivery & Kamera (Lokal MediaPipe + Audio)
  delivery: {
    avgWpm: number;
    wpmVerdict: "too_slow" | "ideal" | "too_fast";
    totalFillers: number;
    topFillers: Array<{ word: string; count: number }>;
    eyeContactPercent: number | null;
    framingNote: string | null;
    lightingNote: string | null;
    actionableDeliveryTips: string[];
  };
  // 5. Gap & Red Flags Terdeteksi
  redFlags: Array<{
    title: string;
    evidence: string; // Klaim CV vs jawaban saat dikejar follow-up
    likelyRealFollowUp: string; // Pertanyaan lanjutan HRD asli nanti
  }>;
  // 6. Action Plan 7 Hari & Cheat Sheet
  actionPlan: {
    days: Array<{ day: number; task: string; focus: string }>; // 7 item ringkas
    smartClosingQuestions: string[]; // 3 pertanyaan balik cerdas untuk perusahaan target
  };
}
```

**Aturan Anti-Halusinasi Rapor:** `idealRewrite60s` **wajib** menyertakan placeholder `[isi angka]` jika kandidat belum menyebut metrik, dan **dilarang** mengarang nama perusahaan, proyek, atau angka yang tidak ada di `cv_snapshot_json` maupun transcript!

---

## 9. Checklist Rollout & Tahapan Implementasi

1. **PR 1 — DB & Shared AI Core**
   - Migrasi `0017_interview_studio.sql` + update `CREDIT_COSTS.INTERVIEW = 40`, `AiActionType`, `DEFAULT_AI_FEATURE_CONFIGS`.
   - Repository `packages/db/src/repositories/interview.ts`.
   - `packages/ai/src/interview/`: `personas.ts` (casting `Aoede`/`Charon`/`Leda`/`Fenrir` + prompts), `tts-provider.ts` (ElevenLabs multi-key → Gemini TTS sentence-split → OpenAI TTS), `turn-engine.ts`, `debrief-engine.ts`, `stt.ts`.
2. **PR 2 — API Routes & Billing Safety**
   - `POST /api/interview/sessions`, `GET /api/interview/sessions`, `GET/DELETE /api/interview/sessions/[id]`, `POST .../turn`, `POST .../finish`.
   - Integrasi `reserveCreditsForAiAction` / `refundCreditsForAiAction` + unit tests (`vitest`).
3. **PR 3 — UI Meeting Fullscreen (Adaptasi dari branch `staging`)**
   - Cherry-pick/adaptasi `InterviewStudioClient.tsx`, `/wawancara`, `/harga`, `PricingCalculator.tsx` (update tarif `100` → dinamis `40` dari `ai_feature_configs`).
   - MediaPipe Face Landmarker lokal (eye contact, framing, lighting) + Web Audio `AnalyserNode` speaking ring + dual-`<video>` crossfade 200ms + `thinking_notes` + SFX ketik + `Spacebar` PTT.
   - Halaman Rapor 6 bagian + tombol **Share Roast Card** (PNG download).
4. **PR 4 — Aset Seedance & Polish**
   - Regenerate 14 clip × 4 persona di Seedance (dari base portraits), upload ke CDN/R2, update URL manifest.
   - Opsional tambahkan `ELEVENLABS_API_KEYS` jika ingin menguji latency/ekspresi lebih tinggi di atas Gemini TTS.

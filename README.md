# LatihKarir

Platform aggregator lowongan kerja Indonesia lintas jenjang dengan **AI CV Review**, **AI CV Builder ATS**, **pencocokan lowongan berbasis `pgvector`**, dan **pelacak lamaran kerja**.

> **Catatan transisi rebrand:** Repository sudah dipindahkan ke `latihkarir/latihkarir-app` dan seluruh domain layanan sudah mengarah ke `latihkarir.id` (`latihkarir.id`, `supabase.latihkarir.id`, `staging.latihkarir.id`, `grafana.latihkarir.id`). Sebagian nama package internal (`@lamarin/*`) dan tabel migrasi (`_lamarin_migrations`) masih memakai nama lama sampai fase refactor kode internal.

---

## Struktur Monorepo (`pnpm`)

```text
latihkarir-app/
├── apps/
│   └── web/                  # Next.js App Router + Tailwind CSS + Supabase SSR + Route Handlers
├── packages/
│   ├── ai/                   # Gemini provider, Zod schemas, CV analyzer/builder PDF, NL parser, 45/35/20 scoring
│   ├── db/                   # Drizzle schema, SQL migrations, pgvector HNSW, RLS, backup/restore, Telegram alert
│   └── scraper/              # Multi-portal job ingestion, deterministic normalizer, embedding CLI
├── infra/
│   ├── docker/               # Docker Compose (Prod + Staging + Caddy + Alloy + Grafana/Tempo/Loki/Prometheus)
│   └── terraform/            # IaC referensi (Cloudflare + VM/Storage provisioning)
├── .github/workflows/        # ci.yml, deploy.yml, release.yml, scrape-jobs.yml, backup-db.yml
└── docs/                     # DEPLOYMENT.md, PRD.md, DESIGN.md, DEV_LOG.md, task-queue.md
```

---

## Setup Development Lokal

### Prasyarat

- **Node.js** `>= 20` (CI memakai Node `22`)
- **pnpm** `9.12.1` (`corepack enable` atau `npm i -g pnpm@9.12.1`)
- **PostgreSQL + `pgvector`** _(atau koneksi ke database staging/Supabase lokal)_

### Langkah Cepat

1. **Install dependencies**

   ```bash
   pnpm install
   ```
2. **Siapkan environment variables**

   ```bash
   cp .env.example .env.local
   ```

   Isi minimal `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `DATABASE_URL`, `DIRECT_URL`, `GEMINI_API_KEY`, `RATE_LIMIT_SALT`, dan `REVALIDATE_WEBHOOK_SECRET`.
   _(Lihat komentar di [`.env.example`](./.env.example). Jangan pernah menaruh secret dengan prefix `NEXT_PUBLIC_`.)_
3. **Jalankan migrasi database** _(bila DB masih kosong)_

   ```bash
   pnpm db:migrate
   ```
4. **Jalankan dev server**

   ```bash
   pnpm dev
   ```

   Aplikasi berjalan di `http://localhost:3000`.

### Perintah Harian

```bash
pnpm typecheck            # Typecheck seluruh workspace
pnpm lint                 # Biome check (TS/JS/JSON/YAML)
pnpm lint:fix             # Auto-format + lint fix dengan Biome
pnpm test                 # Jalankan unit test (Vitest) seluruh workspace
pnpm build                # Build Next.js (@lamarin/web)

# Scraper & DB CLI
pnpm scraper:run          # Jalankan scraper manual
pnpm scraper:reembed      # Generate embedding job yang belum ter-index
pnpm scraper:housekeeping # Bersihkan/arsipkan lowongan kadaluarsa
pnpm db:backup            # Backup DB terenkripsi AES-256
pnpm db:restore -- --file=<path> --dry-run
```

---

## Alur Branching, CI/CD, & Release

Repository memakai alur **`2-branch + feature` (Release-Driven Production)**:

```text
feat/* atau fix/* ──(PR + CI hijau)──▶ staging (push = auto-deploy Staging)
                                           │
                                    (PR + CI hijau)
                                           ▼
                                         main (siap rilis, TIDAK auto-deploy Prod)
                                           │
                           (Actions: release.yml / tag vX.Y.Z)
                                           ▼
                                      Production (Azure VM AMD64)
```

1. **Kerjakan fitur/fix** di branch `feat/<nama>` atau `fix/<nama>` dari `staging` (atau `main` untuk hotfix).
2. **Pull Request ke `staging`**: wajib lolos [`CI Quality & Security Gate`](./.github/workflows/ci.yml) (`typecheck`, `lint`, `test`, audit `NEXT_PUBLIC_`, `pnpm audit`, dan `gitleaks`).
3. **Auto-Deploy Staging**: setiap push/merge ke `staging` otomatis menjalankan [`.github/workflows/deploy.yml`](./.github/workflows/deploy.yml) (build AMD64 ke `ghcr.io/latihkarir/latihkarir-web`, `pnpm db:migrate`, deploy ke `staging-web`, cek `/api/health`, auto-rollback jika gagal).
4. **Merge `staging` → `main`**: melalui PR (untuk konsolidasi rilis; tidak langsung mengubah Production).
5. **Deploy Production**: jalankan workflow [**Release & Production Deploy**](./.github/workflows/release.yml) dari `main` (`patch` / `minor` / `major`) atau push tag `v*.*.*`.

Panduan lengkap arsitektur server, secrets, backup, hotfix, rollback 15 detik, dan stack observability (Grafana/Loki/Tempo/Prometheus) tersedia di **[`docs/DEPLOYMENT.md`](./docs/DEPLOYMENT.md)**.

---

## Dokumen Referensi Lainnya

- [`docs/DEPLOYMENT.md`](./docs/DEPLOYMENT.md) — Operasional server, CI/CD, secrets, backup/restore, dan telemetry
- [`AGENTS.md`](./AGENTS.md) — Aturan arsitektur AI, keamanan Auth/RLS, dan panduan kontribusi agent
- [`docs/DESIGN.md`](./docs/DESIGN.md) — Sistem desain & panduan visual
- [`docs/PRD.md`](./docs/PRD.md) — Spesifikasi produk & kontrak API

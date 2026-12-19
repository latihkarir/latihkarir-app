# Panduan Deploy Produksi & Staging — LatihKarir

Panduan operasional end-to-end untuk menjalankan **LatihKarir** (`latihkarir/latihkarir-app`) pada arsitektur **Azure VM (AMD64)**, **Cloudflare Free (DNS + Tunnel + Zero Trust + Turnstile)**, **Self-Hosted Supabase Minimal**, **Redis**, dan **GitHub Actions**.

> **Catatan transisi rebrand:** Repository sudah dipindah ke `latihkarir/latihkarir-app` dan image Docker ke `ghcr.io/latihkarir/latihkarir-web`. Beberapa nama host/path lama (`/data/lamarin`, `lamarin.zidworks.my.id`, `lamarin-prod-files`) masih dipakai sampai domain `latihkarir.id` aktif dan rename aplikasi selesai.

---

## 1. Ringkasan Arsitektur

```text
User / Browser
  └─> Cloudflare Free (DNS + CDN + WAF + Zero Trust Access)
        └─> Encrypted Cloudflare Tunnel (tanpa port publik 80/443/5432)
              └─> Caddy (:80 internal) di Azure VM (AMD64)
                    ├── prod_net (isolated)
                    │     ├── prod-web (Next.js standalone linux/amd64, Redis cache)
                    │     ├── prod-kong -> prod-auth (GoTrue + Brevo + Turnstile)
                    │     ├── prod-kong -> prod-storage (S3 / MinIO bucket lamarin-prod-files)
                    │     ├── prod-db (PostgreSQL 17 + pgvector, privat via Tailscale)
                    │     └── prod-studio / prod-meta (privat via Tailscale saja)
                    ├── staging_net (isolated, web max 768 MB RAM / 0.35 CPU)
                    │     ├── staging-web (terkunci Cloudflare Access)
                    │     ├── staging-kong -> staging-auth (Turnstile OFF) & staging-storage
                    │     └── staging-db (PostgreSQL 17 + pgvector, lamarin-staging-files)
                    └── telemetry (LGTM Stack + Alloy: Grafana :3002 via Cloudflare Access, Prometheus, Loki, Tempo)

GitHub Actions (scrape-jobs.yml + backup-db.yml) ──> Tailscale OAuth tag:ci ──> DIRECT_URL privat & Telegram Alert
```

### Prinsip Keamanan & Isolasi
1. **Firewall 2 Lapis:** Firewall cloud menutup port aplikasi/DB terhadap `0.0.0.0/0`, sementara trafik publik masuk eksklusif lewat **Cloudflare Tunnel** dan akses admin/DB/SSH lewat **Tailscale**.
2. **Isolasi Prod vs Staging:** `prod_net` dan `staging_net` terpisah total. Container Staging dibatasi ketat (`staging-web`: `mem_limit: 768m`, `cpus: 0.35`, `cpu_shares: 256`; prioritas CPU Production lebih tinggi `cpu_shares: 2048`).
3. **Cloudflare Zero Trust Access:** Mengunci `staging.zidworks.my.id` dan `grafana.zidworks.my.id` dengan Access Policy, serta memasang bypass khusus `/api/webhooks/midtrans` dan `/api/internal/revalidate` di staging. **Jangan** pasang Cloudflare Access HTML login di `supabase-staging.zidworks.my.id` agar SSR & housekeeping Storage tetap berjalan dengan JWT/service-role key.
4. **Anti-Bot Cloudflare Free:** **Jangan nyalakan *Bot Fight Mode*** di Cloudflare Free karena tidak bisa di-bypass per URL path dan berisiko memblokir webhook Midtrans maupun `/api/internal/revalidate`. Gunakan **WAF Custom Rules** + pengecualian path webhook/health & `cf.client.bot`, ditambah **Cloudflare Turnstile (Production-only)** pada Login, Register, Lupa Sandi (`/api/auth/forgot-password`), dan Feedback (`/api/feedback`).

---

## 2. Alur Branching, Release, Hotfix, & Instant Rollback

Repository memakai strategi **`2-branch + feature` (Release-Driven Production)**:

- `feat/*` / `fix/*` -> Pull Request ke `staging` (wajib lolos [`CI Quality & Security Gate`](../.github/workflows/ci.yml): `typecheck`, `lint`, `test`, audit `NEXT_PUBLIC_`, `pnpm audit`, dan OSS `gitleaks` CLI).
- `staging` -> Setiap push memicu [`.github/workflows/deploy.yml`](../.github/workflows/deploy.yml) pada runner `ubuntu-24.04` (`linux/amd64`):
  - `concurrency.cancel-in-progress: true` agar push beruntun tidak menumpuk build.
  - Menerbitkan tag immutable `staging-<short-sha>` + alias `staging-latest` ke `ghcr.io/latihkarir/latihkarir-web` dan otomatis deploy ke `staging.zidworks.my.id`.
- `main` -> Branch siap rilis (protected: PR dari `staging`, wajib lolos CI [`.github/workflows/ci.yml`](../.github/workflows/ci.yml)). **Merge ke `main` tidak langsung deploy Production.**
- **Production Release (`vX.Y.Z`):**
  1. Jalankan workflow **Release & Production Deploy** ([`.github/workflows/release.yml`](../.github/workflows/release.yml)) dari branch `main` (`patch` / `minor` / `major` / `custom`) atau push tag `v*.*.*`.
  2. Workflow memverifikasi gate kualitas (`pnpm typecheck`, `pnpm lint`, `pnpm test`), membuat annotated Git tag + GitHub Release (dikelompokkan otomatis sesuai [`.github/release.yml`](../.github/release.yml)), lalu memanggil `deploy.yml` (`workflow_call`) dengan tag immutable `vX.Y.Z`.
  3. Setelah `docker compose up -d`, pipeline menguji `http://127.0.0.1:80/api/health`; bila gagal, image **otomatis rollback** ke tag sebelumnya dan mengirim alert ke Telegram.

### SOP Hotfix Darurat
1. Buat branch `hotfix/<ringkas>` langsung dari `main`.
2. Buka PR ke `main`, pastikan CI hijau, lalu merge.
3. Trigger `release.yml` (`bump: patch`, mis. `v0.1.0` -> `v0.1.1`) untuk deploy ke Production.
4. Segera merge balik `main` -> `staging` agar staging tidak tertinggal.

### SOP Instant Rollback (~15 Detik)
1. Buka tab **GitHub Actions -> Build & Deploy LatihKarir (AMD64) -> Run workflow**.
2. Pilih `environment: production` *(atau `staging`)* dan isi **`rollback_tag`** dengan tag immutable sebelumnya (mis. `v0.1.0`).
3. Pipeline otomatis **melewati tahap build & `db:migrate`**, langsung menarik image tag lama dan me-restart container. *(Pastikan setiap migrasi Drizzle selalu backward-compatible agar rollback kode aman.)*

---

## 3. Daftar Environment Variables & GitHub Environments/Secrets

> **Aturan Keras:** Jangan pernah memberi prefix `NEXT_PUBLIC_` pada secret server, dan jangan pernah commit `.env`, `.tfvars`, `.pem`, atau file `.tar.gz.enc`.

### A. GitHub Environments (`staging` & `production`)

#### Environment Variables (Publik — di-inline saat `next build`)
| Variabel | `staging` | `production` | Keterangan |
|---|---|---|---|
| `NEXT_PUBLIC_APP_URL` | `https://staging.zidworks.my.id` | `https://lamarin.zidworks.my.id` | Origin persis tanpa trailing slash |
| `NEXT_PUBLIC_SUPABASE_URL` | `https://supabase-staging.zidworks.my.id` | `https://supabase.zidworks.my.id` | URL Kong Self-Hosted Supabase |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | `<staging-anon-jwt>` | `<prod-anon-jwt>` | Anon JWT GoTrue/Kong masing-masing stack |
| `NEXT_PUBLIC_GOOGLE_LOGIN_ENABLED` | `true` | `true` | Aktifkan Google Identity Services |
| `NEXT_PUBLIC_GOOGLE_CLIENT_ID` | `<google-client-id>` | `<google-client-id>` | Web Client ID OAuth Google |
| `NEXT_PUBLIC_MIDTRANS_CLIENT_KEY` | `<sandbox-client-key>` | `<live-client-key>` | Sandbox di staging, Live di production |
| `NEXT_PUBLIC_YOUTUBE_INTRO_URL` | `<youtube-url>` | `<youtube-url>` | URL misi video YouTube |
| `NEXT_PUBLIC_TURNSTILE_SITE_KEY` | *(kosongkan)* | `<prod-site-key>` | Aktif **hanya** di Production agar E2E staging lancar |
| `DEPLOY_COMPOSE_DIR` | `/data/lamarin/infra/docker` | `/data/lamarin/infra/docker` | Lokasi `docker-compose.yml` di VM ARM |

#### Environment & Repository Secrets (Server-only)
| Secret | Fungsi |
|---|---|
| `DIRECT_URL` | Koneksi Postgres port `5432` via Tailscale (`?sslmode=disable` jika internal tanpa TLS Postgres terpisah) untuk `pnpm db:migrate`, `scrape-jobs.yml`, & `backup-db.yml` |
| `TAILSCALE_OAUTH_CLIENT_ID` & `TAILSCALE_OAUTH_SECRET` | OAuth client Tailscale (`auth_keys`, `tag:ci`) agar GitHub Actions bisa menembus jaringan privat VM |
| `VM_SSH_USER`, `VM_TAILSCALE_HOST`, `VM_SSH_PRIVATE_KEY` | Kredensial SSH ke VM ARM melalui IP/MagicDNS Tailscale |
| `GHCR_READ_TOKEN` *(opsional bila repo private)* | Token read `packages` untuk `docker pull` di VM |
| `TURNSTILE_SECRET_KEY` | Hanya di environment `production` (kosong di `staging`) |
| `SUPABASE_SERVICE_ROLE_KEY`, `GEMINI_API_KEY`, `RATE_LIMIT_SALT`, `REVALIDATE_WEBHOOK_SECRET` | Dipakai oleh workflow scraper/revalidate/admin |
| `APP_REVALIDATE_URL` | `https://lamarin.zidworks.my.id/api/internal/revalidate` *(publik HTTPS agar lolos SSRF guard)* |
| `GITHUB_DISPATCH_TOKEN` | Fine-grained PAT (`Actions: Read and write`, `Metadata: Read-only`) |
| `BACKUP_ENCRYPTION_KEY`, `TELEGRAM_BACKUP_BOT_TOKEN`, `TELEGRAM_BACKUP_CHAT_ID`, `TELEGRAM_BACKUP_THREAD_ID` | Enkripsi AES-256 & pengiriman backup database |
| `TELEGRAM_ALERT_BOT_TOKEN`, `TELEGRAM_ALERT_CHAT_ID`, `TELEGRAM_ALERT_THREAD_ID` | Alert runtime error, deploy status, & scraper failure |

### B. Variabel Kritis di VM (`infra/docker/.env`)
Lihat template lengkap di [`infra/docker/.env.example`](../infra/docker/.env.example). Pastikan flag berikut selalu aktif pada container `prod-web` & `staging-web`:
- `TRUST_PROXY_HEADERS=true` & `TRUSTED_PROXY_IP_HEADER=cf-connecting-ip` *(wajib agar `clientIpHash` di non-Vercel production tidak menganggap semua user IP `"unknown"`).*
- `PGSSLMODE=disable` *(atau `?sslmode=disable` di `DATABASE_URL`/`DIRECT_URL` karena koneksi antar-container Docker/Tailscale bersifat internal terenkripsi Tailscale).*
- `REDIS_URL=redis://prod-redis:6379` *(atau `staging-redis:6379`).*
- `SUPABASE_JWKS_JSON` *(opsional tapi disarankan agar verifikasi JWT di `proxy.ts` tidak perlu fetch JWKS eksternal saat cold boot).*
- `OCI_S3_ENDPOINT`, `OCI_S3_ACCESS_KEY_ID`, `OCI_S3_SECRET_KEY` *(Customer Secret Key OCI untuk Storage S3 API bucket `lamarin-prod-files` & `lamarin-staging-files`).*

---

## 4. Provisioning & Runtime Stack (`infra/docker/`)

1. **Menjalankan Docker Compose di Azure VM:**
   ```bash
   sudo mkdir -p /data/lamarin
   cd /data/lamarin/infra/docker
   cp .env.example .env
   chmod 600 .env
   # Isi seluruh variabel di .env (TAILSCALE_IP, CLOUDFLARE_TUNNEL_TOKEN, JWT_SECRET, ANON_KEY, SERVICE_ROLE_KEY, S3 keys, Brevo SMTP, dll.)

   docker compose up -d
   ```
2. **Migrasi Skema & Data Awal:**
   Pastikan stack Compose (`prod-db`, `prod-auth`, `prod-storage`) sudah `healthy` agar schema `auth` dan tabel `storage.buckets` tersedia:
   ```bash
   # Jika DB masih baru/kosong, restore backup Supabase Cloud tanpa --clean:
   DIRECT_URL="postgres://postgres:<PROD_PASSWORD>@<TAILSCALE_IP>:5432/postgres?sslmode=disable" \
   BACKUP_ENCRYPTION_KEY="<PASSPHRASE>" \
     pnpm db:restore -- --file=./backups/lamarin-backup-YYYYMMDD-HHMMSSZ.tar.gz.enc --include-auth

   # Lalu verifikasi Drizzle migrations & strict-security:
   DIRECT_URL="postgres://postgres:<PROD_PASSWORD>@<TAILSCALE_IP>:5432/postgres?sslmode=disable" \
     pnpm db:migrate -- --strict-security
   ```
   Bila bermigrasi dari Supabase Cloud, sinkronkan juga isi kedua bucket (**`cv-files`** dan **`mission-proofs`**) ke storage S3/MinIO aktif.
3. **Monitoring Tambahan (Opsional — Uptime Kuma):**
   - Dapat menjalankan [`infra/docker/monitoring/docker-compose.yml`](../infra/docker/monitoring/docker-compose.yml) untuk Uptime Kuma (`TAILSCALE_IP:3001`) memantau `https://lamarin.zidworks.my.id/api/health`, di samping stack Grafana Alerting utama.

---

## 5. Scraper Hibrida (`schomeserver` + GitHub Actions)

- **GitHub Actions ([`.github/workflows/scrape-jobs.yml`](../.github/workflows/scrape-jobs.yml)):** Menjalankan 6 portal API/HTML (`karirhub`, `kalibrr`, `dealls`, `techinasia`, `pintarnya`, `kitalulus`), `reembed`, `housekeeping`, lalu hit `APP_REVALIDATE_URL`. Runner otomatis tersambung ke Tailscale bila `TAILSCALE_OAUTH_*` terisi agar bisa mengakses `DIRECT_URL` privat.
- **`schomeserver`:** Tetap menjalankan scraper dinamis Playwright (`foundit`, `jobstreet`, `glints`) dan men-trigger harian `scrape-jobs.yml` (`37 6,10,14,18,21 * * *` WIB) serta `backup-db.yml` (`03:47 WIB`). Pastikan `.env` di `schomeserver` mengarah ke `DIRECT_URL` Azure VM via Tailscale (`?sslmode=disable`), `NEXT_PUBLIC_SUPABASE_URL=https://supabase.zidworks.my.id`, dan `APP_REVALIDATE_URL=https://lamarin.zidworks.my.id/api/internal/revalidate`.

---

## 6. Backup Otomatis Database & Restore Drill

Workflow [`.github/workflows/backup-db.yml`](../.github/workflows/backup-db.yml) berjalan harian pukul `03:47 WIB` (trigger `schomeserver`) dengan cadangan `schedule` `04:23 WIB`, mengenkripsi dump PostgreSQL 17 memakai **AES-256-CBC + PBKDF2 (`200,000` iterasi)**, memverifikasi integritas dekripsi + TOC (`pg_restore --list`), lalu mengirimkannya ke **Telegram** (split otomatis `< 45 MiB` per bagian) + **GitHub Artifacts (retensi 14 hari)**.

```bash
# Backup manual lokal
DIRECT_URL="postgres://postgres:<PASSWORD>@<TAILSCALE_IP>:5432/postgres?sslmode=disable" \
BACKUP_ENCRYPTION_KEY="<PASSPHRASE>" \
  pnpm db:backup -- --keep-local=7

# Dry-run verifikasi arsip tanpa mengubah DB
BACKUP_ENCRYPTION_KEY="<PASSPHRASE>" \
  pnpm db:restore -- --file=./backups/lamarin-backup-YYYYMMDD-HHMMSSZ.tar.gz.enc.part000 --dry-run

# Restore ke database lokal / darurat
DIRECT_URL="postgresql://postgres:postgres@localhost:5432/lamarin" \
BACKUP_ENCRYPTION_KEY="<PASSPHRASE>" \
  pnpm db:restore -- --file=./backups/lamarin-backup-YYYYMMDD-HHMMSSZ.tar.gz.enc.part000 --local-compat --include-auth --clean
```

> Gunakan `--clean` hanya saat menimpa database yang tabelnya sudah ada (pada DB kosong baru, hapus `--clean` karena `DROP POLICY IF EXISTS` di PostgreSQL gagal jika tabel belum ada). Untuk restore langsung ke host non-localhost produksi, CLI mewajibkan flag pengaman `--allow-remote --confirm-restore=LAMARIN_RESTORE`.

---

## 7. Promosi Admin, Cutover, & Troubleshooting

1. **Update Eksternal saat Cutover:**
   - **Google Cloud Console:** tambahkan Redirect URI `https://supabase.zidworks.my.id/auth/v1/callback` dan JavaScript Origin `https://lamarin.zidworks.my.id`.
   - **Midtrans Dashboard:** arahkan Payment Notification URL ke `https://lamarin.zidworks.my.id/api/webhooks/midtrans` (Live) / `https://staging.zidworks.my.id/api/webhooks/midtrans` (Sandbox).
   - **Brevo:** pastikan domain sender (`SPF`/`DKIM`/`DMARC`) di Cloudflare DNS sudah terverifikasi.
2. **Promosikan Akun Admin:**
   ```sql
   UPDATE public.profiles
   SET role = 'admin', updated_at = now()
   WHERE email = 'email-admin-anda@contoh.com';
   ```
3. **Checklist Verifikasi E2E Pasca-Deploy:**
   - [ ] `GET https://lamarin.zidworks.my.id/api/health` -> `ok: true`, `db.ok: true`, `redis.ok: true`
   - [ ] Register & verifikasi email via Brevo + Google OAuth + Forgot Password (cek Turnstile muncul hanya di Prod, tidak di Staging)
   - [ ] Upload CV PDF (`cv-files` via OCI Object Storage), AI CV Review, Share Score (`/cv/share`), AI Search (`pgvector`)
   - [ ] Top-up Midtrans Snap + webhook, misi YouTube (`mission-proofs`), dan `/admin/scraper` trigger
   - [ ] Akses Staging `https://staging.zidworks.my.id` terkunci Cloudflare Access, sementara `SUPABASE Studio` hanya bisa dibuka lewat Tailscale (`<TAILSCALE_IP>:54323`)
4. **Troubleshooting Umum:**
   - **Rate limit mengira semua user 1 IP (`unknown`):** Periksa `TRUST_PROXY_HEADERS=true` & `TRUSTED_PROXY_IP_HEADER=cf-connecting-ip` di container web.
   - **Error koneksi SSL Postgres dari Docker/Tailscale:** Pastikan `?sslmode=disable` pada connection string internal atau `PGSSLMODE=disable` (lihat `resolvePgSslOption` di `packages/db/src/client.ts`).
   - **Turnstile gagal / double-verify error:** Login & Register langsung mengirim `captchaToken` ke GoTrue; Next.js tidak memverifikasi token itu lagi. Sebaliknya `/api/auth/forgot-password` memverifikasi token sekali di Next.js dan **tidak** meneruskan token ke GoTrue.
   - **Midtrans webhook kena `403`/challenge di Staging:** Pastikan Bypass Application Cloudflare Zero Trust untuk `staging.zidworks.my.id/api/webhooks/midtrans` aktif dan **Bot Fight Mode** tetap nonaktif.

---

## 8. Telemetry & Observability (Self-Hosted Grafana Stack)

Observability memakai **OpenTelemetry (OTLP/HTTP)** dari `apps/web` yang dikirim ke collector ringan **Grafana Alloy**, lalu diteruskan ke stack self-hosted **Grafana + Tempo + Loki + Prometheus** (dengan `mem_limit` & `cpu_shares: 128` ketat agar prioritas CPU/RAM Production tetap terjaga):

- **Aplikasi (`apps/web/src/instrumentation.ts` + `instrumentation.node.ts`):** Mendaftarkan `NodeSDK` secara kondisional di runtime Node.js hanya saat `OTEL_EXPORTER_OTLP_ENDPOINT` terisi (`onRequestError` Telegram alert tetap aktif terpisah; sampling default Production `0.25`).
- **Jalankan Stack LGTM (`infra/docker/telemetry/`):**
  ```bash
  cd infra/docker/telemetry
  cp .env.example .env
  # Isi TAILSCALE_IP=<TAILSCALE_IP_VM> dan GRAFANA_ADMIN_PASSWORD
  # (Biarkan TELEMETRY_INGEST_BIND_IP=127.0.0.1 jika berjalan di VM yang sama dengan Alloy)
  docker compose up -d
  ```
  Akses Grafana melalui `https://grafana.zidworks.my.id` *(Cloudflare Zero Trust Access)* atau secara privat via Tailscale di `http://<TAILSCALE_IP_VM>:3002` (Prometheus, Loki, dan Tempo beserta korelasi `TraceID` -> logs/metrics serta alert Telegram sudah ter-provision otomatis).
- **Aktifkan Collector Alloy di Azure VM (`infra/docker/.env`):**
  ```dotenv
  COMPOSE_PROFILES=telemetry
  TELEMETRY_TARGET_HOST=127.0.0.1
  OTEL_EXPORTER_OTLP_ENDPOINT=http://host.docker.internal:4318
  ```
  Lalu jalankan `docker compose up -d` untuk menyalakan sidecar `alloy` (`otelcol` OTLP + Docker logs -> Loki + host/container metrics interval `60s` -> Prometheus). Jika LGTM nanti dipindah ke server lain (mis. `schomeserver`), cukup ubah `TELEMETRY_TARGET_HOST` ke Tailscale IP tujuan.

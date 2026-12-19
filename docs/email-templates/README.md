# Brand Logo Kit & Template Email — Latih Karir

Seluruh aset logo dan template email resmi **Latih Karir** mengikuti sistem visual **Crimson Editorial & Obsidian** (`#C50000`, `#E70000`, `#141414`, `#FFF5F4`) dengan tipografi **Plus Jakarta Sans** dan kompatibilitas penuh Gmail, Outlook, serta Apple Mail.

---

## 1. Daftar Aset Logo & Ikon (`apps/web/public/`)

### Favicon & App Icons (Otomatis Terpasang di `layout.tsx`)
| File | Ukuran / Format | Kegunaan |
|---|---|---|
| `apps/web/public/icon.svg` | Vector SVG | Favicon modern (Chrome, Firefox, Edge, Safari) |
| `apps/web/public/favicon.ico` | Multi-size ICO | Fallback tab browser & bookmark lama |
| `apps/web/public/apple-touch-icon.png` | PNG `180×180` | Ikon Home Screen iOS / iPadOS |
| `apps/web/public/icon-192.png` | PNG `192×192` | PWA & Android launcher |
| `apps/web/public/icon-512.png` | PNG `512×512` | PWA splash / store listing |
| `apps/web/public/site.webmanifest` | Web App Manifest | Metadata aplikasi (`short_name: "Latih Karir"`, `theme_color: #C50000`) |

### Brand Kit Latih Karir (`apps/web/public/brand/lk/` & `apps/web/public/brand/lk-png/`)
| File | Format / Ukuran | Kegunaan |
|---|---|---|
| `brand/lk/lk-icon-primary.svg` | Vector SVG | Ikon utama Latih Karir (merah & putih) |
| `brand/lk/lk-icon-borderless.svg` | Vector SVG | Monogram LK tanpa frame untuk badge putih navbar |
| `brand/lk-png/lk-logo-navbar-dark-2000.png` | PNG transparan `2000×520` (`28KB`) | Header email Obsidian-Crimson (`width="160" height="42"`) |
| `brand/lk-png/lk-logo-navbar-light-2000.png` | PNG transparan `2000×520` (`30KB`) | Header email / dokumen berlatar putih |
| `brand/lk-png/lk-logo-horizontal-dark-2400.png` | PNG transparan `2400px` | Deck presentasi, banner gelap |
| `brand/lk-png/lk-logo-horizontal-light-2400.png` | PNG transparan `2400px` | Deck presentasi, dokumen cetak terang |
| `brand/lk-png/latihkarir-share-card-hd-1200.png` | PNG `1200px` | OpenGraph & preview tautan sosial |

---

## 2. Pemasangan Template Email di Supabase Auth

Buka **Supabase Dashboard → Authentication → Emails** lalu tempel isi file berikut (pastikan `apps/web/public/brand/lk-png/` sudah ter-deploy agar `{{ .SiteURL }}/brand/lk-png/lk-logo-navbar-dark-2000.png` dapat dimuat oleh Gmail/Outlook/Apple Mail):

| Template Supabase | Subject Disarankan | File HTML |
|---|---|---|
| **Confirm sign up** | `Konfirmasi Email Akun Latih Karir Kamu` | [`confirm-signup.html`](./confirm-signup.html) |
| **Reset password** | `Atur Ulang Kata Sandi Akun Latih Karir` | [`reset-password.html`](./reset-password.html) |
| **Change email address** | `Konfirmasi Perubahan Email Akun Latih Karir` | [`change-email.html`](./change-email.html) |

> **Catatan kompatibilitas email client & tautan verifikasi:** Email client seperti Gmail & Outlook memblokir SVG inline maupun eksternal. Karena itu semua template di folder ini menggunakan raster PNG retina **`{{ .SiteURL }}/brand/lk-png/lk-logo-navbar-dark-2000.png`** (dirender `160×42px`, `28KB`) dengan atribut `alt="Latih Karir"` kontras tinggi sebagai fallback bila gambar dimatikan. Template `confirm-signup.html` dan `reset-password.html` memakai `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}` agar tautan aman dibuka lintas perangkat, sedangkan `change-email.html` memakai `{{ .ConfirmationURL }}` bawaan Supabase Auth.

---

## 3. Snippet Cepat untuk Email Lain / Signature

**Pada header gelap Obsidian-Crimson (`#141414 → #6B0000`):**
```html
<img
  src="https://latihkarir.id/brand/lk-png/lk-logo-navbar-dark-2000.png"
  alt="Latih Karir"
  width="160"
  height="42"
  style="display:block;border:0;width:160px;height:42px;"
/>
```

**Pada header putih / terang (`#FFFFFF`):**
```html
<img
  src="https://latihkarir.id/brand/lk-png/lk-logo-navbar-light-2000.png"
  alt="Latih Karir"
  width="160"
  height="42"
  style="display:block;border:0;width:160px;height:42px;"
/>
```

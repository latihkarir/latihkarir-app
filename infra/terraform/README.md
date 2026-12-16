# LamarIn — Terraform Infrastructure (`ap-singapore-1` Always Free + Cloudflare)

Provisioning IaC untuk arsitektur **$0/bulan** LamarIn sesuai `OCI-Always-Free-Deployment-Plan.md`:

- **OCI VCN + Subnet + Security List**: Port `80`, `443`, `5432` **ditutup** dari `0.0.0.0/0`. Traffic web publik masuk hanya lewat **Cloudflare Tunnel (`cloudflared`)**; admin/DB/Studio via **Tailscale** atau **OCI Bastion**.
- **OCI Object Storage**: Bucket privat `lamarin-prod-files` dan `lamarin-staging-files`.
- **OCI Compute (200 GB Always Free Pool)**:
  - `VM.Standard.A1.Flex` (`2 OCPU`, `12 GB RAM`, `153 GB` boot volume, Ubuntu 24.04 Minimal `aarch64`): Docker + log rotation (`10m` x `3`), swap `4 GB`, `fail2ban`, `iptables` OCI, Tailscale, & `cloudflared`.
  - `VM.Standard.E2.1.Micro` #1 (`47 GB` default boot volume, Ubuntu 24.04 Minimal `x86_64`): Docker, swap `2 GB`, `fail2ban`, Tailscale (node Uptime Kuma di Fase 2).
- **OCI Monitoring & Notifications**: Alarm CPU tinggi (`>85%`), VM down (`absent(15m)`), & kuota Object Storage (`>16 GiB`).
- **Cloudflare**: SSL `Full (Strict)`, TLS min `1.2`, Tunnel + ingress 4 subdomain, proxied CNAME, & Cloudflare Zero Trust Access pada `staging.<domain>` dengan bypass rule `/api/webhooks/midtrans` & `/api/internal/revalidate`.

## Prasyarat Owner (Human-in-the-Loop)

1. **Terraform >= 1.8.0** terpasang lokal.
2. **OCI API Key** (`~/.oci/config` profil `DEFAULT` dengan permission `0600` pada key PEM) + catat **Tenancy OCID** & **Compartment OCID**.
3. **Cloudflare Free**:
   - Domain `.my.id` aktif di Cloudflare (nameserver sudah pointing ke Cloudflare).
   - **Cloudflare API Token** (Custom Token dengan permission: `Zone:Zone Settings:Edit`, `Zone:DNS:Edit`, `Account:Cloudflare Tunnel:Edit`, `Account:Access: Apps and Policies:Edit`).
   - Catat **Account ID** & **Zone ID**.
4. **SSH Public Key** (`~/.ssh/*.pub`) & opsional **Tailscale Auth Key** (`tskey-auth-...`).

## Cara Menjalankan

```bash
cd infra/terraform
cp terraform.tfvars.example terraform.tfvars
# Isi terraform.tfvars (file ini ter-ignore oleh .gitignore)

terraform init
terraform plan

# Jika langsung apply:
terraform apply

# Atau jika ap-singapore-1 terkena "Out of host capacity" pada ARM:
chmod +x retry-arm-apply.sh
./retry-arm-apply.sh
```

-- Allow both new Latih Karir (LKR-) and legacy LamarIn (LMR-) referral codes
-- so existing distributed referral links keep working and rollbacks stay safe.
ALTER TABLE public.credit_wallets
  DROP CONSTRAINT IF EXISTS chk_credit_wallets_referral_code;

ALTER TABLE public.credit_wallets
  ADD CONSTRAINT chk_credit_wallets_referral_code
  CHECK (referral_code ~ '^(LKR|LMR)-[A-Z0-9]{6,10}$');

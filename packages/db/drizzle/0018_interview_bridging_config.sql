-- Add flexible JSON config column on ai_feature_configs so interview bridging phrases
-- (and future per-feature AI tuning) can be managed directly in Postgres / Web Admin
-- without env vars or redeploys.

ALTER TABLE public.ai_feature_configs
  ADD COLUMN IF NOT EXISTS config_json jsonb;

\set pgpass `echo "$POSTGRES_PASSWORD"`

ALTER USER authenticator WITH PASSWORD :'pgpass';
ALTER USER supabase_auth_admin WITH PASSWORD :'pgpass';
ALTER USER supabase_storage_admin WITH PASSWORD :'pgpass';

SELECT set_config('app.init_pgpass', :'pgpass', false);
DO $$
DECLARE
  r text;
  pw text := current_setting('app.init_pgpass');
BEGIN
  FOREACH r IN ARRAY ARRAY['pgbouncer', 'supabase_functions_admin', 'supabase_read_only_user'] LOOP
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = r) THEN
      EXECUTE format('ALTER USER %I WITH PASSWORD %L', r, pw);
    END IF;
  END LOOP;
END $$;

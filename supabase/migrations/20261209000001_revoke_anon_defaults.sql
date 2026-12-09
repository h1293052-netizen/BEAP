-- Supabase's default privileges grant every new table, sequence and function
-- in public to anon (and functions to PUBLIC). Earlier migrations revoked
-- those grants object by object; this closes the default so an object added
-- later is never reachable by anon unless a migration grants it explicitly.
-- authenticated and service_role keep their default grants; every browser
-- procedure still grants EXECUTE to authenticated explicitly.

-- The role that runs our migrations (owner of every object in public and app).
alter default privileges for role postgres in schema public revoke all on tables from anon;
alter default privileges for role postgres in schema public revoke all on sequences from anon;
alter default privileges for role postgres in schema public revoke all on functions from anon;
-- PostgreSQL's built-in default grants EXECUTE on new functions to PUBLIC; that
-- default is global (not per schema), so it is revoked globally.
alter default privileges for role postgres revoke execute on functions from public;

-- supabase_admin also has default grants to anon in public. Only a member of
-- supabase_admin may change them; the migration role normally is not, in
-- which case this is skipped (objects created by supabase_admin are platform
-- objects, not ours).
do $$
begin
  if pg_has_role(current_user, 'supabase_admin', 'MEMBER') then
    execute 'alter default privileges for role supabase_admin in schema public revoke all on tables from anon';
    execute 'alter default privileges for role supabase_admin in schema public revoke all on sequences from anon';
    execute 'alter default privileges for role supabase_admin in schema public revoke all on functions from anon';
    execute 'alter default privileges for role supabase_admin revoke execute on functions from public';
  else
    raise notice 'skipping supabase_admin default privileges: % is not a member', current_user;
  end if;
end
$$;

-- Existing objects: nothing in public or app is executable by anon or PUBLIC.
revoke execute on all functions in schema public from anon, public;
revoke execute on all functions in schema app from anon, public;
revoke all on all tables in schema public from anon;
revoke all on all sequences in schema public from anon;

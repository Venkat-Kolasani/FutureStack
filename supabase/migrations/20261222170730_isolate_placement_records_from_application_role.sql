-- Keep the private placement archive outside the permissions of the application
-- backend. The public tracker reads only the aggregate content in source control.
-- Authorized database administrators continue to reconcile results using the
-- dashboard or an administrator connection; public workspace permissions are unchanged.
revoke all privileges on schema placement_private from service_role;
revoke all privileges on all tables in schema placement_private from service_role;
revoke all privileges on all sequences in schema placement_private from service_role;
revoke all privileges on all functions in schema placement_private from service_role;

alter default privileges for role postgres in schema placement_private revoke all on tables from service_role;
alter default privileges for role postgres in schema placement_private revoke all on sequences from service_role;
alter default privileges for role postgres in schema placement_private revoke all on functions from service_role;

-- Fail closed if any application role still has access.
do $verify$
declare
  app_role text;
begin
  foreach app_role in array array['anon', 'authenticated', 'service_role'] loop
    if has_schema_privilege(app_role, 'placement_private', 'USAGE')
      or has_schema_privilege(app_role, 'placement_private', 'CREATE')
      or exists (
        select 1 from pg_class c
        where c.relnamespace = 'placement_private'::regnamespace
          and c.relkind in ('r', 'p', 'v', 'm', 'f')
          and (
            has_table_privilege(app_role, c.oid, 'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER')
            or has_any_column_privilege(app_role, c.oid, 'SELECT,INSERT,UPDATE,REFERENCES')
          )
      )
      or exists (
        select 1 from pg_class c
        where c.relnamespace = 'placement_private'::regnamespace and c.relkind = 'S'
          and has_sequence_privilege(app_role, c.oid, 'USAGE,SELECT,UPDATE')
      )
      or exists (
        select 1 from pg_proc p
        where p.pronamespace = 'placement_private'::regnamespace
          and has_function_privilege(app_role, p.oid, 'EXECUTE')
      )
    then
      raise exception 'Application role % still has private placement privileges', app_role;
    end if;
  end loop;
end $verify$;

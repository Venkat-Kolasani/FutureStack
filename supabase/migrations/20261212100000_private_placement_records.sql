-- Private SRM AP 2027 placement records reconciled from the placement cell's result emails.
-- The public tracker reads static, name-free counts from src/content/placements.ts; nothing in the app reads
-- this schema. The schema is not exposed through the Data API, browser roles have no grants, and RLS is
-- enabled without policies, so rows are readable only from the Supabase dashboard or with the service role.

create schema if not exists placement_private;

revoke all on schema placement_private from public, anon, authenticated;
grant usage on schema placement_private to service_role;

create table if not exists placement_private.companies (
  id smallint generated always as identity primary key,
  name text not null unique,
  website text,
  public_group text not null,
  public_selection_count integer not null check (public_selection_count >= 0),
  provisional boolean not null default false,
  off_campus boolean not null default false,
  public_note text
);

create table if not exists placement_private.students (
  reg_no text primary key check (reg_no ~ '^AP[0-9]{11}$'),
  name text not null check (length(trim(name)) > 0)
);

create table if not exists placement_private.selections (
  id bigint generated always as identity primary key,
  reg_no text not null references placement_private.students (reg_no) on delete cascade,
  company_id smallint not null references placement_private.companies (id) on delete restrict,
  company_name_in_email text not null,
  name_as_announced text not null,
  result_type text not null,
  announced_on date not null,
  role text,
  package_text text not null,
  ctc_min_lpa numeric(6, 2),
  ctc_max_lpa numeric(6, 2),
  stipend_min_inr_per_month integer,
  stipend_max_inr_per_month integer,
  offer_kind text not null check (offer_kind in ('full_time', 'summer_internship', 'internship_only', 'ppo')),
  counted_in_public_totals boolean not null,
  note text,
  check (ctc_max_lpa >= ctc_min_lpa),
  check (stipend_max_inr_per_month >= stipend_min_inr_per_month),
  unique nulls not distinct (reg_no, company_name_in_email, result_type, role, package_text)
);

create index if not exists selections_company_id_idx on placement_private.selections (company_id);

-- One row per student: every company with a non-provisional result, plus provisional (HCL) membership.
create or replace view placement_private.student_offers with (security_invoker = true) as
select
  st.reg_no,
  st.name,
  count(distinct c.id) filter (where not c.provisional) as company_count,
  array_agg(distinct c.name order by c.name) filter (where not c.provisional) as companies,
  bool_or(c.name = 'TCS') as in_tcs,
  bool_or(c.provisional) as on_provisional_list
from placement_private.students st
join placement_private.selections se on se.reg_no = st.reg_no
join placement_private.companies c on c.id = se.company_id
group by st.reg_no, st.name;

-- The aggregate overlap figures published on the tracker.
create or replace view placement_private.overlap_summary with (security_invoker = true) as
select
  count(*) filter (where company_count >= 2) as multiple_companies,
  count(*) filter (where in_tcs and company_count >= 2) as tcs_and_other,
  count(*) filter (where on_provisional_list and company_count >= 1) as provisional_and_other
from placement_private.student_offers;

alter table placement_private.companies enable row level security;
alter table placement_private.students enable row level security;
alter table placement_private.selections enable row level security;

revoke all on all tables in schema placement_private from public, anon, authenticated;
grant select, insert, update, delete on all tables in schema placement_private to service_role;
grant usage, select on all sequences in schema placement_private to service_role;
alter default privileges in schema placement_private revoke all on tables from public, anon, authenticated;
alter default privileges in schema placement_private revoke all on sequences from public, anon, authenticated;
alter default privileges in schema placement_private revoke all on functions from public, anon, authenticated;

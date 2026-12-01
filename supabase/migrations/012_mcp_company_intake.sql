alter type public.company_status add value if not exists 'pending';

alter table public.companies
  add column if not exists normalized_domain text,
  add column if not exists mcp_roles text[] not null default '{}',
  add column if not exists created_by text;

create unique index if not exists companies_normalized_domain_unique
  on public.companies (normalized_domain)
  where normalized_domain is not null;

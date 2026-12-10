-- v60 (applied): Telegram bot needs server role access to look up the patient token
grant select, update on public.patients to service_role;
grant select on public.organizations to service_role;

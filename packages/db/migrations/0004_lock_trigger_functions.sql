-- Trigger functions must never be callable through the REST API.
revoke execute on function public.applications_before_write() from public, anon, authenticated;
revoke execute on function public.transcripts_before_write() from public, anon, authenticated;
revoke execute on function public.set_updated_at() from public, anon, authenticated;

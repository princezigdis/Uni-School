-- Pay first, then complete the form: a paid application waits in 'form_pending' until the applicant submits it.
alter table public.applications drop constraint applications_status_check;
alter table public.applications add constraint applications_status_check
  check (status in ('draft','awaiting_payment','form_pending','submitted','under_review','action_required','verified','admitted','rejected'));

drop policy "applicant_update_own_editable_apps" on public.applications;
create policy "applicant_update_own_editable_apps" on public.applications for update to authenticated
  using ((select auth.uid()) = user_id
         and (status in ('draft','awaiting_payment','form_pending','action_required') or edit_unlocked = true))
  with check ((select auth.uid()) = user_id);

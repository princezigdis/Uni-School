revoke execute on function public.rls_auto_enable() from public, anon, authenticated;
create index if not exists idx_audit_logs_admin_id on public.audit_logs(admin_id);
create index if not exists idx_payments_fee_item_id on public.payments(fee_item_id);
create index if not exists idx_payments_for_payment_id on public.payments(for_payment_id);
create index if not exists idx_programs_fee_item_id on public.programs(fee_item_id);

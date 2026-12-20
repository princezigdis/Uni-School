import 'server-only';
import { trackingUrl } from '@unigate/shared';
import { createAdminClient } from './supabase/admin';

const mask = (s: string | null | undefined) => (s ? `${s.trim()[0]?.toUpperCase() ?? ''}${'*'.repeat(Math.max(2, Math.min(6, s.trim().length - 1)))}` : '');

export interface PublicRecord {
  kind: 'application' | 'record' | 'payment';
  ref: string; status: string; title: string; holder: string; paid: boolean;
  date: string; courier?: string | null; tracking_number?: string | null; tracking_url?: string | null;
  amount_kobo?: number; has_pdf?: boolean;
}

/** Safe, minimal public view of an application, records request or payment. Never returns contact details. */
export async function lookupPublic(refRaw: string, surname?: string): Promise<PublicRecord | null> {
  const ref = refRaw.trim().toUpperCase();
  const admin = createAdminClient();
  if (ref.startsWith('APP-')) {
    const { data } = await admin.from('applications').select('ref_number,status,payment_status,submitted_at,created_at,surname_norm,form_data,program:programs(title)').eq('ref_number', ref).maybeSingle();
    if (!data) return null;
    if (surname !== undefined && data.surname_norm !== surname.trim().toLowerCase()) return null;
    return { kind: 'application', ref: data.ref_number, status: data.status, title: (data as any).program?.title ?? 'Application',
      holder: `${mask(data.form_data?.first_name)} ${mask(data.form_data?.surname)}`.trim(), paid: data.payment_status === 'paid', date: data.submitted_at ?? data.created_at };
  }
  if (ref.startsWith('REC-')) {
    const { data } = await admin.from('transcript_requests').select('ref_number,status,payment_status,created_at,surname_norm,full_name,service_code,courier,tracking_number,generated_pdf_path').eq('ref_number', ref).maybeSingle();
    if (!data) return null;
    if (surname !== undefined && data.surname_norm !== surname.trim().toLowerCase()) return null;
    return { kind: 'record', ref: data.ref_number, status: data.status, title: data.service_code.replace(/_/g, ' '),
      holder: data.full_name.split(' ').map(mask).join(' '), paid: data.payment_status === 'paid', date: data.created_at,
      courier: data.courier, tracking_number: data.tracking_number, tracking_url: trackingUrl(data.courier, data.tracking_number), has_pdf: !!data.generated_pdf_path };
  }
  if (ref.startsWith('PAY-') && surname === undefined) {
    const { data } = await admin.from('payments').select('reference,status,amount_kobo,paid_at,created_at,entity_type').eq('reference', ref).maybeSingle();
    if (!data) return null;
    return { kind: 'payment', ref: data.reference, status: data.status, title: `${data.entity_type} payment`, holder: '', paid: data.status === 'success', date: data.paid_at ?? data.created_at, amount_kobo: data.amount_kobo };
  }
  return null;
}

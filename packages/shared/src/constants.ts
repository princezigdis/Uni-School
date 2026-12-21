import type { Category, Role } from './types';

export const GRADES = ['A1', 'B2', 'B3', 'C4', 'C5', 'C6', 'D7', 'E8', 'F9'] as const;

export const CATEGORY_LABELS: Record<Category, string> = {
  UTME: 'Undergraduate (UTME)',
  DE: 'Undergraduate (Direct Entry)',
  PG_PGD: 'Postgraduate (Diploma)',
  PG_MSC: 'Postgraduate (Academic Masters)',
  PG_PRO: 'Postgraduate (Professional Masters)',
  PG_PHD: 'Postgraduate (M.Phil./Ph.D.)',
  ICE: 'Institute of Continuing Education (ICE)',
  DLI: 'Distance Learning Institute (DLI)',
  JUPEB: 'School of Foundation Studies (JUPEB)',
  CERT: 'Certificate & Short Courses',
  HRDC: 'Human Resources Development Centre (HRDC)',
  IMS: 'Institute of Maritime Studies (IMS)',
  ULBS: 'University of Lagos Business School',
};

export const CATEGORY_ORDER = Object.keys(CATEGORY_LABELS) as Category[];

/** Application types as the applicant sees them on the Start page. One type can cover several programme categories. */
export const APPLICATION_TYPES: { value: string; label: string; categories: Category[] }[] = [
  { value: 'UTME', label: 'Undergraduate (UTME)', categories: ['UTME'] },
  { value: 'DE', label: 'Undergraduate (Direct Entry)', categories: ['DE'] },
  { value: 'PG', label: 'Postgraduate', categories: ['PG_PGD', 'PG_MSC', 'PG_PRO'] },
  { value: 'PG_PHD', label: 'Postgraduate (M.Phil./Ph.D.)', categories: ['PG_PHD'] },
  { value: 'ULBS', label: 'University of Lagos Business School', categories: ['ULBS'] },
  { value: 'ICE', label: 'Institute of Continuing Education (ICE)', categories: ['ICE'] },
  { value: 'DLI', label: 'Distance Learning Institute (DLI)', categories: ['DLI'] },
  { value: 'JUPEB', label: 'School of Foundation Studies (JUPEB)', categories: ['JUPEB'] },
  { value: 'HRDC', label: 'Human Resources Development Centre (HRDC)', categories: ['HRDC'] },
  { value: 'IMS', label: 'Institute of Maritime Studies (IMS)', categories: ['IMS'] },
  { value: 'CERT', label: 'Certificate & Short Courses', categories: ['CERT'] },
];

export const APPLICATION_STATUSES = [
  'draft', 'awaiting_payment', 'form_pending', 'submitted', 'under_review', 'action_required', 'verified', 'admitted', 'rejected',
] as const;
export type ApplicationStatus = (typeof APPLICATION_STATUSES)[number];

export const APPLICATION_STATUS_LABEL: Record<string, string> = {
  draft: 'Draft', awaiting_payment: 'Awaiting payment', form_pending: 'Paid: complete your form', submitted: 'Submitted',
  under_review: 'Under review', action_required: 'Action required', verified: 'Verified',
  admitted: 'Admitted', rejected: 'Not successful',
};

export const PIPELINE = ['draft', 'awaiting_payment', 'form_pending', 'submitted', 'under_review', 'verified', 'admitted'] as const;

export const RECORD_STATUSES = [
  'awaiting_payment', 'paid', 'verifying', 'preparing', 'signed', 'dispatched', 'delivered', 'rejected',
] as const;
export const RECORD_STATUS_LABEL: Record<string, string> = {
  awaiting_payment: 'Awaiting payment', paid: 'Paid', verifying: 'Verifying records', preparing: 'Preparing',
  signed: 'Signed', dispatched: 'Dispatched', delivered: 'Delivered', rejected: 'Rejected',
};
export const RECORD_PIPELINE = ['awaiting_payment', 'paid', 'verifying', 'preparing', 'signed', 'dispatched', 'delivered'] as const;

export type BadgeTone = 'neutral' | 'info' | 'success' | 'warning' | 'danger';
export function statusTone(status: string): BadgeTone {
  switch (status) {
    case 'verified': case 'admitted': case 'delivered': case 'paid': case 'success': case 'approved': return 'success';
    case 'action_required': case 'awaiting_payment': case 'form_pending': case 'pending': case 'under_review': case 'verifying': case 'flagged': return 'warning';
    case 'rejected': case 'failed': case 'reversed': return 'danger';
    case 'submitted': case 'preparing': case 'signed': case 'dispatched': return 'info';
    default: return 'neutral';
  }
}

export const COURIERS = ['NIPOST', 'RedStar', 'DHL', 'UPS', 'FedEx', 'Other'] as const;
export function trackingUrl(courier: string | null | undefined, num: string | null | undefined): string | null {
  if (!num) return null;
  const n = encodeURIComponent(num);
  switch ((courier ?? '').toLowerCase()) {
    case 'dhl': return `https://www.dhl.com/global-en/home/tracking.html?tracking-id=${n}`;
    case 'ups': return `https://www.ups.com/track?tracknum=${n}`;
    case 'fedex': return `https://www.fedex.com/fedextrack/?trknbr=${n}`;
    case 'nipost': return `https://www.nipost.gov.ng/track?code=${n}`;
    default: return null;
  }
}

export interface RecordService {
  code: string;
  name: string;
  description: string;
  /** Fee code, or a map from delivery method to fee code. */
  fee: string | Record<string, string>;
  delivery: { value: string; label: string; needsAddress?: boolean; needsEmail?: boolean }[];
  uploads: { key: string; label: string; required: boolean }[];
  perUnit?: boolean;
}

const COURIER_DELIVERY = [
  { value: 'nipost', label: 'NIPOST', needsAddress: true },
  { value: 'redstar', label: 'RedStar', needsAddress: true },
  { value: 'dhl', label: 'DHL', needsAddress: true },
];

export const RECORD_SERVICES: RecordService[] = [
  {
    code: 'TRANS_STUDENT', name: 'Student Copy Transcript', fee: 'FEE_TRANS_STUDENT',
    description: 'Electronic PDF you can download with your reference number once it is signed.',
    delivery: [{ value: 'email', label: 'Electronic PDF (download)' }],
    uploads: [{ key: 'graduation_proof', label: 'Graduation or matriculation proof', required: true }],
  },
  {
    code: 'TRANS_OFF_NG', name: 'Official Transcript (Nigeria)', fee: 'FEE_TRANS_OFFICIAL_NG',
    description: 'Sealed official transcript sent to an institution in Nigeria.',
    delivery: [{ value: 'email', label: 'Email to institution', needsEmail: true }, ...COURIER_DELIVERY.slice(0, 2), { value: 'pickup', label: 'Pickup' }],
    uploads: [{ key: 'destination_letter', label: 'Destination letter', required: false }],
  },
  {
    code: 'TRANS_OFF_INTL', name: 'Official Transcript (International)', fee: 'FEE_TRANS_OFFICIAL_INTL',
    description: 'Official transcript sent abroad by courier or electronically.',
    delivery: [{ value: 'email', label: 'Electronic to institution', needsEmail: true },
      { value: 'dhl', label: 'DHL', needsAddress: true }, { value: 'ups', label: 'UPS', needsAddress: true }, { value: 'fedex', label: 'FedEx', needsAddress: true }],
    uploads: [{ key: 'evaluation_form', label: 'WES / evaluation form', required: false }],
  },
  {
    code: 'DEG_CERT', name: 'Degree Certificate Request', fee: 'FEE_CERT',
    description: 'Collect your degree certificate in person or through an authorised representative.',
    delivery: [{ value: 'pickup', label: 'Pickup in person / representative' }],
    uploads: [{ key: 'clearance_form', label: 'Clearance form', required: true }, { key: 'id_card', label: 'ID card', required: true }],
  },
  {
    code: 'STMT_RESULT', name: 'Statement of Result', fee: 'FEE_SOR',
    description: 'Official statement of your academic results.',
    delivery: [{ value: 'pickup', label: 'Pickup' }, { value: 'email', label: 'Email', needsEmail: true }, ...COURIER_DELIVERY.slice(0, 2)],
    uploads: [{ key: 'student_id', label: 'Student ID or clearance', required: true }],
  },
  {
    code: 'ENG_MEDIUM', name: 'English as Medium of Instruction', fee: 'FEE_ENG_PROF',
    description: 'Letter confirming that your programme was taught in English.',
    delivery: [{ value: 'email', label: 'Electronic PDF', needsEmail: true }, { value: 'pickup', label: 'Physical copy (pickup)' }],
    uploads: [{ key: 'degree_cert', label: 'Degree certificate or result', required: true }],
  },
  {
    code: 'REC_VERIFY', name: 'Credential / Records Verification', fee: 'FEE_VERIFY',
    description: 'We verify your credentials to an employer or institution.',
    delivery: [{ value: 'email', label: 'Email to verifying body', needsEmail: true }],
    uploads: [{ key: 'authorization_letter', label: 'Authorisation letter', required: true }],
  },
  {
    code: 'CTC_DOC', name: 'Certified True Copy (CTC)', fee: 'FEE_CTC', perUnit: true,
    description: 'Certified copies of your academic documents. Priced per document.',
    delivery: [{ value: 'pickup', label: 'Pickup' }, ...COURIER_DELIVERY.slice(0, 2)],
    uploads: [{ key: 'original_scan', label: 'Scan of the original document', required: true }],
  },
  {
    code: 'LOSS_CERT', name: 'Letter in Lieu of Loss of Certificate', fee: 'FEE_LOSS_CERT',
    description: 'Official letter when your certificate is lost or destroyed.',
    delivery: [{ value: 'pickup', label: 'Pickup' }, ...COURIER_DELIVERY.slice(0, 2)],
    uploads: [{ key: 'affidavit', label: 'Sworn affidavit', required: true }, { key: 'police_report', label: 'Police report', required: true }],
  },
];

export function feeCodeForService(service: RecordService, delivery: string): string {
  return typeof service.fee === 'string' ? service.fee : service.fee[delivery] ?? Object.values(service.fee)[0]!;
}

// ---- Roles & permissions --------------------------------------------------
export type Area = 'branding' | 'fees' | 'forms' | 'applications' | 'records' | 'payments' | 'staff' | 'logs';
export type Access = 'none' | 'read' | 'write';

const R = 'read' as const, W = 'write' as const, N = 'none' as const;
export const ROLE_MATRIX: Record<Role, Record<Area, Access>> = {
  super_admin:        { branding: W, fees: W, forms: W, applications: W, records: W, payments: W, staff: W, logs: W },
  admissions_officer: { branding: R, fees: R, forms: R, applications: W, records: R, payments: R, staff: N, logs: N },
  records_officer:    { branding: R, fees: R, forms: R, applications: N, records: W, payments: R, staff: N, logs: N },
  finance:            { branding: R, fees: W, forms: R, applications: R, records: R, payments: W, staff: R, logs: R },
  auditor:            { branding: R, fees: R, forms: R, applications: R, records: R, payments: R, staff: R, logs: R },
};
export function can(role: Role, area: Area, need: 'read' | 'write' = 'read'): boolean {
  const a = ROLE_MATRIX[role]?.[area] ?? 'none';
  return need === 'read' ? a !== 'none' : a === 'write';
}
export const ROLE_LABEL: Record<Role, string> = {
  super_admin: 'Super admin', admissions_officer: 'Admissions officer', records_officer: 'Records officer',
  finance: 'Finance', auditor: 'Auditor',
};

export const OLEVEL_SUBJECTS = [
  'English Language', 'Mathematics', 'Further Mathematics', 'Physics', 'Chemistry', 'Biology', 'Economics', 'Government',
  'Literature in English', 'Christian Religious Studies', 'Islamic Studies', 'Geography', 'History', 'Agricultural Science',
  'Commerce', 'Financial Accounting', 'Civic Education', 'Computer Studies', 'Data Processing', 'Technical Drawing',
  'Food and Nutrition', 'Marketing', 'Business Studies', 'Fine Art', 'Music', 'French', 'Yoruba', 'Igbo', 'Hausa',
] as const;

export const DEGREE_CLASSES = ['First Class', 'Second Class Upper', 'Second Class Lower', 'Third Class', 'Pass', 'HND Distinction', 'HND Upper Credit', 'HND Lower Credit'] as const;
export const DE_QUALIFICATIONS = ["A'Level", 'JUPEB', 'OND', 'HND', 'NCE', 'RN/RM'] as const;
export const AWARD_CLASSES = ['Distinction', 'Upper Credit', 'Lower Credit', 'Pass'] as const;

/** HRDC applicants must also hand in photocopies at the secretariat. Other application types have no physical copies. */
export const PHYSICAL_COPIES = {
  weeks: 6,
  items: ['2 photocopies of your Birth Certificate', '2 photocopies of your Academic Credentials', '2 photocopies of your Payment Reference Number printout (your application slip shows it)'],
} as const;
export const physicalCopiesFor = (category: string) => (category === 'HRDC' ? PHYSICAL_COPIES : null);

export type Category =
  | 'UTME' | 'DE' | 'PG_PGD' | 'PG_MSC' | 'PG_PRO' | 'PG_PHD'
  | 'ICE' | 'DLI' | 'JUPEB' | 'CERT' | 'HRDC' | 'IMS' | 'ULBS';

export type FieldType =
  | 'text' | 'textarea' | 'number' | 'date' | 'select'
  | 'radio' | 'checkbox' | 'file' | 'repeater';

export interface FieldValidation {
  minLength?: number; maxLength?: number; pattern?: string;
  min?: number; max?: number; step?: number;
  minDate?: string; maxDate?: string;
  minRows?: number; maxRows?: number;
  allowedMime?: string[]; maxSizeMB?: number;
}

export interface FormField {
  field_key: string;
  label: string;
  type: FieldType;
  required?: boolean;
  placeholder?: string;
  help?: string;
  options?: string[];
  validation?: FieldValidation;
  fields?: FormField[];
  /** Show this field only when another field has a given value. */
  show_if?: { field: string; equals: unknown };
}

export interface FormStep { step_number: number; title: string; fields: FormField[] }
export interface FormSchema { steps: FormStep[] }

export interface UploadedFileRef { path: string; name: string; size: number; mime: string; doc_id?: string }

export interface SiteSettings {
  site_name: string; short_name: string; tagline: string | null;
  hero_title: string | null; hero_subtitle: string | null; footer_text: string | null;
  logo_light_url: string | null; logo_dark_url: string | null; favicon_url: string | null; hero_banner_url: string | null;
  primary_color: string | null; accent_color: string | null;
  font_heading: string | null; font_body: string | null;
  support_email: string | null; support_phone: string | null; whatsapp_number: string | null;
  social_links: Record<string, string> | null;
  maintenance_mode: boolean | null; maintenance_message: string | null;
}

export interface ProgramRow {
  id: string; code: string; slug: string; title: string; category: Category;
  faculty: string; department: string; study_modes: string[]; session_label: string;
  fee_item_id: string | null; requirements_json: Record<string, any>;
  quota: number | null; opens_at: string | null; closes_at: string | null; is_active: boolean;
}

export type Role = 'super_admin' | 'admissions_officer' | 'records_officer' | 'finance' | 'auditor';

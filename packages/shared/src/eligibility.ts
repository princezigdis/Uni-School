import type { Category } from './types';

export type Verdict = 'green' | 'amber' | 'red';
export interface Reason { level: 'ok' | 'warn' | 'fail'; text: string }
export interface EligibilityResult { verdict: Verdict; reasons: Reason[] }

export interface EligibilityInput {
  utme_score?: number;
  /** One array per O'Level sitting. */
  olevel?: { subject: string; grade: string }[][];
  qualification_type?: string;
  class_of_award?: string;
  degree_class?: string;
  cgpa?: number;
  cgpa_scale?: number;
  work_experience_years?: number;
}

const GRADE_RANK: Record<string, number> = { A1: 1, B2: 2, B3: 3, C4: 4, C5: 5, C6: 6, D7: 7, E8: 8, F9: 9 };
const CREDIT_MAX = 6;

/** Higher number = better class. HND classes are kept on the same scale as degrees. */
const CLASS_RANK: Record<string, number> = {
  'First Class': 5, 'Second Class Upper': 4, 'Second Class Lower': 3, 'Third Class': 2, Pass: 1,
  'HND Distinction': 5, 'HND Upper Credit': 4, 'HND Lower Credit': 3,
  Distinction: 4, 'Upper Credit': 3, 'Lower Credit': 2,
};

export function gradeRank(grade: string): number { return GRADE_RANK[grade] ?? 99; }
export function isCredit(grade: string): boolean { return gradeRank(grade) <= CREDIT_MAX; }
export function classRank(c: string | undefined): number { return c ? CLASS_RANK[c] ?? 0 : 0; }

function checkOlevel(req: any, olevel: EligibilityInput['olevel'], reasons: Reason[]) {
  if (!req) return;
  const sittings = (olevel ?? []).filter((s) => s.length > 0);
  if (sittings.length === 0) {
    reasons.push({ level: 'warn', text: "Enter your O'Level subjects and grades to complete this check." });
    return;
  }
  if (req.max_sittings && sittings.length > req.max_sittings) {
    reasons.push({ level: 'fail', text: `O'Level results from more than ${req.max_sittings} sittings are not accepted.` });
  }
  // Best grade per subject across allowed sittings
  const best = new Map<string, number>();
  for (const sitting of sittings.slice(0, req.max_sittings ?? 2)) {
    for (const { subject, grade } of sitting) {
      const r = gradeRank(grade);
      if (r < (best.get(subject) ?? 99)) best.set(subject, r);
    }
  }
  const credits = [...best.values()].filter((r) => r <= CREDIT_MAX).length;
  const need = req.min_credits ?? 5;
  reasons.push(credits >= need
    ? { level: 'ok', text: `${credits} O'Level credits (at least ${need} needed).` }
    : { level: 'fail', text: `Only ${credits} O'Level credits. At least ${need} are needed.` });

  for (const subject of req.required ?? []) {
    const r = best.get(subject);
    if (r === undefined) reasons.push({ level: 'fail', text: `${subject} is required but missing.` });
    else if (r > CREDIT_MAX) reasons.push({ level: 'fail', text: `${subject} needs a credit (C6 or better).` });
    else reasons.push({ level: 'ok', text: `${subject}: credit obtained.` });
  }
}

export function checkEligibility(category: Category, requirements: Record<string, any>, input: EligibilityInput): EligibilityResult {
  const reasons: Reason[] = [];
  const req = requirements ?? {};

  switch (category) {
    case 'UTME': {
      if (input.utme_score === undefined || Number.isNaN(input.utme_score)) {
        reasons.push({ level: 'warn', text: 'Enter your UTME score.' });
      } else if (input.utme_score < (req.min_utme_score ?? 0)) {
        reasons.push({ level: 'fail', text: `UTME score ${input.utme_score} is below the ${req.min_utme_score} cut-off.` });
      } else {
        reasons.push({ level: 'ok', text: `UTME score ${input.utme_score} meets the ${req.min_utme_score} cut-off.` });
      }
      checkOlevel(req.olevel, input.olevel, reasons);
      if (req.jamb_subjects?.length) {
        reasons.push({ level: 'warn', text: `Confirm you registered JAMB with: ${req.jamb_subjects.join(', ')}.` });
      }
      break;
    }
    case 'DE': {
      const q = input.qualification_type;
      if (!q) reasons.push({ level: 'warn', text: 'Choose your entry qualification.' });
      else if (!(req.entry_qualifications ?? []).includes(q)) reasons.push({ level: 'fail', text: `${q} is not an accepted Direct Entry qualification.` });
      else if ((q === 'OND' || q === 'HND') && input.class_of_award) {
        const need = classRank(req.min_class ?? 'Lower Credit');
        if (classRank(input.class_of_award) < need) reasons.push({ level: 'fail', text: `${q} needs at least ${req.min_class ?? 'Lower Credit'}.` });
        else reasons.push({ level: 'ok', text: `${q} (${input.class_of_award}) is accepted.` });
      } else if (q === 'OND' || q === 'HND') {
        reasons.push({ level: 'warn', text: `Choose your ${q} grade.` });
      } else reasons.push({ level: 'ok', text: `${q} is an accepted qualification.` });
      checkOlevel(req.olevel, input.olevel, reasons);
      break;
    }
    case 'PG_PGD': case 'PG_MSC': case 'PG_PRO': {
      const c = input.degree_class;
      if (!c) { reasons.push({ level: 'warn', text: 'Choose your class of degree.' }); break; }
      const isHnd = c.startsWith('HND');
      if (isHnd) {
        if (!req.hnd_min_class) reasons.push({ level: 'fail', text: 'HND holders are not accepted for this programme.' });
        else if (classRank(c) < classRank(`HND ${req.hnd_min_class}`)) reasons.push({ level: 'fail', text: `HND must be at least ${req.hnd_min_class}.` });
        else reasons.push({ level: 'ok', text: `HND (${c}) is accepted.` });
      } else if (classRank(c) < classRank(req.min_degree_class)) {
        reasons.push({ level: 'fail', text: `A degree of at least ${req.min_degree_class} is required.` });
      } else reasons.push({ level: 'ok', text: `${c} meets the degree requirement.` });
      if (req.work_experience_years) {
        if (input.work_experience_years === undefined) reasons.push({ level: 'warn', text: `Enter your years of work experience (${req.work_experience_years}+ needed).` });
        else if (input.work_experience_years < req.work_experience_years) reasons.push({ level: 'fail', text: `At least ${req.work_experience_years} years of work experience are needed.` });
        else reasons.push({ level: 'ok', text: 'Work experience requirement met.' });
      }
      if (req.requires_nysc) reasons.push({ level: 'warn', text: 'You will need your NYSC discharge or exemption certificate.' });
      break;
    }
    case 'PG_PHD': {
      if (req.alt_degree_class && input.degree_class && input.cgpa === undefined) {
        if (classRank(input.degree_class) >= classRank(req.alt_degree_class)) reasons.push({ level: 'ok', text: `${input.degree_class} meets the first-degree route (at least ${req.alt_degree_class}).` });
        else reasons.push({ level: 'fail', text: `The first-degree route needs at least ${req.alt_degree_class}. Otherwise enter your Master's CGPA.` });
        break;
      }
      if (input.cgpa === undefined || Number.isNaN(input.cgpa)) { reasons.push({ level: 'warn', text: "Enter your Master's CGPA." }); break; }
      const scale = input.cgpa_scale ?? 4;
      const normalised = (input.cgpa / scale) * (req.cgpa_scale ?? 4);
      if (normalised < (req.min_cgpa ?? 0)) reasons.push({ level: 'fail', text: `CGPA must be at least ${req.min_cgpa} out of ${req.cgpa_scale ?? 4}. Yours converts to ${normalised.toFixed(2)}.` });
      else reasons.push({ level: 'ok', text: `CGPA converts to ${normalised.toFixed(2)}, which meets the ${req.min_cgpa} minimum.` });
      if (req.research_proposal) reasons.push({ level: 'warn', text: 'You must upload a research proposal (PDF).' });
      break;
    }
    case 'ICE': case 'DLI': case 'JUPEB':
      checkOlevel(req.olevel, input.olevel, reasons);
      break;
    case 'CERT': case 'HRDC': case 'IMS': case 'ULBS':
      reasons.push({ level: 'ok', text: 'This course is open to everyone. No entry requirements.' });
      break;
  }

  const verdict: Verdict = reasons.some((r) => r.level === 'fail') ? 'red'
    : reasons.some((r) => r.level === 'warn') ? 'amber' : 'green';
  return { verdict, reasons };
}

/** Plain-language requirement lines for a programme, built from requirements_json. */
export function describeRequirements(category: Category, req: Record<string, any> = {}): string[] {
  const out: string[] = [];
  if (req.min_utme_score) out.push(`Minimum UTME score of ${req.min_utme_score}.`);
  if (req.jamb_subjects?.length) out.push(`JAMB subjects: ${req.jamb_subjects.join(', ')}.`);
  if (req.entry_qualifications?.length) out.push(`Accepted entry qualifications: ${req.entry_qualifications.join(', ')}.`);
  if (req.min_class && category === 'DE') out.push(`OND / HND holders need at least ${req.min_class}.`);
  if (req.olevel) {
    out.push(`At least ${req.olevel.min_credits} O'Level credits in not more than ${req.olevel.max_sittings} sittings.`);
    if (req.olevel.required?.length) out.push(`Credits required in: ${req.olevel.required.join(', ')}.`);
  }
  if (req.min_degree_class) out.push(`First degree of at least ${req.min_degree_class}.`);
  if (req.hnd_min_class) out.push(`HND holders need at least ${req.hnd_min_class}.`);
  if (req.min_cgpa) out.push(`Master's CGPA of at least ${req.min_cgpa}/${req.cgpa_scale ?? 4}.`);
  if (req.work_experience_years) out.push(`${req.work_experience_years}+ years of relevant work experience.`);
  if (req.requires_nysc) out.push('NYSC discharge or exemption certificate.');
  if (req.referees) out.push(`At least ${req.referees} academic referees.`);
  if (req.alt_degree_class) out.push(`Or a first degree (honours) of at least ${req.alt_degree_class}.`);
  if (req.research_proposal) out.push('Research proposal (PDF).');
  if (Array.isArray(req.notes)) out.push(...req.notes);
  if (req.open) out.push('Open to everyone. No entry requirements.');
  return out;
}

import type { Category } from './types';

export type Verdict = 'green' | 'amber' | 'red';
export interface Reason { level: 'ok' | 'warn' | 'fail'; text: string; code?: string }
export interface EligibilityResult { verdict: Verdict; reasons: Reason[]; advice: string[] }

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
    reasons.push({ level: 'fail', code: 'olevel_sittings', text: `O'Level results from more than ${req.max_sittings} sittings are not accepted.` });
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
    : { level: 'fail', code: 'olevel_credits', text: `Only ${credits} O'Level credits. At least ${need} are needed.` });

  for (const subject of req.required ?? []) {
    const r = best.get(subject);
    if (r === undefined) reasons.push({ level: 'fail', code: 'olevel_subject', text: `${subject} is required but missing.` });
    else if (r > CREDIT_MAX) reasons.push({ level: 'fail', code: 'olevel_subject', text: `${subject} needs a credit (C6 or better).` });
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
        reasons.push({ level: 'fail', code: 'utme_low', text: `UTME score ${input.utme_score} is below the ${req.min_utme_score} cut-off.` });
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
      else if (!(req.entry_qualifications ?? []).includes(q)) reasons.push({ level: 'fail', code: 'de_qual', text: `${q} is not an accepted Direct Entry qualification.` });
      else if ((q === 'OND' || q === 'HND') && input.class_of_award) {
        const need = classRank(req.min_class ?? 'Lower Credit');
        if (classRank(input.class_of_award) < need) reasons.push({ level: 'fail', code: 'de_class', text: `${q} needs at least ${req.min_class ?? 'Lower Credit'}.` });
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
        if (!req.hnd_min_class) reasons.push({ level: 'fail', code: 'pg_hnd', text: 'HND holders are not accepted for this programme.' });
        else if (classRank(c) < classRank(`HND ${req.hnd_min_class}`)) reasons.push({ level: 'fail', code: 'pg_hnd', text: `HND must be at least ${req.hnd_min_class}.` });
        else reasons.push({ level: 'ok', text: `HND (${c}) is accepted.` });
      } else if (classRank(c) < classRank(req.min_degree_class)) {
        reasons.push({ level: 'fail', code: 'pg_class', text: `A degree of at least ${req.min_degree_class} is required.` });
      } else reasons.push({ level: 'ok', text: `${c} meets the degree requirement.` });
      if (req.work_experience_years) {
        if (input.work_experience_years === undefined) reasons.push({ level: 'warn', text: `Enter your years of work experience (${req.work_experience_years}+ needed).` });
        else if (input.work_experience_years < req.work_experience_years) reasons.push({ level: 'fail', code: 'pg_work', text: `At least ${req.work_experience_years} years of work experience are needed.` });
        else reasons.push({ level: 'ok', text: 'Work experience requirement met.' });
      }
      if (req.requires_nysc) reasons.push({ level: 'warn', text: 'You will need your NYSC discharge or exemption certificate.' });
      break;
    }
    case 'PG_PHD': {
      if (req.alt_degree_class && input.degree_class && input.cgpa === undefined) {
        if (classRank(input.degree_class) >= classRank(req.alt_degree_class)) reasons.push({ level: 'ok', text: `${input.degree_class} meets the first-degree route (at least ${req.alt_degree_class}).` });
        else reasons.push({ level: 'fail', code: 'mphil_class', text: `The first-degree route needs at least ${req.alt_degree_class}. Otherwise enter your Master's CGPA.` });
        break;
      }
      if (input.cgpa === undefined || Number.isNaN(input.cgpa)) { reasons.push({ level: 'warn', text: "Enter your Master's CGPA." }); break; }
      const scale = input.cgpa_scale ?? 4;
      const normalised = (input.cgpa / scale) * (req.cgpa_scale ?? 4);
      if (normalised < (req.min_cgpa ?? 0)) reasons.push({ level: 'fail', code: 'phd_cgpa', text: `CGPA must be at least ${req.min_cgpa} out of ${req.cgpa_scale ?? 4}. Yours converts to ${normalised.toFixed(2)}.` });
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
  return { verdict, reasons, advice: verdict === 'red' ? buildAdvice(category, reasons, req, JSON.stringify(input)) : [] };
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

// ---- Advice shown when an applicant is not eligible ----

interface AdviceReason { level: string; text: string; code?: string }

/** Small stable hash so the same answers always give the same wording (no flicker on re-render). */
function hash(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
function pick(options: string[], seed: string, salt: string): string {
  return options[hash(seed + salt) % options.length]!;
}

const LABELS: Record<string, string> = { PG_PGD: 'Postgraduate (Diploma)', PG_PRO: 'Postgraduate (Professional Masters)', PG_MSC: 'Postgraduate (Academic Masters)' };
const L = (c: Category) => LABELS[c] ?? c;

/** Advice per failure code. Each code has several phrasings; one is chosen per applicant. */
function bank(code: string, category: Category, req: Record<string, any>): string[] {
  switch (code) {
    case 'utme_low': return [
      'Your UTME score is below the cut-off for this course. You can still study at UNILAG: look at courses with a lower cut-off, or ask about the School of Foundation Studies (JUPEB), which leads into 200 level.',
      'A lower UTME score does not close the door. Try a related course with a lower cut-off, or consider the JUPEB route and enter the university through the Foundation programme.',
      'If you plan to sit UTME again, you can apply when you have a stronger score. In the meantime the Distance Learning Institute and the Institute of Continuing Education run programmes with different entry rules.',
      'Check the other courses in the same faculty. Many have a lower cut-off than the one you picked, and some are close to what you wanted to study.',
      'Not sure which way to go? Message support on WhatsApp with your UTME score and your first choice, and we will point you to the nearest course you can get into.',
    ];
    case 'olevel_credits': return [
      "You do not yet have enough O'Level credits. Many students fix this by re-sitting WAEC, NECO or NABTEC. Once your new result is out, come back and check again.",
      "Five credits is what most courses need. A resit of the subjects you failed is the quickest fix, and you can combine results from two sittings if the course allows it.",
      "Consider the Institute of Continuing Education or the Distance Learning Institute. Their entry rules are different, so check those programmes before you give up.",
      "Do not pay for this application yet. Get your credits first, then apply. If you are not sure which subjects to resit, ask support for help.",
      "Short courses such as Certificate programmes, HRDC and the Institute of Maritime Studies are open to everyone and need no O'Level result.",
    ];
    case 'olevel_subject': return [
      "A required subject is missing or is not a credit. Re-sit that subject (English Language and Mathematics are the most common ones) and apply again with the new result.",
      "This course needs a credit in a particular subject. If you cannot improve it, a related course with different subject requirements may suit you better. Support can help you find one.",
      "You can re-sit just the weak subject in WAEC or NECO. Remember the course limits how many sittings it accepts, so check that before you register.",
      "One subject is holding you back. Look at similar courses in the same faculty, because their subject lists are often different.",
    ];
    case 'olevel_sittings': return [
      "This programme accepts results from a limited number of sittings only. Use your best two sittings, or check programmes that accept more.",
      "Too many sittings were entered. Remove the older one and check again with your strongest results only.",
      "If your results come from more sittings than allowed, contact support so they can tell you the best way forward before you pay.",
    ];
    case 'de_qual': return [
      "This qualification is not accepted for Direct Entry on this course. If you wrote UTME, try the UTME route. If not, the JUPEB programme is a recognised way into 200 level.",
      "Direct Entry needs an accepted qualification such as A'Level, JUPEB, OND or HND. If you do not have one yet, the School of Foundation Studies (JUPEB) is the usual way to get it.",
      "You could also look at the UTME route for the same course, or ask support which Direct Entry courses accept your qualification.",
      "Not eligible with this qualification. Message support on WhatsApp with what you hold, and they will tell you the nearest option that fits.",
    ];
    case 'de_class': return [
      `Your OND or HND grade is below what this course asks for (${req.min_class ?? 'Lower Credit'} at least). A different course in the same field may accept your grade, so check a few.`,
      "If your grade is just below the line, the JUPEB route or a UTME application may give you another way in.",
      "Ask your department or support if there is any course close to yours that takes your grade. It is better to ask before paying.",
      "Check Direct Entry courses with a lower grade requirement. Some courses in the same faculty do.",
    ];
    case 'pg_class': return [
      "Your class of degree is below what this programme asks for. A Postgraduate Diploma (PGD) is often an easier entry route, and strong PGD results can open the door to a Masters later.",
      "Think about a Postgraduate Diploma first. It has a lower entry bar than most Masters programmes and many people use it as a stepping stone.",
      "If your first degree is in a different field from this programme, ask the department whether you need a PGD or conversion course before the Masters. Support can point you to the right office.",
      "You may still qualify for the Professional Masters or the Business School programmes, which look at experience and referees more than class of degree. Check those lists.",
      "Not sure if your course matches? Send support your degree title and class on WhatsApp. They will tell you which programme fits you, so you do not pay for the wrong one.",
      "Some departments have their own extra rules, so a different programme in a related department may suit you better.",
    ];
    case 'pg_hnd': return [
      "HND holders are normally admitted to a Postgraduate Diploma first, and that can lead to a Masters afterwards. Check the PGD list in your field.",
      "Your HND grade is below the level asked for. A PGD programme that accepts your grade is the safest next step. Ask support which ones.",
      "You may need to meet an extra requirement before a Masters. Contact support or the department with your HND class and field, and they will advise you.",
    ];
    case 'pg_work': return [
      `This programme needs at least ${req.work_experience_years ?? 'some'} years of relevant work experience. You can apply once you reach that, or choose an academic Masters, which does not ask for experience.`,
      "Work experience is a requirement here. Look at the Academic Masters list in your field, which does not need it, or wait until you have the years.",
      "If you have worked in a related role, even part-time or on contract, tell support. They can say whether it counts before you pay.",
    ];
    case 'mphil_class': return [
      "The M.Phil. route needs a Second Class Upper first degree or a Master's CGPA of 3.50. If you have a Master's degree, enter its CGPA instead and check again.",
      "You may still qualify through a Master's degree. Enter your Master's CGPA above, or look at the Academic Masters list if you do not have one yet.",
      "If you are close to the line, consider doing a Masters first and then applying for the M.Phil. or Ph.D. afterwards.",
      "Talk to the department. Some will consider formal evidence of Master's level performance. Support can tell you which office to contact.",
    ];
    case 'phd_cgpa': return [
      "The Ph.D. asks for a higher CGPA than your Master's result shows. Consider the M.Phil. route first. Strong M.Phil. results can lead to the Ph.D.",
      "Your CGPA is below the Ph.D. line. If your CGPA is correct and you have a research background, speak to the department. They sometimes advise on a different programme. Support can guide you.",
      "Check that you chose the right grading scale (out of 4.0 or 5.0). A wrong scale gives a wrong result. If it is right, think about the M.Phil. as a stepping stone.",
      "You may do better applying for the M.Phil. in the same field first, then moving on to the Ph.D. with a stronger record.",
      "Not eligible yet, but not the end of the road. Message support with your CGPA and field, and they will tell you the best next step.",
    ];
  }
  return [];
}

/** Advice that fits the whole category, shown in addition to the fail-specific lines. */
function categoryTips(category: Category): string[] {
  switch (category) {
    case 'UTME': return [
      'If you want to study at UNILAG badly, the JUPEB programme is a proven way in. It is a one-year Foundation programme.',
      'You can also look at the Distance Learning Institute and the Institute of Continuing Education for part-time study.',
      'Another option is to wait for the next UTME and apply again with a better score.',
    ];
    case 'DE': return [
      'Check the UTME route for the same course. It uses different requirements.',
      'The JUPEB programme can also lead you into 200 level at UNILAG.',
    ];
    case 'PG_PGD': case 'PG_MSC': case 'PG_PRO': return [
      'Compare programmes in the same field, because some departments ask for less than others.',
      `Look at the other ${L('PG_PGD')} and ${L('PG_PRO')} lists before you decide.`,
    ];
    case 'PG_PHD': return [
      'Look at the M.Phil. programme in the same department. Good M.Phil. results can lead on to the Ph.D.',
      'Ask the department about supervisor availability before you apply.',
    ];
    case 'ICE': case 'DLI': case 'JUPEB': return [
      "Courses such as Certificate programmes, HRDC and the Institute of Maritime Studies are open to everyone, with no O'Level requirement.",
    ];
    default: return [];
  }
}

const OPENERS = [
  'Here is what you can do next.',
  'Do not be discouraged. Here are some good next steps.',
  'You still have options. Take a look at these.',
  'This programme may not be the right fit right now. Here is what we suggest.',
  'Before you pay for anything, read this advice.',
];

const CLOSERS = [
  'Still unsure? Contact support on WhatsApp (link at the bottom of the page) and we will advise you for free.',
  'Not sure which programme to choose? Message support. They will look at your results and suggest the best option.',
  'If you think this result is wrong, check the details you entered. If they are right, contact support and we will help you decide.',
  'You can always ask support for advice before you apply. It costs nothing and could save you the application fee.',
  'Need a human to look at your case? Use the WhatsApp link at the bottom of this page.',
];

export function buildAdvice(category: Category, reasons: AdviceReason[], req: Record<string, any>, seed: string): string[] {
  const out: string[] = [pick(OPENERS, seed, 'open')];
  const codes = [...new Set(reasons.filter((r) => r.level === 'fail' && r.code).map((r) => r.code as string))];
  for (const code of codes) {
    const options = bank(code, category, req);
    if (options.length) out.push(pick(options, seed, code));
  }
  const tips = categoryTips(category);
  if (tips.length) out.push(pick(tips, seed, 'tip'));
  out.push(pick(CLOSERS, seed, 'close'));
  return out;
}

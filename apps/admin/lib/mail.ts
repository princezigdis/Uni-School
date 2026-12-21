import 'server-only';

/** Email is switched off: nothing is sent to applicants. Kept so admin actions do not need to change. */
export async function notifyUser(_email: string | null | undefined, _title: string, _body: string, _link?: string, _cta?: string) { /* intentionally empty */ }

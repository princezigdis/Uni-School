import { redirect } from 'next/navigation';
export function done(path: string, msg: string): never { redirect(`${path}${path.includes('?') ? '&' : '?'}msg=${encodeURIComponent(msg)}`); }
export function fail(path: string, err: string): never { redirect(`${path}${path.includes('?') ? '&' : '?'}err=${encodeURIComponent(err)}`); }

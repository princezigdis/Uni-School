import { Alert } from '@unigate/ui';
export function Flash({ msg, err }: { msg?: string; err?: string }) {
  if (!msg && !err) return null;
  return <div className="mb-4">{err ? <Alert tone="danger">{err}</Alert> : <Alert tone="success">{msg}</Alert>}</div>;
}

import Link from 'next/link';
export default function Forbidden() {
  return (<div className="mx-auto mt-24 max-w-md card text-center"><h1 className="font-heading text-xl font-bold text-danger">No access</h1><p className="mt-2 text-muted">Your role does not allow this section.</p><Link href="/dashboard" className="btn-primary mt-4">Back to dashboard</Link></div>);
}

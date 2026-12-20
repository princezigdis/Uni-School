import Link from 'next/link';
export default function NotFound() {
  return (
    <div className="card mx-auto max-w-md text-center">
      <h1 className="font-heading text-2xl font-bold text-primary">Page not found</h1>
      <p className="mt-2 text-muted">The page you are looking for does not exist or has moved.</p>
      <Link href="/" className="btn-primary mt-4">Go home</Link>
    </div>
  );
}

'use client';
export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className="card mx-auto max-w-md text-center">
      <h1 className="font-heading text-2xl font-bold text-danger">Something went wrong</h1>
      <p className="mt-2 text-muted">Please try again. If it keeps happening, contact support.</p>
      <button className="btn-primary mt-4" onClick={reset}>Try again</button>
    </div>
  );
}

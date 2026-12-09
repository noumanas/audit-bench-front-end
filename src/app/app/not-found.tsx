import Link from 'next/link';
import { MissingPageNote } from './MissingPageNote';

/** Not-found for /app: shown inside the app (sidebar included) for any /app URL that isn't a page. */
export default function AppNotFound() {
  return (
    <div className="flex min-h-[70vh] flex-col items-center justify-center px-6 py-16 text-center">
      <div className="mb-2 font-mono text-[12px] tracking-wide text-muted-on-ink uppercase">404</div>
      <h1 className="mb-2 text-2xl font-light tracking-[-0.02em] text-white">This page doesn&rsquo;t exist</h1>
      <MissingPageNote />
      <div className="flex flex-wrap justify-center gap-2">
        <Link href="/app/dashboard" className="rounded-md bg-cobalt px-4 py-2 text-[13px] font-semibold text-white hover:bg-cobalt-dark">
          Go to Overview
        </Link>
        <Link href="/app/reviews" className="rounded-md border border-ink-line px-4 py-2 text-[13px] text-white hover:border-cobalt">
          Code Review
        </Link>
      </div>
    </div>
  );
}

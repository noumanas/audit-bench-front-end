'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

/** The app's pages, for "did you mean". */
const PAGES = [
  { href: '/app/dashboard', label: 'Overview', words: ['dashboard', 'overview', 'home'] },
  { href: '/app/reviews', label: 'Code Review', words: ['reviews', 'review', 'pulls', 'prs', 'code-review'] },
  { href: '/app/security', label: 'Security', words: ['security', 'secure', 'vulnerabilities'] },
  { href: '/app/rules', label: 'Rules & Memory', words: ['rules', 'memory', 'learned'] },
  { href: '/app/analytics', label: 'Analytics', words: ['analytics', 'stats', 'usage', 'reports'] },
  { href: '/app/repository', label: 'Scan a repository', words: ['repository', 'repo', 'repos', 'scan', 'scans'] },
  { href: '/app', label: 'Audit a file', words: ['audit', 'audits', 'file'] },
  { href: '/app/settings', label: 'Settings', words: ['settings', 'account', 'billing', 'team', 'people'] },
];

function suggestion(pathname: string | null) {
  const first = (pathname ?? '').replace(/^\/app\/?/, '').split('/')[0].toLowerCase();
  if (!first) return null;
  return (
    PAGES.find((p) => p.words.includes(first)) ??
    PAGES.find((p) => p.words.some((w) => w.startsWith(first) || first.startsWith(w))) ??
    null
  );
}

/** The missing path and a "did you mean" link: needs the browser's path, so it's a client component. */
export function MissingPageNote() {
  const pathname = usePathname();
  const guess = suggestion(pathname);
  return (
    <p className="mb-6 max-w-md text-[13.5px] leading-relaxed text-muted-on-ink">
      <code className="font-mono text-[12.5px] text-[#d4d4d4]">{pathname}</code> isn&rsquo;t a page in the app.
      {guess && (
        <>
          {' '}
          Did you mean{' '}
          <Link href={guess.href} className="text-[#a58bff] hover:underline">
            {guess.label}
          </Link>
          ?
        </>
      )}
    </p>
  );
}

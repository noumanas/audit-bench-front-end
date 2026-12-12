import { Verdict } from '@/lib/types';

const STYLES: Record<Verdict, { label: string; className: string; pill: string }> = {
  pass: { label: 'Ship it', className: 'bg-pass', pill: 'border-pass/60 text-[#5cc98f]' },
  needs_work: { label: 'Needs work', className: 'bg-high', pill: 'border-high/60 text-[#f0a64a]' },
  do_not_ship: { label: 'Do not ship', className: 'bg-critical', pill: 'border-critical/60 text-[#f07a89]' },
};

/** The verdict as a solid badge, or with size="sm" as a GitHub-style outlined label pill for dense lists. */
export function VerdictBadge({ verdict, size }: { verdict: Verdict; size?: 'sm' }) {
  const s = STYLES[verdict] ?? STYLES.needs_work;
  if (size === 'sm') {
    return (
      <span
        className={`${s.pill} inline-flex shrink-0 items-center rounded-full border px-2 py-px text-[11px] leading-[18px] font-medium whitespace-nowrap`}
      >
        {s.label}
      </span>
    );
  }
  return (
    <span
      className={`${s.className} shrink-0 rounded-md px-3 py-1.5 font-mono text-[13px] font-bold tracking-wide text-white uppercase whitespace-nowrap`}
    >
      {s.label}
    </span>
  );
}

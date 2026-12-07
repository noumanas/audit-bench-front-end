const SEVERITY_STYLE: Record<string, string> = {
  critical: 'border-critical/40 bg-critical/15 text-[#F3B7BF]',
  high: 'border-high/40 bg-high/15 text-[#F0CE9A]',
  medium: 'border-medium/40 bg-medium/15 text-[#E7D89A]',
  low: 'border-cobalt/40 bg-cobalt/15 text-[#B9CCF7]',
  info: 'border-ink-line bg-ink text-muted-on-ink',
};

/** Small severity pill, matching the review UI's palette. */
export function SeverityPill({ severity }: { severity: string }) {
  const style = SEVERITY_STYLE[severity] ?? SEVERITY_STYLE.info;
  return (
    <span className={`inline-flex items-center rounded-md border px-1.5 py-0.5 text-[11px] font-semibold uppercase ${style}`}>
      {severity}
    </span>
  );
}

const CONCLUSION_STYLE: Record<string, string> = {
  failure: 'border-critical/40 bg-critical/15 text-[#F3B7BF]',
  neutral: 'border-high/40 bg-high/15 text-[#F0CE9A]',
  success: 'border-pass/40 bg-pass/15 text-[#7ee2ad]',
};
const CONCLUSION_LABEL: Record<string, string> = { failure: 'Blocking', neutral: 'Review', success: 'Clean' };

export function ConclusionPill({ conclusion }: { conclusion: string | null }) {
  if (!conclusion) return <span className="text-[12px] text-muted-on-ink">—</span>;
  const style = CONCLUSION_STYLE[conclusion] ?? CONCLUSION_STYLE.neutral;
  return (
    <span className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-semibold ${style}`}>
      {CONCLUSION_LABEL[conclusion] ?? conclusion}
    </span>
  );
}

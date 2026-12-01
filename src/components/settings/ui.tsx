'use client';

import { ReactNode } from 'react';

/** A titled group of settings: a heading with a rule, then a bordered panel. */
export function SettingsGroup({
  title,
  description,
  action,
  children,
}: {
  title: string;
  description?: ReactNode;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="mb-9">
      <div className="mb-3 flex items-center gap-3">
        <h3 className="shrink-0 text-[14px] font-semibold text-white">{title}</h3>
        <span className="h-px flex-1 bg-ink-line" />
        {action}
      </div>
      {description && <p className="-mt-1 mb-3 text-[13px] leading-relaxed text-muted-on-ink">{description}</p>}
      {children}
    </section>
  );
}

/** The bordered panel the rows of a group sit in. */
export function Panel({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <div className={`overflow-hidden rounded-lg border border-ink-line bg-ink-soft ${className}`}>{children}</div>;
}

/** One setting: label and help on the left, its control on the right. Stacks on phones. */
export function Row({ label, hint, children }: { label: ReactNode; hint?: ReactNode; children?: ReactNode }) {
  return (
    <div className="flex flex-col gap-2 border-b border-ink-line px-4 py-3.5 last:border-b-0 sm:flex-row sm:items-center sm:justify-between sm:gap-6">
      <div className="min-w-0">
        <div className="text-[13.5px] font-medium text-white">{label}</div>
        {hint && <div className="mt-0.5 text-[12px] leading-snug text-muted-on-ink">{hint}</div>}
      </div>
      {children !== undefined && <div className="shrink-0 sm:max-w-[60%]">{children}</div>}
    </div>
  );
}

/** An on/off switch. */
export function Toggle({
  checked,
  onChange,
  disabled,
  label,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  disabled?: boolean;
  /** Accessible name, since the switch itself has no text. */
  label: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={`relative inline-flex h-[22px] w-10 shrink-0 cursor-pointer items-center rounded-full transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
        checked ? 'bg-cobalt' : 'bg-ink-line'
      }`}
    >
      <span
        className={`inline-block h-[18px] w-[18px] rounded-full bg-white shadow transition-transform ${
          checked ? 'translate-x-[20px]' : 'translate-x-[2px]'
        }`}
      />
    </button>
  );
}

/** Table header cell / cell styles shared by settings tables. */
export const th = 'px-4 py-2.5 text-left font-mono text-[11px] font-normal tracking-wide text-muted-on-ink';
export const td = 'px-4 py-3 text-[13px] text-white';

/** A small status dot with a label, e.g. "● Connected". */
export function StatusDot({ tone, children }: { tone: 'ok' | 'warn' | 'off'; children: ReactNode }) {
  const color = tone === 'ok' ? 'bg-pass' : tone === 'warn' ? 'bg-brand-orange' : 'bg-muted-on-ink/60';
  return (
    <span className="inline-flex items-center gap-1.5 font-mono text-[11px] tracking-wide text-muted-on-ink uppercase">
      <span className={`h-1.5 w-1.5 rounded-full ${color}`} />
      {children}
    </span>
  );
}

export function EmptyState({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="px-6 py-10 text-center">
      <div className="text-[14px] font-semibold text-white">{title}</div>
      {children && <div className="mx-auto mt-1 max-w-md text-[13px] leading-relaxed text-muted-on-ink">{children}</div>}
    </div>
  );
}

export function ErrorNote({ children }: { children: ReactNode }) {
  return (
    <p role="alert" className="mb-4 rounded-lg border border-critical/40 bg-critical/10 px-4 py-3 text-[13px] text-[#F3B7BF]">
      {children}
    </p>
  );
}

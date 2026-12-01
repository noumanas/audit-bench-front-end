'use client';

import { ReactNode } from 'react';

export interface PageTab<K extends string = string> {
  key: K;
  label: string;
  /** Small count shown after the label. */
  badge?: number;
}

/** Content width: the bars and the content share it, so their edges line up, centred on wide screens. */
const FRAME = 'mx-auto w-full max-w-7xl';

/**
 * The frame every main page shares: a top bar with the breadcrumb and page
 * actions, an optional row of pill tabs with the page's filters on the
 * right, then the content.
 */
export function AppPage<K extends string>({
  crumbs,
  actions,
  tabs,
  activeTab,
  onTab,
  filters,
  children,
}: {
  crumbs: string[];
  actions?: ReactNode;
  tabs?: PageTab<K>[];
  activeTab?: K;
  onTab?: (key: K) => void;
  filters?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="min-h-screen">
      <header className="border-b border-ink-line px-4 sm:px-7">
        <div className={`${FRAME} flex min-h-[56px] flex-wrap items-center gap-3 py-2.5`}>
        <nav aria-label="Breadcrumb" className="min-w-0 truncate text-[14.5px]">
          {crumbs.map((c, i) => (
            <span key={`${c}-${i}`}>
              {i > 0 && <span className="mx-2 text-muted-on-ink/60">/</span>}
              <span className={i === crumbs.length - 1 ? 'font-medium text-white' : 'text-muted-on-ink'}>{c}</span>
            </span>
          ))}
        </nav>
        {actions && <div className="ml-auto flex flex-wrap items-center gap-2">{actions}</div>}
        </div>
      </header>

      {(tabs?.length || filters) && (
        <div className="border-b border-ink-line px-4 sm:px-7">
          <div className={`${FRAME} flex flex-wrap items-center gap-3 py-2.5`}>
          {tabs && tabs.length > 0 && (
            <div role="tablist" className="flex flex-wrap gap-1">
              {tabs.map((t) => {
                const active = t.key === activeTab;
                return (
                  <button
                    key={t.key}
                    role="tab"
                    aria-selected={active}
                    onClick={() => onTab?.(t.key)}
                    className={`flex cursor-pointer items-center gap-1.5 rounded-md px-3 py-1.5 text-[13.5px] transition-colors ${
                      active ? 'bg-ink-line/80 font-medium text-white' : 'text-muted-on-ink hover:text-white'
                    }`}
                  >
                    {t.label}
                    {t.badge ? (
                      <span className="rounded-full bg-cobalt/25 px-1.5 font-mono text-[10px] font-bold text-[#c9b8ff]">{t.badge}</span>
                    ) : null}
                  </button>
                );
              })}
            </div>
          )}
          {filters && <div className="ml-auto flex flex-wrap items-center gap-2">{filters}</div>}
          </div>
        </div>
      )}

      <div className="px-4 py-6 sm:px-7">
        <div className={FRAME}>{children}</div>
      </div>
    </div>
  );
}

/** A section heading with a rule after it ("Overview", "Breakdown"). */
export function SectionTitle({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className="mt-2 mb-3.5 flex items-center gap-3 first:mt-0">
      <h2 className="shrink-0 text-[14.5px] font-medium text-white">{children}</h2>
      <span className="h-px flex-1 bg-ink-line" />
      {action}
    </div>
  );
}

/** Outlined header button (Export, Manage…). */
export const headerButton =
  'inline-flex cursor-pointer items-center gap-2 rounded-md border border-ink-line bg-ink-soft px-3 py-1.5 text-[13px] text-white hover:border-cobalt disabled:cursor-not-allowed disabled:opacity-50';

/** Filter dropdown style for the tab row. */
export const filterSelect = 'rounded-md border border-ink-line bg-ink-soft px-3 py-1.5 text-[13px] text-white outline-none hover:border-[#4a4a4a]';

/** Downloads rows as a CSV file (client side; nothing is sent anywhere). */
export function downloadCsv(filename: string, rows: Array<Record<string, string | number | null | undefined>>) {
  if (!rows.length) return;
  const headers = Object.keys(rows[0]);
  const cell = (v: unknown) => {
    const s = v == null ? '' : String(v);
    // Quote, and neutralise leading formula characters so a spreadsheet doesn't execute them.
    const safe = /^[=+\-@]/.test(s) ? `'${s}` : s;
    return /[",\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
  };
  const csv = [headers.join(','), ...rows.map((r) => headers.map((h) => cell(r[h])).join(','))].join('\n');
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

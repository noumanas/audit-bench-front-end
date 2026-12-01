'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { getFindingsReport, listAnalyticsRepos } from '@/lib/api';
import type { FindingsReport, ReportFinding, ReportSeverity } from '@/lib/types';
import { AlertIcon, ChevronRightIcon, SearchIcon } from '@/components/icons';
import { SeverityBadge } from '@/components/SeverityBadge';
import { formatDateTime, timeAgo } from '@/lib/time';
import { SeverityStackChart } from './SeverityStackChart';
import { SectionTitle, filterSelect } from '@/components/AppPage';

export const WINDOWS = [
  { days: 7, label: 'Last 7 days' },
  { days: 30, label: 'Last 30 days' },
  { days: 90, label: 'Last 90 days' },
];
const SEVERITIES: ReportSeverity[] = ['critical', 'high', 'medium', 'low'];
const SEV_LABEL: Record<ReportSeverity, string> = { critical: 'Critical', high: 'High', medium: 'Medium', low: 'Low' };
const STATUS_LABEL: Record<ReportFinding['status'], string> = { open: 'Open', in_progress: 'In progress', wont_fix: "Won't fix" };
const PAGE = 25;

/** Repository and time-window filters, one row above the charts. */
export function ReportFilters({
  repo,
  onRepo,
  days,
  onDays,
}: {
  repo: string;
  onRepo: (r: string) => void;
  days: number;
  onDays: (d: number) => void;
}) {
  const [repos, setRepos] = useState<string[]>([]);
  useEffect(() => {
    listAnalyticsRepos()
      .then((list) => setRepos([...new Set(list.map((r) => r.replace(/\s*[#!]\d+$/, '').trim()))]))
      .catch(() => {});
  }, []);
  return (
    <div className="flex flex-wrap gap-2">
      <select value={repo} onChange={(e) => onRepo(e.target.value)} aria-label="Repository" className={`${filterSelect} max-w-[16rem]`}>
        <option value="">All repositories</option>
        {repos.map((r) => (
          <option key={r} value={r}>
            {r}
          </option>
        ))}
      </select>
      <select value={days} onChange={(e) => onDays(Number(e.target.value))} aria-label="Time window" className={filterSelect}>
        {WINDOWS.map((w) => (
          <option key={w.days} value={w.days}>
            {w.label}
          </option>
        ))}
      </select>
    </div>
  );
}

function IncompleteBanner({ items }: { items: FindingsReport['incomplete'] }) {
  const [open, setOpen] = useState(false);
  if (!items.length) return null;
  return (
    <div className="mb-5 rounded-lg border border-brand-orange/40 bg-brand-orange/5 px-4 py-3">
      <div className="flex items-start gap-2 text-[13px] text-[#ffb48f]">
        <AlertIcon className="mt-0.5 h-4 w-4 shrink-0" />
        <span>
          {items.length} review{items.length === 1 ? ' was' : 's were'} not completed, so {items.length === 1 ? 'it' : 'they'} may have
          missed issues.
        </span>
      </div>
      <button onClick={() => setOpen(!open)} aria-expanded={open} className="mt-1 ml-6 flex cursor-pointer items-center gap-1 text-[12.5px] text-[#ffb48f] hover:underline">
        <ChevronRightIcon className={`h-3.5 w-3.5 transition-transform ${open ? 'rotate-90' : ''}`} />
        {open ? 'Hide' : 'View'} incomplete reviews
      </button>
      {open && (
        <ul className="mt-2 ml-6 divide-y divide-ink-line overflow-hidden rounded-md border border-ink-line bg-ink-soft">
          {items.map((i) => (
            <li key={i.id} className="flex flex-col gap-1 px-3 py-2.5 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
              <div className="min-w-0">
                <Link href={`/app/repository/${i.id}`} className="text-[13px] font-semibold text-white hover:underline">
                  {i.sourceName}
                </Link>
                <div className="text-[12px] text-muted-on-ink">{i.reason}</div>
              </div>
              <span className="shrink-0 rounded border border-brand-orange/40 px-2 py-0.5 text-[11px] text-[#ffb48f]">Incomplete</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function SeverityCard({ severity, open, reviews, repos }: { severity: ReportSeverity; open: number; reviews: number; repos: string[] }) {
  const dot = { critical: 'bg-critical', high: 'bg-high', medium: 'bg-medium', low: 'bg-low' }[severity];
  return (
    <div className="rounded-lg border border-ink-line bg-ink-soft p-4">
      <div className="flex items-center gap-2 text-[12.5px] text-muted-on-ink">
        <span className={`h-2 w-2 rounded-sm ${dot}`} />
        {SEV_LABEL[severity]} findings
      </div>
      <div className="mt-2 flex items-baseline gap-2">
        <span className="text-3xl font-light text-white tabular-nums">{open}</span>
        <span className="text-[12.5px] text-muted-on-ink">
          open in {reviews} review{reviews === 1 ? '' : 's'}
        </span>
      </div>
      {repos.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-1.5">
          {repos.slice(0, 2).map((r) => (
            <span key={r} className="max-w-full truncate rounded border border-ink-line px-1.5 py-0.5 font-mono text-[11px] text-muted-on-ink">
              {r}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}

/**
 * Findings across scans and pull request reviews: severity cards, new
 * findings per day, and a searchable table. "security" is the Security
 * page; "all" is Analytics → Bugs caught.
 */
export function FindingsExplorer({
  scope,
  days,
  repo,
  onLoaded,
}: {
  scope: 'security' | 'all';
  days: number;
  repo: string;
  /** Receives the loaded report, e.g. for the page's Export button. */
  onLoaded?: (report: FindingsReport) => void;
}) {
  const [report, setReport] = useState<FindingsReport | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [severity, setSeverity] = useState<ReportSeverity | 'all'>('all');
  const [status, setStatus] = useState<ReportFinding['status'] | 'all'>('all');
  const [page, setPage] = useState(0);

  useEffect(() => {
    let live = true;
    getFindingsReport(days, scope, repo || undefined)
      .then((r) => {
        if (!live) return;
        setReport(r);
        setError(null);
        setPage(0);
        onLoaded?.(r);
      })
      .catch((err) => live && setError(err instanceof Error ? err.message : 'Could not load findings.'));
    return () => {
      live = false;
    };
    // onLoaded is a callback from the page; re-fetching when its identity changes would loop.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [days, repo, scope]);

  const q = query.trim().toLowerCase();
  const rows = useMemo(
    () =>
      (report?.findings ?? []).filter(
        (f) =>
          (severity === 'all' || f.severity === severity) &&
          (status === 'all' || f.status === status) &&
          (!q || [f.title, f.path, f.sourceName, f.category].some((v) => v.toLowerCase().includes(q))),
      ),
    [report, severity, status, q],
  );
  const pages = Math.max(1, Math.ceil(rows.length / PAGE));
  const shown = rows.slice(page * PAGE, page * PAGE + PAGE);
  const cardSeverities: ReportSeverity[] = scope === 'security' ? ['critical', 'high', 'medium'] : SEVERITIES;
  const reposWith = (s: ReportSeverity) => [
    ...new Set(
      (report?.findings ?? [])
        .filter((f) => f.severity === s && f.status !== 'wont_fix')
        .map((f) => f.repo ?? f.sourceName.replace(/\s*[#!]\d+$/, '')),
    ),
  ];
  const select = 'rounded-md border border-ink-line bg-ink-soft px-3 py-2 text-[13px] text-white outline-none';

  return (
    <div>
      {error && <p className="mb-4 rounded-lg border border-critical/40 bg-critical/10 px-4 py-3 text-[13px] text-[#F3B7BF]">{error}</p>}
      {!report && !error && <p className="text-sm text-muted-on-ink">Loading…</p>}

      {report && (
        <>
          {scope === 'security' && <IncompleteBanner items={report.incomplete} />}
          {report.truncated && (
            <p className="mb-4 text-[12.5px] text-[#F0CE9A]">
              This window holds more activity than one report reads, so these numbers are partial. Pick a shorter window or a single repository.
            </p>
          )}

          <SectionTitle>Overview</SectionTitle>
          <div className={`mb-5 grid gap-3 ${cardSeverities.length === 3 ? 'sm:grid-cols-3' : 'sm:grid-cols-2 lg:grid-cols-4'}`}>
            {cardSeverities.map((s) => (
              <SeverityCard key={s} severity={s} open={report.open[s].findings} reviews={report.open[s].reviews} repos={reposWith(s)} />
            ))}
          </div>

          <div className="mb-6 rounded-lg border border-ink-line bg-ink-soft p-4">
            <div className="mb-3 flex items-baseline justify-between gap-3">
              <h2 className="text-[14px] font-semibold text-white">New findings</h2>
              <span className="text-2xl font-light text-white tabular-nums">{report.totalFindings}</span>
            </div>
            <SeverityStackChart days={report.byDay} />
          </div>

          <SectionTitle>{scope === 'security' ? 'Security findings' : 'Bug findings'}</SectionTitle>
          <div className="mb-3 flex flex-col gap-2 sm:flex-row">
            <label className="flex flex-1 items-center gap-2 rounded-md border border-ink-line bg-ink-soft px-3 py-2">
              <SearchIcon className="h-4 w-4 text-muted-on-ink" />
              <input
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setPage(0);
                }}
                placeholder="Search by finding, file or repository"
                className="min-w-0 flex-1 bg-transparent text-[13px] text-white outline-none placeholder:text-muted-on-ink/70"
              />
            </label>
            <select value={severity} onChange={(e) => (setSeverity(e.target.value as typeof severity), setPage(0))} aria-label="Severity" className={select}>
              <option value="all">All severities</option>
              {SEVERITIES.map((s) => (
                <option key={s} value={s}>
                  {SEV_LABEL[s]}
                </option>
              ))}
            </select>
            <select value={status} onChange={(e) => (setStatus(e.target.value as typeof status), setPage(0))} aria-label="Status" className={select}>
              <option value="all">All statuses</option>
              {(Object.keys(STATUS_LABEL) as ReportFinding['status'][]).map((s) => (
                <option key={s} value={s}>
                  {STATUS_LABEL[s]}
                </option>
              ))}
            </select>
          </div>

          <div className="overflow-hidden rounded-lg border border-ink-line bg-ink-soft">
            {!shown.length ? (
              <div className="px-6 py-10 text-center text-[13px] text-muted-on-ink">
                {report.findings.length ? 'No findings match these filters.' : scope === 'security' ? 'No security findings in this window. 🎉' : 'No findings in this window.'}
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[720px]">
                  <thead className="border-b border-ink-line bg-ink/40">
                    <tr className="text-left font-mono text-[11px] text-muted-on-ink">
                      <th className="px-4 py-2.5 font-normal">Finding</th>
                      <th className="px-4 py-2.5 font-normal">Severity</th>
                      <th className="px-4 py-2.5 font-normal">File</th>
                      <th className="px-4 py-2.5 font-normal">Review</th>
                      <th className="px-4 py-2.5 font-normal">Status</th>
                      <th className="px-4 py-2.5 text-right font-normal">When</th>
                    </tr>
                  </thead>
                  <tbody>
                    {shown.map((f) => (
                      <tr key={`${f.scanFileId}:${f.index}`} className="border-b border-ink-line align-top last:border-b-0 hover:bg-ink-line/30">
                        <td className="max-w-[18rem] px-4 py-3">
                          <Link href={`/app/repository/${f.scanId}`} className="text-[13px] font-medium text-white hover:underline">
                            {f.title}
                          </Link>
                          <div className="mt-0.5 text-[11.5px] text-muted-on-ink">
                            {f.category}
                            {f.verification === 'confirmed' && <span className="text-pass"> · ✓ Verified</span>}
                            {f.verification === 'uncertain' && <span className="text-[#F0CE9A]"> · Needs review</span>}
                            {f.source === 'tool' && <span> · Code check</span>}
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <SeverityBadge level={f.severity} />
                        </td>
                        <td className="max-w-[14rem] truncate px-4 py-3 font-mono text-[12px] text-muted-on-ink" title={f.path}>
                          {f.path}
                          {f.line ? `:${f.line}` : ''}
                        </td>
                        <td className="max-w-[14rem] px-4 py-3 text-[12.5px]">
                          {f.pullRequest && f.pullRequestUrl ? (
                            <a href={f.pullRequestUrl} target="_blank" rel="noreferrer" className="text-white hover:underline">
                              {f.sourceName}
                            </a>
                          ) : (
                            <Link href={`/app/repository/${f.scanId}`} className="text-white hover:underline">
                              {f.sourceName}
                            </Link>
                          )}
                        </td>
                        <td className="px-4 py-3 text-[12.5px] text-muted-on-ink">{STATUS_LABEL[f.status]}</td>
                        <td className="px-4 py-3 text-right text-[12.5px] text-muted-on-ink" title={formatDateTime(f.createdAt)}>
                          {timeAgo(f.createdAt)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
          <div className="mt-3 flex items-center justify-between text-[12px] text-muted-on-ink">
            <span>
              {rows.length ? `${page * PAGE + 1}–${Math.min(rows.length, page * PAGE + PAGE)} of ${rows.length}` : ''}
              {report.totalFindings > report.findings.length && ` · newest ${report.findings.length} of ${report.totalFindings} shown`}
            </span>
            {pages > 1 && (
              <span className="flex items-center gap-1">
                <button onClick={() => setPage((p) => Math.max(0, p - 1))} disabled={page === 0} aria-label="Previous page" className="cursor-pointer rounded border border-ink-line px-2.5 py-1 disabled:cursor-default disabled:opacity-40">
                  ‹
                </button>
                <span className="px-2 tabular-nums">
                  {page + 1} / {pages}
                </span>
                <button onClick={() => setPage((p) => Math.min(pages - 1, p + 1))} disabled={page >= pages - 1} aria-label="Next page" className="cursor-pointer rounded border border-ink-line px-2.5 py-1 disabled:cursor-default disabled:opacity-40">
                  ›
                </button>
              </span>
            )}
          </div>
        </>
      )}
    </div>
  );
}

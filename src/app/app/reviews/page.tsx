'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { RequireAuth } from '@/components/RequireAuth';
import { listRepositoryScans, refreshPrStates } from '@/lib/api';
import type { ScanJob } from '@/lib/types';
import { VerdictBadge } from '@/components/VerdictBadge';
import { AppPage, headerButton } from '@/components/AppPage';
import { MergeIcon, PullRequestIcon, SearchIcon, XCircleIcon } from '@/components/icons';
import { formatDateTime, timeAgo } from '@/lib/time';

const PR_SOURCES = new Set(['github_pr', 'gitlab_mr', 'bitbucket_pr']);
const PAGE_SIZES = [10, 20, 50];
type PrState = 'open' | 'merged' | 'closed';

/** One pull request: its newest review, and how many times it was reviewed. */
interface PrRow {
  key: string;
  latest: ScanJob;
  reviews: number;
  title: string;
  number: string | null;
  repo: string;
  author: string | null;
  state: PrState;
}

const repoOf = (name: string) => name.replace(/\s*[#!]\d+$/, '').trim();

/** The repository from the PR's URL (same for manual and automatic reviews), else from its name. Mirrors the backend's repoIdentity. */
function repoIdentity(s: ScanJob): string {
  if (s.pullRequestUrl) {
    try {
      const path = new URL(s.pullRequestUrl).pathname.replace(/^\/+/, '');
      if (path.includes('/-/')) return path.split('/-/')[0];
      const m = /^(.+?)\/(?:pull|pull-requests)\/\d+/.exec(path);
      if (m) return m[1];
    } catch {
      // Not a URL.
    }
  }
  return repoOf(s.sourceName);
}

function toRows(scans: ScanJob[]): PrRow[] {
  const groups = new Map<string, ScanJob[]>();
  for (const s of scans) {
    if (!PR_SOURCES.has(s.sourceType)) continue;
    // One pull request however it was reviewed: manual and automatic GitLab reviews name it differently, but share its URL.
    const key = `${s.sourceType}:${(s.pullRequestUrl || s.sourceName).trim().toLowerCase()}`;
    groups.set(key, [...(groups.get(key) ?? []), s]);
  }
  return [...groups.entries()]
    .map(([key, list]) => {
      const latest = list.reduce((a, b) => (b.createdAt > a.createdAt ? b : a));
      const snap = list.find((s) => s.prSnapshot)?.prSnapshot ?? null;
      const state: PrState = latest.prState ?? (snap?.merged ? 'merged' : snap?.state === 'closed' ? 'closed' : 'open');
      return {
        key,
        latest,
        reviews: list.length,
        title: snap?.title || latest.sourceName,
        number: /[#!](\d+)$/.exec(latest.sourceName)?.[1] ?? null,
        repo: repoIdentity(latest).split('/').pop() ?? latest.sourceName,
        author: snap?.author ?? null,
        state,
      };
    })
    .sort((a, b) => b.latest.createdAt.localeCompare(a.latest.createdAt));
}

const STATE_STYLE: Record<PrState, { label: string; icon: (p: { className?: string }) => React.ReactElement; tone: string; box: string }> = {
  open: { label: 'Open', icon: PullRequestIcon, tone: 'text-[#7fd3a8]', box: 'bg-pass/15 text-[#7fd3a8]' },
  merged: { label: 'Merged', icon: MergeIcon, tone: 'text-[#b9a2ff]', box: 'bg-cobalt/20 text-[#b9a2ff]' },
  closed: { label: 'Closed', icon: XCircleIcon, tone: 'text-muted-on-ink', box: 'bg-ink-line text-muted-on-ink' },
};

/** Where the newest review stands, when it isn't simply "posted". */
function reviewNote(s: ScanJob): { label: string; tone: string } | null {
  if (s.status === 'queued' || s.status === 'processing') return { label: 'Reviewing…', tone: 'text-[#c9b8ff]' };
  if (s.status === 'failed') return { label: 'Review failed', tone: 'text-[#F3B7BF]' };
  if (s.prPublishError) return { label: 'Not posted', tone: 'text-[#F0CE9A]' };
  return null;
}

type Chip = 'repo' | 'blocked' | 'attention' | 'merged';

function pageList(page: number, pages: number): Array<number | '…'> {
  if (pages <= 7) return Array.from({ length: pages }, (_, i) => i);
  const set = new Set([0, pages - 1, page - 1, page, page + 1].filter((p) => p >= 0 && p < pages));
  const sorted = [...set].sort((a, b) => a - b);
  const out: Array<number | '…'> = [];
  sorted.forEach((p, i) => {
    if (i && p - sorted[i - 1] > 1) out.push('…');
    out.push(p);
  });
  return out;
}

export default function ReviewsPage() {
  const [scans, setScans] = useState<ScanJob[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [view, setView] = useState<'open' | 'closed'>('open');
  const [query, setQuery] = useState('');
  const [chips, setChips] = useState<Set<Chip>>(new Set());
  const [size, setSize] = useState(10);
  const [page, setPage] = useState(0);

  const load = useCallback(
    () =>
      listRepositoryScans()
        .then(setScans)
        .catch((err) => setError(err instanceof Error ? err.message : 'Could not load pull requests.')),
    [],
  );

  useEffect(() => {
    load().then(() =>
      // Then ask GitHub about PRs still marked open, in case they were merged or closed without a webhook.
      refreshPrStates()
        .then((r) => {
          if (r.updated > 0) return load();
        })
        .catch(() => {}),
    );
  }, [load]);

  const rows = useMemo(() => toRows(scans ?? []), [scans]);
  const openRows = rows.filter((r) => r.state === 'open');
  const closedRows = rows.filter((r) => r.state !== 'open');
  const base = view === 'open' ? openRows : closedRows;

  // The busiest repository among what's showing, for the "repo is" suggestion.
  const topRepo = useMemo(() => {
    const counts = new Map<string, number>();
    for (const r of base) counts.set(repoIdentity(r.latest), (counts.get(repoIdentity(r.latest)) ?? 0) + 1);
    return [...counts.entries()].sort((a, b) => b[1] - a[1])[0] ?? null;
  }, [base]);

  const q = query.trim().toLowerCase();
  const filtered = base.filter(
    (r) =>
      (!chips.has('repo') || (topRepo && repoIdentity(r.latest) === topRepo[0])) &&
      (!chips.has('blocked') || r.latest.verdict === 'do_not_ship') &&
      (!chips.has('attention') || reviewNote(r.latest) !== null || r.latest.verdict === 'do_not_ship') &&
      (!chips.has('merged') || r.state === 'merged') &&
      (!q || [r.title, r.latest.sourceName, r.author ?? '', r.number ? `#${r.number}` : ''].some((v) => v.toLowerCase().includes(q))),
  );
  const pages = Math.max(1, Math.ceil(filtered.length / size));
  const current = Math.min(page, pages - 1);
  const shown = filtered.slice(current * size, current * size + size);

  const toggle = (c: Chip) => {
    setChips((prev) => {
      const next = new Set(prev);
      if (next.has(c)) next.delete(c);
      else next.add(c);
      return next;
    });
    setPage(0);
  };
  const chipClass = (on: boolean) =>
    `inline-flex cursor-pointer items-center gap-1 rounded-md border px-2.5 py-1 text-[12.5px] ${
      on ? 'border-cobalt bg-cobalt/15 text-white' : 'border-dashed border-ink-line text-muted-on-ink hover:border-[#4a4a4a] hover:text-white'
    }`;

  return (
    <RequireAuth>
      <AppPage
        crumbs={['Code Review', 'Pull requests']}
        actions={
          <>
            <Link href="/app/settings/repositories" className={headerButton}>
              Manage repositories
            </Link>
            <Link href="/app/repository?source=github" className="rounded-md bg-cobalt px-3 py-1.5 text-[13px] font-semibold text-white hover:bg-cobalt-dark">
              Review a pull request
            </Link>
          </>
        }
      >
        {error && <p className="mb-4 rounded-lg border border-critical/40 bg-critical/10 px-4 py-3 text-[13px] text-[#F3B7BF]">{error}</p>}

        <div className="mb-3 flex flex-col gap-2 sm:flex-row">
          <label className="flex flex-1 items-center gap-2 rounded-md border border-ink-line bg-ink-soft px-3 py-2">
            <SearchIcon className="h-4 w-4 text-muted-on-ink" />
            <input
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setPage(0);
              }}
              placeholder="Search pull requests by title, number, repository or author"
              className="min-w-0 flex-1 bg-transparent text-[13.5px] text-white outline-none placeholder:text-muted-on-ink/70"
            />
          </label>
          <div role="tablist" aria-label="Pull request state" className="flex rounded-md border border-ink-line bg-ink-soft p-1">
            {(
              [
                ['open', 'Open', PullRequestIcon, openRows.length],
                ['closed', 'Closed', MergeIcon, closedRows.length],
              ] as const
            ).map(([key, label, Icon, n]) => (
              <button
                key={key}
                role="tab"
                aria-selected={view === key}
                onClick={() => {
                  setView(key);
                  setChips((prev) => new Set([...prev].filter((c) => c !== 'merged')));
                  setPage(0);
                }}
                className={`flex cursor-pointer items-center gap-2 rounded px-3.5 py-1.5 text-[13.5px] ${
                  view === key ? 'bg-ink-line/90 font-medium text-white' : 'text-muted-on-ink hover:text-white'
                }`}
              >
                <Icon className="h-4 w-4" />
                {label}
                <span className="font-mono text-[11px] text-muted-on-ink tabular-nums">{n}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="mb-5 flex flex-wrap items-center gap-2">
          <span className="text-[12.5px] text-muted-on-ink">Suggested</span>
          {topRepo && (
            <button onClick={() => toggle('repo')} className={chipClass(chips.has('repo'))}>
              repo is <span className="max-w-[16rem] truncate text-white">{topRepo[0]}</span>
              <span className="text-muted-on-ink">
                {topRepo[1]} {view}
              </span>
              {chips.has('repo') && <span aria-hidden>×</span>}
            </button>
          )}
          <button onClick={() => toggle('blocked')} className={chipClass(chips.has('blocked'))}>
            verdict is <span className="text-white">do not ship</span>
            {chips.has('blocked') && <span aria-hidden>×</span>}
          </button>
          <button onClick={() => toggle('attention')} className={chipClass(chips.has('attention'))}>
            needs <span className="text-white">attention</span>
            {chips.has('attention') && <span aria-hidden>×</span>}
          </button>
          {view === 'closed' && (
            <button onClick={() => toggle('merged')} className={chipClass(chips.has('merged'))}>
              state is <span className="text-white">merged</span>
              {chips.has('merged') && <span aria-hidden>×</span>}
            </button>
          )}
        </div>

        <div className="overflow-hidden rounded-lg border border-ink-line bg-ink-soft">
          {!scans && !error ? (
            <p className="px-4 py-6 text-sm text-muted-on-ink">Loading…</p>
          ) : !shown.length ? (
            <div className="px-6 py-14 text-center">
              <div className="text-[14px] font-semibold text-white">
                {rows.length ? `No ${view} pull requests${chips.size || q ? ' match' : ''}` : 'No pull request reviews yet'}
              </div>
              <div className="mx-auto mt-1 max-w-md text-[13px] text-muted-on-ink">
                {rows.length
                  ? chips.size || q
                    ? 'Clear a filter or try another search.'
                    : view === 'open'
                      ? 'Every reviewed pull request has been merged or closed.'
                      : 'Merged and closed pull requests show here.'
                  : 'Install the GitHub App or add a repository, and new pull requests are reviewed automatically.'}
              </div>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px]">
                <thead className="border-b border-ink-line bg-ink/40">
                  <tr className="text-left font-mono text-[11.5px] text-muted-on-ink">
                    <th className="px-4 py-3 font-normal">Pull Request</th>
                    <th className="px-4 py-3 font-normal">Verdict</th>
                    <th className="px-4 py-3 font-normal">Merge status</th>
                    <th className="px-4 py-3 text-right font-normal">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {shown.map((r) => {
                    const st = STATE_STYLE[r.state];
                    const StateIcon = st.icon;
                    const note = reviewNote(r.latest);
                    return (
                      <tr key={r.key} className="border-b border-ink-line last:border-b-0 hover:bg-ink-line/25">
                        <td className="px-4 py-3.5">
                          <div className="flex items-start gap-3">
                            <span className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-md ${st.box}`}>
                              <StateIcon className="h-4 w-4" />
                            </span>
                            <div className="min-w-0">
                              <Link href={`/app/repository/${r.latest.id}`} className="block truncate text-[14px] font-medium text-white hover:underline">
                                {r.title}
                              </Link>
                              <div className="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-[12.5px] text-muted-on-ink">
                                {r.number && <span>#{r.number}</span>}
                                <span aria-hidden>·</span>
                                <span>{r.repo}</span>
                                {r.author && (
                                  <>
                                    <span aria-hidden>·</span>
                                    <span>{r.author}</span>
                                  </>
                                )}
                                <span aria-hidden>·</span>
                                <span title={formatDateTime(r.latest.createdAt)}>{timeAgo(r.latest.createdAt)}</span>
                                {r.reviews > 1 && (
                                  <>
                                    <span aria-hidden>·</span>
                                    <span>{r.reviews} reviews</span>
                                  </>
                                )}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3.5">
                          {r.latest.verdict ? <VerdictBadge verdict={r.latest.verdict} /> : <span className="text-[12px] text-muted-on-ink">—</span>}
                          {note && <div className={`mt-1 text-[11.5px] ${note.tone}`}>{note.label}</div>}
                        </td>
                        <td className="px-4 py-3.5">
                          <span className="inline-flex items-center gap-2 text-[13px] text-[#d4d4d4]">
                            <span className={`flex h-6 w-6 items-center justify-center rounded-full border border-ink-line ${st.tone}`}>
                              <StateIcon className="h-3.5 w-3.5" />
                            </span>
                            {st.label}
                          </span>
                        </td>
                        <td className="px-4 py-3.5 text-right">
                          <span className="inline-flex items-center gap-3 text-[12.5px]">
                            <Link href={`/app/repository/${r.latest.id}`} className="text-[#c9b8ff] hover:underline">
                              Report
                            </Link>
                            {r.latest.pullRequestUrl && (
                              <a href={r.latest.pullRequestUrl} target="_blank" rel="noreferrer" className="text-muted-on-ink hover:text-white">
                                Open ↗
                              </a>
                            )}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {filtered.length > 0 && (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 text-[12.5px] text-muted-on-ink">
            <span className="flex items-center gap-2">
              <select
                value={size}
                onChange={(e) => {
                  setSize(Number(e.target.value));
                  setPage(0);
                }}
                aria-label="Rows per page"
                className="rounded-md border border-ink-line bg-ink-soft px-2 py-1 text-[12.5px] text-white outline-none"
              >
                {PAGE_SIZES.map((n) => (
                  <option key={n} value={n}>
                    {n}
                  </option>
                ))}
              </select>
              {current * size + 1}–{Math.min(filtered.length, current * size + size)} of {filtered.length}
            </span>
            {pages > 1 && (
              <span className="flex items-center gap-1">
                <button onClick={() => setPage(current - 1)} disabled={current === 0} aria-label="Previous page" className="cursor-pointer rounded-md border border-ink-line bg-ink-soft px-2.5 py-1 disabled:cursor-default disabled:opacity-40">
                  ‹
                </button>
                {pageList(current, pages).map((p, i) =>
                  p === '…' ? (
                    <span key={`gap-${i}`} className="px-1.5">
                      …
                    </span>
                  ) : (
                    <button
                      key={p}
                      onClick={() => setPage(p)}
                      aria-current={p === current ? 'page' : undefined}
                      className={`min-w-[30px] cursor-pointer rounded-md px-2 py-1 tabular-nums ${p === current ? 'bg-ink-line text-white' : 'hover:text-white'}`}
                    >
                      {p + 1}
                    </button>
                  ),
                )}
                <button onClick={() => setPage(current + 1)} disabled={current >= pages - 1} aria-label="Next page" className="cursor-pointer rounded-md border border-ink-line bg-ink-soft px-2.5 py-1 disabled:cursor-default disabled:opacity-40">
                  ›
                </button>
              </span>
            )}
          </div>
        )}
      </AppPage>
    </RequireAuth>
  );
}

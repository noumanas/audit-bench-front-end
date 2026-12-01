'use client';

import { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { RequireAuth } from '@/components/RequireAuth';
import { getAnalyticsOverview, getAnalyticsTrend, getPrReviewReport } from '@/lib/api';
import type { AnalyticsOverview, AnalyticsTrend, FindingsReport, PrReviewReport, ReportSeverity } from '@/lib/types';
import { AppPage, SectionTitle, downloadCsv, filterSelect, headerButton } from '@/components/AppPage';
import { FindingsExplorer, ReportFilters } from '@/components/analytics/FindingsExplorer';
import { DayBarChart, DayLineChart } from '@/components/analytics/DayCharts';
import { SeverityStackChart } from '@/components/analytics/SeverityStackChart';
import { ActivityBarChart } from '@/components/analytics/ActivityBarChart';
import { UsageStrip } from '@/components/UsageStrip';
import {
  AlertIcon,
  ArrowRightIcon,
  ChatIcon,
  CheckIcon,
  ClockIcon,
  DownloadIcon,
  PullRequestIcon,
  ShieldIcon,
} from '@/components/icons';

const TABS = [
  { key: 'reviews', label: 'PR Reviews' },
  { key: 'bugs', label: 'Bugs Caught' },
  { key: 'usage', label: 'Usage' },
] as const;
type Tab = (typeof TABS)[number]['key'];

/** "45s", "3m 20s", "1h 5m". */
function formatDuration(seconds: number | null): string {
  if (seconds === null) return '–';
  const s = Math.round(seconds);
  if (s < 60) return `${s}s`;
  if (s < 3600) return `${Math.floor(s / 60)}m${s % 60 ? ` ${s % 60}s` : ''}`;
  return `${Math.floor(s / 3600)}h ${Math.round((s % 3600) / 60)}m`;
}

/** Change against the previous window; null when there's nothing to compare with. */
function change(current: number | null, previous: number | null): number | null {
  if (current === null || previous === null || previous === 0) return null;
  return Math.round(((current - previous) / previous) * 100);
}

function Delta({ pct, goodWhen }: { pct: number | null; goodWhen: 'up' | 'down' }) {
  if (pct === null) return null;
  const good = pct === 0 ? null : (pct > 0) === (goodWhen === 'up');
  const tone = good === null ? 'bg-ink-line text-muted-on-ink' : good ? 'bg-pass/15 text-[#7fd3a8]' : 'bg-critical/15 text-[#f3a0aa]';
  return (
    <span className={`rounded px-1.5 py-0.5 font-mono text-[11.5px] tabular-nums ${tone}`} title="Compared with the previous period of the same length">
      {pct > 0 ? '+' : ''}
      {pct}%
    </span>
  );
}

function KpiTile({ label, value, delta, href }: { label: string; value: string | number; delta?: React.ReactNode; href?: string }) {
  const body = (
    <div className="h-full rounded-lg border border-ink-line bg-ink-soft px-4 py-3.5 transition-colors hover:border-[#3d3d3d]">
      <div className="flex items-center justify-between text-[12.5px] text-muted-on-ink">
        {label}
        {href && <ArrowRightIcon className="h-3.5 w-3.5 -rotate-45" />}
      </div>
      <div className="mt-2.5 flex items-center gap-2.5">
        <span className="text-[28px] leading-none font-light text-white tabular-nums">{value}</span>
        {delta}
      </div>
    </div>
  );
  return href ? (
    <Link href={href} className="block">
      {body}
    </Link>
  ) : (
    body
  );
}

const ICON_TONE: Record<string, string> = {
  purple: 'bg-cobalt/20 text-[#b9a2ff]',
  red: 'bg-critical/20 text-[#f3a0aa]',
  green: 'bg-pass/20 text-[#7fd3a8]',
  orange: 'bg-high/20 text-[#f5c08a]',
  blue: 'bg-low/25 text-[#9cc4f0]',
};

/** A breakdown card: icon and title with a selector, the headline number, a chart, and a ranked list. */
function BreakdownCard({
  icon: Icon,
  tone,
  title,
  control,
  value,
  children,
  listTitle,
  list,
  format = (v) => String(v),
}: {
  icon: (p: { className?: string }) => React.ReactElement;
  tone: keyof typeof ICON_TONE;
  title: string;
  control?: React.ReactNode;
  value: React.ReactNode;
  children: React.ReactNode;
  listTitle?: string;
  list?: Array<{ repo: string; value: number }>;
  format?: (v: number) => string;
}) {
  // The longest bar's value, worked out once for the whole list.
  const max = Math.max(1, ...(list ?? []).map((x) => x.value));
  return (
    <div className="flex flex-col overflow-hidden rounded-lg border border-ink-line bg-ink-soft">
      <div className="p-4">
        <div className="flex items-center gap-2.5">
          <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-md ${ICON_TONE[tone]}`}>
            <Icon className="h-4 w-4" />
          </span>
          <h3 className="min-w-0 flex-1 truncate text-[14px] font-medium text-white">{title}</h3>
          {control}
        </div>
        <div className="mt-3 mb-2 text-[28px] leading-none font-light text-white tabular-nums">{value}</div>
        {children}
      </div>
      {listTitle && (
        <div className="mt-auto border-t border-ink-line p-4">
          <div className="mb-2 text-[12.5px] text-muted-on-ink">{listTitle}</div>
          {list && list.length ? (
            <ul className="space-y-1.5">
              {list.map((r) => {
                return (
                  <li key={r.repo} className="flex items-center gap-3 text-[12.5px]">
                    <span className="w-2/5 min-w-0 truncate text-white" title={r.repo}>
                      {r.repo}
                    </span>
                    <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-ink-line">
                      <span className="block h-full rounded-full bg-cobalt" style={{ width: `${Math.max(4, (r.value / max) * 100)}%` }} />
                    </span>
                    <span className="w-14 text-right font-mono text-muted-on-ink tabular-nums">{format(r.value)}</span>
                  </li>
                );
              })}
            </ul>
          ) : (
            <div className="rounded-md border border-dashed border-ink-line py-6 text-center text-[13px] text-muted-on-ink">No data available</div>
          )}
        </div>
      )}
    </div>
  );
}

const cardSelect = `${filterSelect} py-1 text-[12.5px]`;

function ReviewsTab({ report }: { report: PrReviewReport | null }) {
  const [prMetric, setPrMetric] = useState<'pullRequests' | 'reviews'>('pullRequests');
  const [severity, setSeverity] = useState<ReportSeverity | 'all'>('all');
  const [rating, setRating] = useState<'all' | 'up' | 'down'>('all');
  if (!report) return <p className="text-sm text-muted-on-ink">Loading…</p>;
  const { current: c, previous: p } = report;
  const severities: ReportSeverity[] = severity === 'all' ? ['critical', 'high', 'medium', 'low'] : [severity];
  const bugTotal = report.byDay.reduce((n, d) => n + severities.reduce((m, s) => m + d[s], 0), 0);
  const verdictTotal = report.verdicts.pass + report.verdicts.needs_work + report.verdicts.do_not_ship;
  const ratingTotal = rating === 'all' ? report.ratings.up + report.ratings.down : report.ratings[rating];

  return (
    <>
      {report.truncated && (
        <p className="mb-4 text-[12.5px] text-[#F0CE9A]">
          This window holds more activity than one report reads, so these numbers are partial. Pick a shorter window or a single repository.
        </p>
      )}
      <SectionTitle>Overview</SectionTitle>
      <div className="mb-8 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <KpiTile label="Pull requests" value={c.pullRequests} delta={<Delta pct={change(c.pullRequests, p.pullRequests)} goodWhen="up" />} />
        <KpiTile label="Reviews" value={c.reviews} delta={<Delta pct={change(c.reviews, p.reviews)} goodWhen="up" />} />
        <KpiTile
          label="Avg. review time"
          value={formatDuration(c.avgReviewSeconds)}
          delta={<Delta pct={change(c.avgReviewSeconds, p.avgReviewSeconds)} goodWhen="down" />}
        />
        <KpiTile label="Bugs caught" value={c.bugsCaught} delta={<Delta pct={change(c.bugsCaught, p.bugsCaught)} goodWhen="up" />} href="/app/analytics?tab=bugs" />
      </div>

      <SectionTitle>Breakdown</SectionTitle>
      <div className="mb-4 grid gap-4 lg:grid-cols-2 2xl:grid-cols-3">
        <BreakdownCard
          icon={PullRequestIcon}
          tone="purple"
          title="PRs reviewed by Audit Bench Ai"
          control={
            <select value={prMetric} onChange={(e) => setPrMetric(e.target.value as typeof prMetric)} aria-label="Measure" className={cardSelect}>
              <option value="pullRequests">PRs reviewed</option>
              <option value="reviews">Review runs</option>
            </select>
          }
          value={c[prMetric]}
          listTitle="Top repos by review count"
          list={report.topRepos.byReviews}
        >
          <DayBarChart label="Pull requests reviewed per day" points={report.byDay.map((d) => ({ date: d.date, value: d[prMetric] }))} />
        </BreakdownCard>

        <BreakdownCard
          icon={AlertIcon}
          tone="red"
          title="Bugs caught"
          control={
            <select value={severity} onChange={(e) => setSeverity(e.target.value as typeof severity)} aria-label="Severity" className={cardSelect}>
              <option value="all">All severity</option>
              <option value="critical">Critical</option>
              <option value="high">High</option>
              <option value="medium">Medium</option>
              <option value="low">Low</option>
            </select>
          }
          value={bugTotal}
          listTitle="Repos with most bugs"
          list={report.topRepos.byBugs}
        >
          <SeverityStackChart days={report.byDay} severities={severities} />
        </BreakdownCard>

        <BreakdownCard
          icon={ClockIcon}
          tone="green"
          title="Average review time"
          control={<span className="rounded-md border border-ink-line px-2.5 py-1 text-[12.5px] text-muted-on-ink">Mean</span>}
          value={formatDuration(c.avgReviewSeconds)}
          listTitle="Slowest repos by review time"
          list={report.topRepos.byReviewTime}
          format={formatDuration}
        >
          <DayLineChart label="Average review time per day" format={formatDuration} points={report.byDay.map((d) => ({ date: d.date, value: d.avgReviewSeconds }))} />
        </BreakdownCard>

        <BreakdownCard icon={ShieldIcon} tone="orange" title="Verdicts" value={verdictTotal}>
          <div className="mt-3 space-y-2.5">
            {(
              [
                ['pass', 'Ship it', 'bg-pass'],
                ['needs_work', 'Needs work', 'bg-high'],
                ['do_not_ship', 'Do not ship', 'bg-critical'],
              ] as const
            ).map(([key, label, color]) => (
              <div key={key} className="flex items-center gap-3 text-[12.5px]">
                <span className="w-24 text-muted-on-ink">{label}</span>
                <span className="h-2 flex-1 overflow-hidden rounded-full bg-ink-line">
                  <span className={`block h-full rounded-full ${color}`} style={{ width: `${verdictTotal ? (report.verdicts[key] / verdictTotal) * 100 : 0}%` }} />
                </span>
                <span className="w-10 text-right font-mono text-white tabular-nums">{report.verdicts[key]}</span>
              </div>
            ))}
          </div>
        </BreakdownCard>

        <BreakdownCard
          icon={CheckIcon}
          tone="green"
          title="Addressed rate"
          control={
            <span className="text-[11.5px] text-muted-on-ink" title="Of findings on pull requests that closed: the share fixed, resolved or 👍.">
              ⓘ
            </span>
          }
          value={report.addressed.rate === null ? '–' : `${Math.round(report.addressed.rate * 100)}%`}
        >
          <DayBarChart
            label="Findings addressed per day"
            points={report.addressed.byDay.map((d) => ({ date: d.date, value: d.accepted }))}
          />
          <p className="mt-1 text-[12px] text-muted-on-ink">
            {report.addressed.accepted} addressed · {report.addressed.dismissed} dismissed · {report.addressed.ignored} ignored, on closed pull requests.
          </p>
        </BreakdownCard>

        <BreakdownCard
          icon={ChatIcon}
          tone="blue"
          title="Comment ratings"
          control={
            <select value={rating} onChange={(e) => setRating(e.target.value as typeof rating)} aria-label="Rating" className={cardSelect}>
              <option value="all">All</option>
              <option value="up">👍 Helpful</option>
              <option value="down">👎 Not helpful</option>
            </select>
          }
          value={ratingTotal}
        >
          <DayBarChart
            label="Comment ratings per day"
            points={report.ratings.byDay.map((d) => ({ date: d.date, value: rating === 'all' ? d.up + d.down : d[rating] }))}
          />
          <p className="mt-1 text-[12px] text-muted-on-ink">
            👍 {report.ratings.up} · 👎 {report.ratings.down} on inline comments, collected when pull requests close.
          </p>
        </BreakdownCard>
      </div>
    </>
  );
}

function UsageTab({ overview, trend }: { overview: AnalyticsOverview | null; trend: AnalyticsTrend | null }) {
  const t = overview?.totals;
  return (
    <>
      <SectionTitle>Plan</SectionTitle>
      <div className="mb-8">
        <UsageStrip planHref="/app/settings/billing" />
      </div>
      {!t ? (
        <p className="text-sm text-muted-on-ink">Loading…</p>
      ) : (
        <>
          <SectionTitle>Overview</SectionTitle>
          <div className="mb-8 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <KpiTile label="File audits" value={t.audits} />
            <KpiTile label="Scans & reviews" value={t.scans} />
            <KpiTile label="AI reviews" value={t.freshAiCalls} />
            <KpiTile label="Saved by the cache" value={`${t.cacheSavingsPct}%`} />
          </div>
          <SectionTitle>Daily activity</SectionTitle>
          <div className="rounded-lg border border-ink-line bg-ink-soft p-4">{trend && <ActivityBarChart points={trend.points} />}</div>
          <p className="mt-3 text-[12.5px] text-muted-on-ink">
            {t.cachedHits} files answered from the cache and {t.localOnlySkips} cleared by local checks, without an AI call.{' '}
            <Link href="/app/settings/billing" className="text-[#a58bff] hover:underline">
              Compare plans
            </Link>
          </p>
        </>
      )}
    </>
  );
}

function AnalyticsInner() {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const raw = params.get('tab');
  const tab: Tab = TABS.some((t) => t.key === raw) ? (raw as Tab) : 'reviews';
  const [days, setDays] = useState(30);
  const [repo, setRepo] = useState('');
  const [prReport, setPrReport] = useState<PrReviewReport | null>(null);
  const [findings, setFindings] = useState<FindingsReport | null>(null);
  const [overview, setOverview] = useState<AnalyticsOverview | null>(null);
  const [trend, setTrend] = useState<AnalyticsTrend | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let live = true;
    const fail = (err: unknown) => live && setError(err instanceof Error ? err.message : 'Could not load analytics.');
    if (tab === 'reviews') getPrReviewReport(days, repo || undefined).then((r) => live && (setPrReport(r), setError(null)), fail);
    if (tab === 'usage')
      Promise.all([getAnalyticsOverview(days), getAnalyticsTrend(days)]).then(([o, t]) => live && (setOverview(o), setTrend(t), setError(null)), fail);
    return () => {
      live = false;
    };
  }, [tab, days, repo]);

  const exportCsv = () => {
    const stamp = new Date().toISOString().slice(0, 10);
    if (tab === 'reviews' && prReport) {
      downloadCsv(
        `pr-reviews-${days}d-${stamp}.csv`,
        prReport.byDay.map((d) => ({
          date: d.date,
          pull_requests: d.pullRequests,
          reviews: d.reviews,
          bugs: d.bugs,
          critical: d.critical,
          high: d.high,
          medium: d.medium,
          low: d.low,
          avg_review_seconds: d.avgReviewSeconds,
        })),
      );
    } else if (tab === 'bugs' && findings) {
      downloadCsv(
        `bugs-caught-${days}d-${stamp}.csv`,
        findings.findings.map((f) => ({
          date: f.createdAt,
          title: f.title,
          severity: f.severity,
          category: f.category,
          file: f.path,
          line: f.line,
          review: f.sourceName,
          status: f.status,
          verification: f.verification ?? '',
        })),
      );
    } else if (tab === 'usage' && trend) {
      downloadCsv(`usage-${days}d-${stamp}.csv`, trend.points.map((p) => ({ date: p.date, audits: p.audits, scans: p.scans })));
    }
  };
  const canExport = (tab === 'reviews' && prReport) || (tab === 'bugs' && findings?.findings.length) || (tab === 'usage' && trend);

  return (
    <AppPage
      crumbs={['Analytics', TABS.find((t) => t.key === tab)!.label]}
      actions={
        <button onClick={exportCsv} disabled={!canExport} className={headerButton}>
          <DownloadIcon className="h-4 w-4" />
          Export
        </button>
      }
      tabs={[...TABS]}
      activeTab={tab}
      onTab={(k) => router.replace(`${pathname}?tab=${k}`, { scroll: false })}
      filters={
        tab === 'usage' ? (
          <select value={days} onChange={(e) => setDays(Number(e.target.value))} aria-label="Time window" className={filterSelect}>
            <option value={7}>Last 7 days</option>
            <option value={30}>Last 30 days</option>
            <option value={90}>Last 90 days</option>
          </select>
        ) : (
          <ReportFilters repo={repo} onRepo={setRepo} days={days} onDays={setDays} />
        )
      }
    >
      {error && <p className="mb-4 rounded-lg border border-critical/40 bg-critical/10 px-4 py-3 text-[13px] text-[#F3B7BF]">{error}</p>}
      {tab === 'reviews' && <ReviewsTab report={prReport} />}
      {tab === 'bugs' && <FindingsExplorer scope="all" days={days} repo={repo} onLoaded={setFindings} />}
      {tab === 'usage' && <UsageTab overview={overview} trend={trend} />}
    </AppPage>
  );
}

export default function AnalyticsPage() {
  return (
    <RequireAuth>
      <Suspense fallback={<div className="px-8 py-8 text-sm text-muted-on-ink">Loading…</div>}>
        <AnalyticsInner />
      </Suspense>
    </RequireAuth>
  );
}

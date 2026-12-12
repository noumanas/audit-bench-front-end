'use client';

import { useEffect, useMemo, useRef, useState } from 'react';

export type CalendarDay = { date: string; runs: number; aiRuns: number };

/** Empty cell, then four steps of brand purple — dark to bright, readable on the ink background. */
const LEVELS = ['#1e1e1e', '#3a2a7a', '#5434b8', '#7546f4', '#a98bff'];
const CELL = 10;
const GAP = 2;
const STEP = CELL + GAP;
const LEFT = 26; // room for the Mon / Wed / Fri labels
const TOP = 16; // room for the month labels
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

const utc = (date: string) => new Date(`${date}T00:00:00Z`);
const longDate = (date: string) =>
  utc(date).toLocaleDateString(undefined, {
    month: 'long',
    day: 'numeric',
    timeZone: 'UTC',
  });

/** GitHub buckets by quartiles of the busiest day, so one huge day doesn't wash out the rest. */
function level(runs: number, max: number): number {
  if (runs <= 0) return 0;
  return Math.min(4, Math.max(1, Math.ceil((runs / max) * 4)));
}

/**
 * A GitHub-style contribution calendar: one square per day, weeks as
 * columns (Sunday on top), shaded by how many audits and scans ran that day.
 * `days` must start on a Sunday; the last column may be partial.
 */
export function ContributionCalendar({ days }: { days: CalendarDay[] }) {
  const scroller = useRef<HTMLDivElement>(null);
  const [hover, setHover] = useState<{
    day: CalendarDay;
    x: number;
    y: number;
  } | null>(null);

  const { weeks, months, max, total, ai, activeDays } = useMemo(() => {
    const weeks: CalendarDay[][] = [];
    days.forEach((d, i) => {
      if (i % 7 === 0) weeks.push([]);
      weeks[weeks.length - 1].push(d);
    });
    // A month label sits over the first week that starts in that month,
    // skipped when it would crowd the previous label (GitHub does the same).
    const months: { x: number; label: string }[] = [];
    let last = -1;
    weeks.forEach((w, i) => {
      const m = utc(w[0].date).getUTCMonth();
      if (m !== last) {
        if (!months.length || i - (months.at(-1)!.x - LEFT) / STEP >= 3) {
          months.push({ x: LEFT + i * STEP, label: MONTHS[m] });
        }
        last = m;
      }
    });
    return {
      weeks,
      months,
      max: Math.max(1, ...days.map((d) => d.runs)),
      total: days.reduce((s, d) => s + d.runs, 0),
      ai: days.reduce((s, d) => s + d.aiRuns, 0),
      activeDays: days.filter((d) => d.runs > 0).length,
    };
  }, [days]);

  // Like GitHub on a narrow screen: open scrolled to the most recent weeks.
  useEffect(() => {
    const el = scroller.current;
    if (el) el.scrollLeft = el.scrollWidth;
  }, [days]);

  const width = LEFT + weeks.length * STEP;
  const height = TOP + 7 * STEP;

  return (
    <div className="rounded-lg border border-ink-line bg-ink-soft">
      <div className="flex flex-wrap items-baseline justify-between gap-2 px-3.5 pt-3">
        <h4 className="text-[13px] text-white">
          <span className="font-semibold">{total.toLocaleString()}</span> {total === 1 ? 'run' : 'runs'} in the last
          year
        </h4>
        <span className="text-[11px] text-muted-on-ink">
          {ai.toLocaleString()} used AI · active on {activeDays} {activeDays === 1 ? 'day' : 'days'}
        </span>
      </div>

      <div ref={scroller} className="relative overflow-x-auto px-3.5 pt-2 pb-1">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          width={width}
          height={height}
          className="block"
          role="img"
          aria-label={`${total} runs in the last year, ${ai} used AI`}
          onMouseLeave={() => setHover(null)}
        >
          {months.map((m) => (
            <text key={`${m.x}`} x={m.x} y={10} className="fill-muted-on-ink" fontSize="9">
              {m.label}
            </text>
          ))}
          {[
            ['Mon', 1],
            ['Wed', 3],
            ['Fri', 5],
          ].map(([label, row]) => (
            <text
              key={label}
              x={0}
              y={TOP + (row as number) * STEP + CELL - 1}
              className="fill-muted-on-ink"
              fontSize="9"
            >
              {label}
            </text>
          ))}
          {weeks.map((week, wi) =>
            week.map((d, di) => (
              <rect
                key={d.date}
                x={LEFT + wi * STEP}
                y={TOP + di * STEP}
                width={CELL}
                height={CELL}
                rx="2"
                fill={LEVELS[level(d.runs, max)]}
                stroke={hover?.day.date === d.date ? '#ffffff' : 'rgba(255,255,255,0.04)'}
                strokeWidth="1"
                onMouseEnter={(e) => {
                  // Position in the scroller's content box, which the tooltip scrolls with.
                  const el = scroller.current;
                  if (!el) return;
                  const box = el.getBoundingClientRect();
                  const cell = (e.target as SVGRectElement).getBoundingClientRect();
                  setHover({
                    day: d,
                    x: cell.left - box.left + el.scrollLeft + cell.width / 2,
                    y: cell.top - box.top,
                  });
                }}
              >
                <title>{`${d.runs === 0 ? 'No' : d.runs} ${d.runs === 1 ? 'run' : 'runs'} on ${longDate(d.date)}`}</title>
              </rect>
            )),
          )}
        </svg>
        {hover && (
          <div
            className="pointer-events-none absolute z-10 -translate-x-1/2 -translate-y-full rounded-md bg-[#2a2a2a] px-2 py-1 text-[11px] whitespace-nowrap text-white shadow-lg"
            style={{ left: hover.x, top: hover.y - 4 }}
          >
            <span className="font-semibold">
              {hover.day.runs === 0 ? 'No' : hover.day.runs} {hover.day.runs === 1 ? 'run' : 'runs'}
            </span>
            {hover.day.aiRuns > 0 && <span className="text-[#c5b3ff]"> ({hover.day.aiRuns} with AI)</span>} on{' '}
            {longDate(hover.day.date)}
          </div>
        )}
      </div>

      <div className="flex items-center justify-between gap-2 px-3.5 pb-3 text-[11px] text-muted-on-ink">
        <span>Audits and scans per day (UTC)</span>
        <span className="flex items-center gap-1">
          Less
          {LEVELS.map((c) => (
            <span key={c} className="inline-block h-2.5 w-2.5 rounded-[2px]" style={{ background: c }} />
          ))}
          More
        </span>
      </div>
    </div>
  );
}

/**
 * Fallback for an API that predates the calendar field: lay the 30-day
 * series onto a year-long grid so the calendar still renders (older days empty).
 */
export function calendarFromDaily(daily: { date: string; audits: number; scans: number; aiRuns: number }[]) {
  const today = daily.at(-1)?.date ?? new Date().toISOString().slice(0, 10);
  const end = utc(today);
  const start = new Date(end.getTime() - (end.getUTCDay() + 52 * 7) * 86_400_000);
  const byDate = new Map(daily.map((d) => [d.date, d]));
  const out: CalendarDay[] = [];
  for (let t = start.getTime(); t <= end.getTime(); t += 86_400_000) {
    const date = new Date(t).toISOString().slice(0, 10);
    const d = byDate.get(date);
    out.push({
      date,
      runs: d ? d.audits + d.scans : 0,
      aiRuns: d?.aiRuns ?? 0,
    });
  }
  return out;
}

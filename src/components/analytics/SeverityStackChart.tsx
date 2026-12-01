'use client';

import { useMemo, useState } from 'react';
import type { ReportSeverity } from '@/lib/types';
import { formatShortDate, pickTickIndices, useChartWidth } from './useChartWidth';

/**
 * Chart colours for severity, re-stepped from the badge colours so adjacent
 * segments stay distinguishable on the dark surface (validated: lightness
 * band, chroma, CVD ΔE 7.3 with gaps + legend as secondary encoding, normal-
 * vision ΔE 15.9). Critical is low-contrast against the surface, so the
 * findings table below the chart is its text alternative.
 */
export const SEVERITY_CHART_COLOR: Record<ReportSeverity, string> = {
  critical: '#b21f41',
  high: '#cb6620',
  medium: '#9ca73e',
  low: '#4c88d3',
};
const ORDER: ReportSeverity[] = ['critical', 'high', 'medium', 'low'];
const LABEL: Record<ReportSeverity, string> = { critical: 'Critical', high: 'High', medium: 'Medium', low: 'Low' };

const HEIGHT = 180;
const PAD = { top: 14, right: 8, bottom: 26, left: 30 };
const GAP = 2;

type Day = { date: string } & Record<ReportSeverity, number>;

/** New findings per day, stacked by severity (critical at the base), with a per-day tooltip. */
export function SeverityStackChart({ days, severities = ORDER }: { days: Day[]; severities?: ReportSeverity[] }) {
  const [ref, width] = useChartWidth(720);
  const [hover, setHover] = useState<number | null>(null);

  const plotW = Math.max(0, width - PAD.left - PAD.right);
  const plotH = HEIGHT - PAD.top - PAD.bottom;
  const totals = days.map((d) => severities.reduce((n, s) => n + d[s], 0));
  const max = Math.max(1, ...totals);
  const step = max <= 5 ? 1 : max <= 20 ? 5 : Math.ceil(max / 4 / 5) * 5;
  const yMax = Math.ceil(max / step) * step;
  const band = days.length ? plotW / days.length : 0;
  const barW = Math.max(2, Math.min(22, band * 0.62));
  const y = (v: number) => (v / yMax) * plotH;
  const ticks = useMemo(() => pickTickIndices(days.length, Math.min(7, days.length)), [days.length]);
  const gridValues = Array.from({ length: Math.floor(yMax / step) + 1 }, (_, i) => i * step);

  if (!totals.some((t) => t > 0)) {
    return (
      <div ref={ref} className="flex items-center justify-center text-sm text-muted-on-ink" style={{ height: HEIGHT }}>
        No findings in this window.
      </div>
    );
  }

  const hovered = hover !== null ? days[hover] : null;
  const tipLeft = hover !== null ? Math.min(Math.max(PAD.left + hover * band + band / 2, 70), width - 70) : 0;

  return (
    <div>
      <div ref={ref} className="relative w-full" onMouseLeave={() => setHover(null)}>
        <svg width={width} height={HEIGHT} role="img" aria-label="New findings per day by severity">
          {gridValues.map((v) => (
            <g key={v}>
              <line x1={PAD.left} x2={width - PAD.right} y1={PAD.top + plotH - y(v)} y2={PAD.top + plotH - y(v)} stroke="#303030" strokeWidth={1} strokeDasharray={v === 0 ? undefined : '2 4'} />
              <text x={PAD.left - 8} y={PAD.top + plotH - y(v) + 3.5} textAnchor="end" fontSize={10} fill="#adadad">
                {v}
              </text>
            </g>
          ))}
          {days.map((d, i) => {
            const x = PAD.left + i * band + (band - barW) / 2;
            let base = PAD.top + plotH;
            const segs = severities.filter((s) => d[s] > 0);
            return (
              <g key={d.date} opacity={hover === null || hover === i ? 1 : 0.45}>
                {segs.map((s, j) => {
                  const h = Math.max(1, y(d[s]) - (j < segs.length - 1 ? GAP : 0));
                  const top = base - h;
                  base = top - (j < segs.length - 1 ? GAP : 0);
                  const last = j === segs.length - 1;
                  // Only the data end (top of the stack) is rounded; the base stays square on the axis.
                  const r = last ? Math.min(4, barW / 2, h) : 0;
                  return (
                    <path
                      key={s}
                      fill={SEVERITY_CHART_COLOR[s]}
                      d={`M${x},${top + h} V${top + r} Q${x},${top} ${x + r},${top} H${x + barW - r} Q${x + barW},${top} ${x + barW},${top + r} V${top + h} Z`}
                    />
                  );
                })}
                {/* Hit target: the whole day column, larger than the bar. */}
                <rect x={PAD.left + i * band} y={PAD.top} width={band} height={plotH} fill="transparent" onMouseEnter={() => setHover(i)} />
              </g>
            );
          })}
          {ticks.map((i) => (
            <text key={i} x={PAD.left + i * band + band / 2} y={HEIGHT - 8} textAnchor="middle" fontSize={10} fill="#adadad">
              {formatShortDate(days[i].date)}
            </text>
          ))}
        </svg>
        {hovered && (
          <div
            className="pointer-events-none absolute top-0 z-10 -translate-x-1/2 rounded-md border border-ink-line bg-ink px-3 py-2 text-[12px] shadow-xl"
            style={{ left: tipLeft }}
          >
            <div className="mb-1 font-mono text-[11px] text-muted-on-ink">{formatShortDate(hovered.date)}</div>
            {severities.map((s) => (
              <div key={s} className="flex items-center gap-2 text-white">
                <span className="h-2 w-2 rounded-sm" style={{ background: SEVERITY_CHART_COLOR[s] }} />
                <span className="w-16 text-muted-on-ink">{LABEL[s]}</span>
                <span className="ml-auto font-mono tabular-nums">{hovered[s]}</span>
              </div>
            ))}
          </div>
        )}
      </div>
      <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1" aria-label="Legend">
        {severities.map((s) => (
          <span key={s} className="flex items-center gap-1.5 text-[11.5px] text-muted-on-ink">
            <span className="h-2.5 w-2.5 rounded-sm" style={{ background: SEVERITY_CHART_COLOR[s] }} />
            {LABEL[s]}
          </span>
        ))}
      </div>
    </div>
  );
}

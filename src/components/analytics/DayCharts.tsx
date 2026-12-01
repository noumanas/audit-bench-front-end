'use client';

import { useState } from 'react';
import { formatShortDate, pickTickIndices, useChartWidth } from './useChartWidth';

const HEIGHT = 150;
const PAD = { top: 12, right: 8, bottom: 24, left: 34 };
const BAR = '#7546f4';
const LINE = '#a58bff';

type Point = { date: string; value: number | null };

function niceMax(max: number) {
  if (max <= 4) return Math.max(1, Math.ceil(max));
  const step = Math.pow(10, Math.floor(Math.log10(max)));
  return Math.ceil(max / step) * step;
}

function Tooltip({ left, date, value }: { left: number; date: string; value: string }) {
  return (
    <div
      className="pointer-events-none absolute top-0 z-10 -translate-x-1/2 rounded-md border border-ink-line bg-ink px-2.5 py-1.5 text-[12px] shadow-xl"
      style={{ left }}
    >
      <div className="font-mono text-[10.5px] text-muted-on-ink">{formatShortDate(date)}</div>
      <div className="font-mono text-white tabular-nums">{value}</div>
    </div>
  );
}

function Axes({ width, plotH, yMax, format, points }: { width: number; plotH: number; yMax: number; format: (v: number) => string; points: Point[] }) {
  const band = (width - PAD.left - PAD.right) / Math.max(1, points.length);
  const ticks = pickTickIndices(points.length, Math.min(6, points.length));
  return (
    <>
      {[0, yMax / 2, yMax].map((v) => (
        <g key={v}>
          <line x1={PAD.left} x2={width - PAD.right} y1={PAD.top + plotH - (v / yMax) * plotH} y2={PAD.top + plotH - (v / yMax) * plotH} stroke="#303030" strokeDasharray={v ? '2 4' : undefined} />
          <text x={PAD.left - 6} y={PAD.top + plotH - (v / yMax) * plotH + 3.5} textAnchor="end" fontSize={10} fill="#adadad">
            {format(v)}
          </text>
        </g>
      ))}
      {ticks.map((i) => (
        <text key={i} x={PAD.left + i * band + band / 2} y={HEIGHT - 7} textAnchor="middle" fontSize={10} fill="#adadad">
          {formatShortDate(points[i].date)}
        </text>
      ))}
    </>
  );
}

/** One count per day as bars (single series: the card title names it, so no legend). */
export function DayBarChart({ points, format = (v) => String(Math.round(v)), label }: { points: Point[]; format?: (v: number) => string; label: string }) {
  const [ref, width] = useChartWidth(360);
  const [hover, setHover] = useState<number | null>(null);
  const plotH = HEIGHT - PAD.top - PAD.bottom;
  const band = (width - PAD.left - PAD.right) / Math.max(1, points.length);
  const barW = Math.max(2, Math.min(16, band * 0.6));
  const yMax = niceMax(Math.max(0, ...points.map((p) => p.value ?? 0)));
  const empty = !points.some((p) => (p.value ?? 0) > 0);

  return (
    <div ref={ref} className="relative w-full" onMouseLeave={() => setHover(null)}>
      <svg width={width} height={HEIGHT} role="img" aria-label={label}>
        <Axes width={width} plotH={plotH} yMax={yMax} format={format} points={points} />
        {points.map((p, i) => {
          const v = p.value ?? 0;
          const h = (v / yMax) * plotH;
          const x = PAD.left + i * band + (band - barW) / 2;
          const top = PAD.top + plotH - h;
          const r = Math.min(4, barW / 2, h);
          return (
            <g key={p.date}>
              {v > 0 && (
                <path
                  fill={BAR}
                  opacity={hover === null || hover === i ? 1 : 0.45}
                  d={`M${x},${top + h} V${top + r} Q${x},${top} ${x + r},${top} H${x + barW - r} Q${x + barW},${top} ${x + barW},${top + r} V${top + h} Z`}
                />
              )}
              <rect x={PAD.left + i * band} y={PAD.top} width={band} height={plotH} fill="transparent" onMouseEnter={() => setHover(i)} />
            </g>
          );
        })}
      </svg>
      {empty && <div className="pointer-events-none absolute inset-x-0 top-[40%] text-center text-[12px] text-muted-on-ink">No data in this window</div>}
      {hover !== null && !empty && (
        <Tooltip left={Math.min(Math.max(PAD.left + hover * band + band / 2, 50), width - 50)} date={points[hover].date} value={format(points[hover].value ?? 0)} />
      )}
    </div>
  );
}

/** A value per day as a line, with the window's average as a dashed reference line. */
export function DayLineChart({ points, format, label }: { points: Point[]; format: (v: number) => string; label: string }) {
  const [ref, width] = useChartWidth(360);
  const [hover, setHover] = useState<number | null>(null);
  const plotH = HEIGHT - PAD.top - PAD.bottom;
  const band = (width - PAD.left - PAD.right) / Math.max(1, points.length);
  const values = points.map((p) => p.value).filter((v): v is number => v !== null);
  const yMax = niceMax(Math.max(0, ...values) * 1.15);
  const avg = values.length ? values.reduce((a, b) => a + b, 0) / values.length : null;
  const cx = (i: number) => PAD.left + i * band + band / 2;
  const cy = (v: number) => PAD.top + plotH - (v / yMax) * plotH;
  // Gaps (days without reviews) break the line instead of drawing it to zero.
  const segments: string[] = [];
  let seg = '';
  points.forEach((p, i) => {
    if (p.value === null) {
      if (seg) segments.push(seg);
      seg = '';
    } else seg += `${seg ? 'L' : 'M'}${cx(i)},${cy(p.value)} `;
  });
  if (seg) segments.push(seg);

  return (
    <div ref={ref} className="relative w-full" onMouseLeave={() => setHover(null)}>
      <svg width={width} height={HEIGHT} role="img" aria-label={label}>
        <Axes width={width} plotH={plotH} yMax={yMax} format={format} points={points} />
        {avg !== null && (
          <>
            <line x1={PAD.left} x2={width - PAD.right} y1={cy(avg)} y2={cy(avg)} stroke="#adadad" strokeDasharray="5 4" strokeWidth={1} />
            <text x={width - PAD.right} y={cy(avg) - 5} textAnchor="end" fontSize={9.5} letterSpacing={1} fill="#adadad">
              AVERAGE
            </text>
          </>
        )}
        {segments.map((d, i) => (
          <path key={i} d={d} fill="none" stroke={LINE} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
        ))}
        {points.map((p, i) =>
          p.value !== null && (values.length < 2 || hover === i) ? (
            <circle key={p.date} cx={cx(i)} cy={cy(p.value)} r={4} fill={LINE} stroke="#141414" strokeWidth={2} />
          ) : null,
        )}
        {points.map((p, i) => (
          <rect key={`hit-${p.date}`} x={PAD.left + i * band} y={PAD.top} width={band} height={plotH} fill="transparent" onMouseEnter={() => setHover(i)} />
        ))}
      </svg>
      {!values.length && <div className="pointer-events-none absolute inset-x-0 top-[40%] text-center text-[12px] text-muted-on-ink">No data in this window</div>}
      {hover !== null && points[hover].value !== null && (
        <Tooltip left={Math.min(Math.max(cx(hover), 50), width - 50)} date={points[hover].date} value={format(points[hover].value!)} />
      )}
    </div>
  );
}

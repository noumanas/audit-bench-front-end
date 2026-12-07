'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { ApiError, getScanRun, listScanRuns } from '@/lib/api';
import { MappedFindingView, ScanRun, ScanRunSummary } from '@/lib/types';
import { ConclusionPill, SeverityPill } from './severity';

/** List of scan runs, with a detail view that polls while a scan is still running. */
export function RunsPanel({ focusRunId }: { focusRunId: string | null }) {
  const [runs, setRuns] = useState<ScanRunSummary[] | null>(null);
  const [selected, setSelected] = useState<string | null>(focusRunId);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => {
    listScanRuns()
      .then(setRuns)
      .catch((e) => setError(e instanceof ApiError ? e.message : 'Could not load runs.'));
  }, []);

  useEffect(() => load(), [load]);

  // Refresh the list while any run is in progress.
  useEffect(() => {
    if (!runs?.some((r) => r.status === 'running')) return;
    const t = setInterval(load, 4000);
    return () => clearInterval(t);
  }, [runs, load]);

  if (selected) return <RunDetail id={selected} onBack={() => { setSelected(null); load(); }} />;

  return (
    <div className="space-y-4">
      {error && <div className="rounded-md border border-critical/40 bg-critical/10 px-3 py-2 text-[12.5px] text-[#F3B7BF]">{error}</div>}
      {runs === null ? (
        <p className="text-[13px] text-muted-on-ink">Loading…</p>
      ) : runs.length === 0 ? (
        <p className="text-[13px] text-muted-on-ink">No scans yet. Verify a target, then start a scan.</p>
      ) : (
        <ul className="divide-y divide-ink-line overflow-hidden rounded-lg border border-ink-line">
          {runs.map((r) => (
            <li key={r.id}>
              <button onClick={() => setSelected(r.id)} className="flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-ink-soft/60">
                <RunStatusDot status={r.status} />
                <span className="font-mono text-[13px] text-white">{r.targetHostname}</span>
                <ConclusionPill conclusion={r.checkConclusion} />
                <span className="text-[12px] text-muted-on-ink">
                  {r.status === 'completed' ? `${r.candidateCount} candidate(s)` : r.status}
                </span>
                <span className="ml-auto text-[12px] text-muted-on-ink">{new Date(r.createdAt).toLocaleString()}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function RunStatusDot({ status }: { status: string }) {
  const color = status === 'running' ? 'bg-cobalt animate-pulse' : status === 'failed' ? 'bg-critical' : 'bg-pass';
  return <span className={`h-2 w-2 shrink-0 rounded-full ${color}`} aria-label={status} />;
}

function RunDetail({ id, onBack }: { id: string; onBack: () => void }) {
  const [run, setRun] = useState<ScanRun | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [showComment, setShowComment] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    let active = true;
    const tick = () => {
      getScanRun(id)
        .then((r) => {
          if (!active) return;
          setRun(r);
          if (r.status === 'running') timer.current = setTimeout(tick, 4000);
        })
        .catch((e) => active && setError(e instanceof ApiError ? e.message : 'Could not load the run.'));
    };
    tick();
    return () => {
      active = false;
      if (timer.current) clearTimeout(timer.current);
    };
  }, [id]);

  return (
    <div className="space-y-4">
      <button onClick={onBack} className="text-[13px] text-cobalt hover:underline">
        ← All scans
      </button>
      {error && <div className="rounded-md border border-critical/40 bg-critical/10 px-3 py-2 text-[12.5px] text-[#F3B7BF]">{error}</div>}
      {!run ? (
        <p className="text-[13px] text-muted-on-ink">Loading…</p>
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-3">
            <span className="font-mono text-[14px] text-white">{run.targetHostname}</span>
            <ConclusionPill conclusion={run.checkConclusion} />
            {run.status === 'running' && <span className="text-[12px] text-cobalt">Scanning… this can take a few minutes</span>}
            {run.status === 'failed' && <span className="text-[12px] text-[#F3B7BF]">Failed: {run.error}</span>}
          </div>

          {run.summary && <p className="text-[13px] text-muted-on-ink">{run.summary}</p>}

          {run.status === 'completed' && (
            <>
              <Findings findings={run.findings ?? []} />
              {run.comment && (
                <div className="rounded-lg border border-ink-line">
                  <button onClick={() => setShowComment((s) => !s)} className="w-full px-4 py-2.5 text-left text-[13px] text-white hover:bg-ink-soft/60">
                    {showComment ? '▾' : '▸'} PR comment (as it would be posted)
                  </button>
                  {showComment && (
                    <pre className="overflow-x-auto border-t border-ink-line bg-ink p-4 text-[12px] whitespace-pre-wrap text-[#c9d1e0]">
                      {run.comment}
                    </pre>
                  )}
                </div>
              )}
            </>
          )}
        </>
      )}
    </div>
  );
}

function Findings({ findings }: { findings: MappedFindingView[] }) {
  if (findings.length === 0) {
    return <p className="rounded-lg border border-pass/30 bg-pass/10 px-4 py-3 text-[13px] text-[#7ee2ad]">No exploitable issues confirmed. ✅</p>;
  }
  return (
    <ul className="space-y-3">
      {findings.map((m, i) => (
        <li key={i} className="rounded-lg border border-ink-line bg-ink-soft/40 p-4">
          <div className="mb-1.5 flex flex-wrap items-center gap-2">
            <SeverityPill severity={m.finding.severity} />
            <span className="text-[14px] font-medium text-white">{m.finding.title}</span>
            {m.introducedByPr && (
              <span className="rounded-md border border-critical/40 bg-critical/15 px-1.5 py-0.5 text-[10px] font-semibold text-[#F3B7BF]">
                INTRODUCED BY THIS PR
              </span>
            )}
          </div>
          {m.route ? (
            <p className="text-[12.5px] text-muted-on-ink">
              <span className="font-mono text-[#c9d1e0]">{m.route.file}:{m.route.line}</span> ({m.route.method} {m.route.pattern})
            </p>
          ) : (
            <p className="text-[12.5px] text-muted-on-ink">No matching route in the repo snapshot (reported against the live app only).</p>
          )}
          {m.finding.url && (
            <p className="mt-1 text-[12.5px] text-muted-on-ink">
              Exploited: <code className="font-mono text-[#c9d1e0]">{[m.finding.method, m.finding.url].filter(Boolean).join(' ')}</code>
            </p>
          )}
          {m.finding.rationale && <p className="mt-1 text-[12.5px] text-[#c9d1e0]">{m.finding.rationale}</p>}
          <details className="mt-2">
            <summary className="cursor-pointer text-[12px] text-cobalt">Evidence</summary>
            <pre className="mt-1 overflow-x-auto rounded bg-ink p-2 text-[11.5px] whitespace-pre-wrap text-muted-on-ink">{m.finding.evidence}</pre>
          </details>
        </li>
      ))}
    </ul>
  );
}

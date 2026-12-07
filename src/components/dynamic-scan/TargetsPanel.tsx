'use client';

import { useCallback, useEffect, useState } from 'react';
import { ApiError, deleteScanTarget, listScanTargets, requestScanTarget, startScanRun, verifyScanTarget } from '@/lib/api';
import { ScanTarget } from '@/lib/types';
import { headerButton } from '@/components/AppPage';

/** Add + verify staging targets (DNS TXT challenge), then launch a scan. */
export function TargetsPanel({ onScanStarted }: { onScanStarted: (runId: string) => void }) {
  const [targets, setTargets] = useState<ScanTarget[] | null>(null);
  const [hostname, setHostname] = useState('');
  const [paths, setPaths] = useState('');
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => {
    listScanTargets()
      .then(setTargets)
      .catch((e) => setError(e instanceof ApiError ? e.message : 'Could not load targets.'));
  }, []);

  useEffect(() => load(), [load]);

  const act = async (key: string, fn: () => Promise<unknown>) => {
    setBusy(key);
    setError(null);
    try {
      await fn();
      load();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Something went wrong.');
    } finally {
      setBusy(null);
    }
  };

  const add = (e: React.FormEvent) => {
    e.preventDefault();
    const list = paths.split(',').map((p) => p.trim()).filter(Boolean);
    return act('add', async () => {
      await requestScanTarget(hostname.trim(), list);
      setHostname('');
      setPaths('');
    });
  };

  const scan = (id: string) =>
    act(`scan-${id}`, async () => {
      const run = await startScanRun(id);
      onScanStarted(run.id);
    });

  return (
    <div className="space-y-5">
      <form onSubmit={add} className="rounded-lg border border-ink-line bg-ink-soft/50 p-4">
        <h3 className="mb-1 text-[14px] font-medium text-white">Add a staging target</h3>
        <p className="mb-3 text-[12.5px] text-muted-on-ink">
          You can only scan a host you prove you control. Enter a staging hostname, then add the DNS record we give you.
        </p>
        <div className="flex flex-wrap gap-2">
          <input
            value={hostname}
            onChange={(e) => setHostname(e.target.value)}
            required
            placeholder="staging.yourapp.com"
            className="min-w-[220px] flex-1 rounded-md border border-ink-line bg-ink px-3 py-2 text-[13.5px] text-white outline-none focus:border-cobalt"
          />
          <input
            value={paths}
            onChange={(e) => setPaths(e.target.value)}
            placeholder="allowed paths (optional): /api, /app"
            className="min-w-[220px] flex-1 rounded-md border border-ink-line bg-ink px-3 py-2 text-[13.5px] text-white outline-none focus:border-cobalt"
          />
          <button type="submit" disabled={busy === 'add'} className={headerButton}>
            {busy === 'add' ? 'Adding…' : 'Add target'}
          </button>
        </div>
      </form>

      {error && (
        <div className="rounded-md border border-critical/40 bg-critical/10 px-3 py-2 text-[12.5px] text-[#F3B7BF]">{error}</div>
      )}

      {targets === null ? (
        <p className="text-[13px] text-muted-on-ink">Loading…</p>
      ) : targets.length === 0 ? (
        <p className="text-[13px] text-muted-on-ink">No targets yet. Add one above.</p>
      ) : (
        <ul className="space-y-3">
          {targets.map((t) => (
            <li key={t.id} className="rounded-lg border border-ink-line bg-ink-soft/40 p-4">
              <div className="flex flex-wrap items-center gap-3">
                <span className="font-mono text-[13.5px] text-white">{t.hostname}</span>
                <StatusPill status={t.status} />
                {t.allowlistPaths.length > 0 && (
                  <span className="text-[12px] text-muted-on-ink">paths: {t.allowlistPaths.join(', ')}</span>
                )}
                <div className="ml-auto flex items-center gap-2">
                  {t.status === 'verified' ? (
                    <button onClick={() => scan(t.id)} disabled={busy === `scan-${t.id}`} className={headerButton}>
                      {busy === `scan-${t.id}` ? 'Starting…' : 'Scan now'}
                    </button>
                  ) : (
                    <button onClick={() => act(`verify-${t.id}`, () => verifyScanTarget(t.id))} disabled={busy === `verify-${t.id}`} className={headerButton}>
                      {busy === `verify-${t.id}` ? 'Checking…' : 'Verify'}
                    </button>
                  )}
                  <button
                    onClick={() => act(`del-${t.id}`, () => deleteScanTarget(t.id))}
                    disabled={busy === `del-${t.id}`}
                    className="rounded-md border border-ink-line px-2 py-1.5 text-[12px] text-muted-on-ink hover:border-critical hover:text-[#F3B7BF]"
                  >
                    Remove
                  </button>
                </div>
              </div>

              {t.status === 'pending' && <ChallengeRecord target={t} />}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function StatusPill({ status }: { status: string }) {
  const verified = status === 'verified';
  return (
    <span
      className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-semibold ${
        verified ? 'border-pass/40 bg-pass/15 text-[#7ee2ad]' : 'border-high/40 bg-high/15 text-[#F0CE9A]'
      }`}
    >
      {verified ? 'Verified' : 'Pending'}
    </span>
  );
}

function ChallengeRecord({ target }: { target: ScanTarget }) {
  const [copied, setCopied] = useState<string | null>(null);
  const copy = (label: string, value: string) => {
    navigator.clipboard?.writeText(value).then(
      () => {
        setCopied(label);
        setTimeout(() => setCopied(null), 1500);
      },
      () => undefined,
    );
  };
  return (
    <div className="mt-3 space-y-2 rounded-md border border-ink-line bg-ink p-3">
      <p className="text-[12px] text-muted-on-ink">
        Add this <span className="font-semibold text-white">TXT</span> record at your DNS provider, then click Verify (DNS can take a few minutes):
      </p>
      <ChallengeRow label="Type" value="TXT" copied={copied} onCopy={copy} />
      <ChallengeRow label="Name" value={target.challenge.name} copied={copied} onCopy={copy} />
      <ChallengeRow label="Value" value={target.challenge.value} copied={copied} onCopy={copy} />
    </div>
  );
}

function ChallengeRow({
  label,
  value,
  copied,
  onCopy,
}: {
  label: string;
  value: string;
  copied: string | null;
  onCopy: (label: string, value: string) => void;
}) {
  return (
    <div className="flex items-center gap-2">
      <span className="w-14 shrink-0 text-[11px] text-muted-on-ink uppercase">{label}</span>
      <code className="min-w-0 flex-1 truncate rounded bg-ink px-2 py-1 font-mono text-[12px] text-white">{value}</code>
      <button onClick={() => onCopy(label, value)} className="text-[11px] text-cobalt hover:underline">
        {copied === label ? 'Copied' : 'Copy'}
      </button>
    </div>
  );
}

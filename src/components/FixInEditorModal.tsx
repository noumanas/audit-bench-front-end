'use client';

import { useEffect, useRef, useState } from 'react';
import Editor, { Monaco, OnMount } from '@monaco-editor/react';
import {
  commitFix,
  getFixFileContent,
  recheckFix,
  aiFix,
  aiFixAll,
  ApiError,
  CommitFixResult,
  FixValidation,
  RecheckFixResult,
} from '@/lib/api';
import { monacoLanguageFor } from '@/lib/monacoLanguage';
import { compareFindings } from '@/lib/findingComparison';
import { Finding } from '@/lib/types';
import { FindingCard } from './FindingCard';
import { SparkleIcon } from './icons';

const VERDICT_LABEL: Record<string, string> = { pass: 'Pass', needs_work: 'Needs work', do_not_ship: 'Do not ship' };

export function FixInEditorModal({
  scanJobId,
  path,
  findings,
  onClose,
}: {
  scanJobId: string;
  path: string;
  findings: Finding[];
  onClose: () => void;
}) {
  const [content, setContent] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [message, setMessage] = useState('');
  const [committing, setCommitting] = useState(false);
  const [commitError, setCommitError] = useState<string | null>(null);
  const [result, setResult] = useState<CommitFixResult | null>(null);
  const [rechecking, setRechecking] = useState(false);
  const [recheckError, setRecheckError] = useState<string | null>(null);
  const [recheckResult, setRecheckResult] = useState<RecheckFixResult | null>(null);
  const [aiFixingKey, setAiFixingKey] = useState<string | null>(null);
  const [aiFixError, setAiFixError] = useState<string | null>(null);
  const [aiFixNotice, setAiFixNotice] = useState<string | null>(null);
  // The automatic checks on the last AI fix, and the file as it was before
  // that fix, so a fix that fails a check (or just looks wrong) can be undone.
  const [aiFixValidation, setAiFixValidation] = useState<FixValidation | null>(null);
  const [beforeAiFix, setBeforeAiFix] = useState<string | null>(null);
  const [fixingAll, setFixingAll] = useState(false);

  const editorRef = useRef<Parameters<OnMount>[0] | null>(null);
  const monacoRef = useRef<Monaco | null>(null);
  const highlightDecorations = useRef<string[]>([]);

  const handleEditorMount: OnMount = (editorInstance, monacoInstance) => {
    editorRef.current = editorInstance;
    monacoRef.current = monacoInstance;
  };

  const jumpToLine = (line: number) => {
    const editor = editorRef.current;
    const monaco = monacoRef.current;
    if (!editor || !monaco) return;

    editor.revealLineInCenter(line);
    editor.setPosition({ lineNumber: line, column: 1 });
    editor.focus();

    highlightDecorations.current = editor.deltaDecorations(highlightDecorations.current, [
      {
        range: new monaco.Range(line, 1, line, 1),
        options: {
          isWholeLine: true,
          className: 'fix-editor-highlight-line',
          linesDecorationsClassName: 'fix-editor-highlight-line-gutter',
        },
      },
    ]);
  };

  useEffect(() => {
    getFixFileContent(scanJobId, path)
      .then((r) => setContent(r.content))
      .catch((err) => setLoadError(err instanceof ApiError ? err.message : 'Failed to load this file.'))
      .finally(() => setLoading(false));
  }, [scanJobId, path]);

  const handleCommit = async () => {
    if (content === null) return;
    setCommitting(true);
    setCommitError(null);
    try {
      const r = await commitFix(scanJobId, path, content, message.trim() || undefined);
      setResult(r);
    } catch (err) {
      setCommitError(err instanceof ApiError ? err.message : 'Failed to commit the fix.');
    } finally {
      setCommitting(false);
    }
  };

  const handleAiFix = async (finding: Finding, key: string) => {
    if (content === null) return;
    setAiFixingKey(key);
    setAiFixError(null);
    setAiFixNotice(null);
    setAiFixValidation(null);
    try {
      const r = await aiFix(scanJobId, path, content, finding);
      // Set the model directly first — React's state update below re-renders
      // asynchronously, and jumpToLine's decoration needs to land on the
      // model that's actually showing, not whatever was there a tick ago.
      setBeforeAiFix(content);
      editorRef.current?.setValue(r.fixedCode);
      setContent(r.fixedCode);
      setAiFixNotice(r.explanation);
      setAiFixValidation(r.validation ?? null);
      if (finding.line != null) jumpToLine(finding.line);
    } catch (err) {
      setAiFixError(err instanceof ApiError ? err.message : 'Failed to generate an AI fix.');
    } finally {
      setAiFixingKey(null);
    }
  };

  const restoreBeforeAiFix = () => {
    if (beforeAiFix === null) return;
    editorRef.current?.setValue(beforeAiFix);
    setContent(beforeAiFix);
    setBeforeAiFix(null);
    setAiFixNotice(null);
    setAiFixValidation(null);
    setRecheckResult(null);
  };

  const handleRecheck = async () => {
    if (content === null) return;
    setRechecking(true);
    setRecheckError(null);
    try {
      const r = await recheckFix(scanJobId, path, content);
      setRecheckResult(r);
    } catch (err) {
      setRecheckError(err instanceof ApiError ? err.message : 'Failed to re-check this file.');
    } finally {
      setRechecking(false);
    }
  };

  /** "Fix all issues" — one prompt covering every finding, then an automatic recheck so the user sees right away whether it's ready to ship. */
  const handleFixAll = async () => {
    if (content === null || findings.length === 0) return;
    setFixingAll(true);
    setAiFixError(null);
    setAiFixNotice(null);
    setAiFixValidation(null);
    setRecheckError(null);
    try {
      const r = await aiFixAll(scanJobId, path, content, findings);
      setBeforeAiFix(content);
      editorRef.current?.setValue(r.fixedCode);
      setContent(r.fixedCode);
      setAiFixNotice(r.explanation);
      setAiFixValidation(r.validation ?? null);

      // A fix that failed its checks (doesn't parse, came back cut off) isn't
      // worth an AI recheck: the user should restore or edit it first.
      if (r.validation?.status === 'failed') return;
      setRechecking(true);
      try {
        const rr = await recheckFix(scanJobId, path, r.fixedCode);
        setRecheckResult(rr);
      } catch (err) {
        setRecheckError(err instanceof ApiError ? err.message : 'Failed to re-check this file.');
      } finally {
        setRechecking(false);
      }
    } catch (err) {
      setAiFixError(err instanceof ApiError ? err.message : 'Failed to generate AI fixes.');
    } finally {
      setFixingAll(false);
    }
  };

  // recheckFix re-audits the whole file from scratch — it isn't a check of
  // "were these specific findings resolved," so a non-zero count afterward
  // doesn't necessarily mean the fix failed. This tells "the same finding is
  // still there" apart from "the fresh pass surfaced something different" —
  // see findingComparison.ts.
  const comparison = recheckResult ? compareFindings(findings, recheckResult.after.findings) : null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
      <div className="flex h-[85vh] w-full max-w-6xl flex-col overflow-hidden rounded-xl border border-paper-line bg-paper-card shadow-2xl">
        <div className="flex items-center justify-between border-b border-paper-line px-5 py-3.5">
          <div className="min-w-0">
            <div className="mb-0.5 text-[10px] font-medium tracking-wide text-muted-on-paper uppercase">
              Fix in editor
            </div>
            <div className="truncate font-mono text-sm text-black">{path}</div>
          </div>
          <button
            onClick={onClose}
            className="shrink-0 cursor-pointer rounded-md border border-paper-line px-3 py-1.5 text-xs font-semibold text-muted-on-paper hover:text-black"
          >
            Close
          </button>
        </div>

        <div className="flex min-h-0 flex-1">
          <div className="min-w-0 flex-1 border-r border-paper-line">
            {loading && <div className="p-5 text-sm text-muted-on-paper">Loading file…</div>}
            {loadError && (
              <div className="m-5 rounded-lg border border-critical/40 bg-critical/10 px-3.5 py-2.5 text-[13px] text-critical">
                {loadError}
              </div>
            )}
            {content !== null && (
              <Editor
                height="100%"
                theme="vs-dark"
                language={monacoLanguageFor(path)}
                value={content}
                onChange={(v) => setContent(v ?? '')}
                onMount={handleEditorMount}
                options={{ minimap: { enabled: false }, fontSize: 13, padding: { top: 12 } }}
              />
            )}
          </div>

          <div className="flex w-[380px] shrink-0 flex-col overflow-hidden">
            <div className="flex-1 overflow-y-auto p-4">
              {aiFixNotice && (
                <AiFixNotice
                  explanation={aiFixNotice}
                  validation={aiFixValidation}
                  onRestore={beforeAiFix !== null ? restoreBeforeAiFix : undefined}
                />
              )}
              {aiFixError && (
                <div className="mb-3 rounded-lg border border-critical/40 bg-critical/10 px-3.5 py-2.5 text-[13px] text-critical">
                  {aiFixError}
                </div>
              )}
              {recheckResult && comparison ? (
                <>
                  <div
                    className={`mb-3 rounded-lg border p-3 text-[13px] ${
                      recheckResult.resolved ? 'border-pass/40 bg-pass/10 text-pass' : 'border-high/40 bg-high/10 text-high'
                    }`}
                  >
                    <div className="font-semibold">
                      {recheckResult.resolved
                        ? 'Resolved — ready to ship'
                        : comparison.stillPresentCount > 0 && comparison.newlySurfacedCount > 0
                          ? `${comparison.stillPresentCount} original finding(s) still here, ${comparison.newlySurfacedCount} new from the re-check`
                          : comparison.stillPresentCount > 0
                            ? 'The original finding(s) are still here — not resolved'
                            : `Originals look resolved — ${comparison.newlySurfacedCount} new finding(s) from a fresh re-check`}
                    </div>
                    <div className="mt-1 text-[12px] opacity-90">
                      Before: {recheckResult.before.findingsCount} finding
                      {recheckResult.before.findingsCount === 1 ? '' : 's'}
                      {recheckResult.before.verdict ? ` · ${VERDICT_LABEL[recheckResult.before.verdict]}` : ''} → After:{' '}
                      {recheckResult.after.findings.length} finding{recheckResult.after.findings.length === 1 ? '' : 's'} ·{' '}
                      {VERDICT_LABEL[recheckResult.after.verdict]}
                    </div>
                    {!recheckResult.resolved && (
                      <div className="mt-1 text-[11px] opacity-75">
                        The re-check is a fresh, independent audit of the whole file — it doesn&apos;t verify only the
                        findings you asked to fix, so &ldquo;new&rdquo; findings above aren&apos;t necessarily a failed fix.
                      </div>
                    )}
                  </div>
                  <div className="mb-2 text-[11px] font-medium tracking-wide text-muted-on-paper uppercase">
                    {recheckResult.after.findings.length} finding{recheckResult.after.findings.length === 1 ? '' : 's'} now
                  </div>
                  {recheckResult.after.findings.length === 0 ? (
                    <p className="text-sm text-muted-on-paper">No issues found on re-check.</p>
                  ) : (
                    recheckResult.after.findings.map((f, i) => (
                      <FindingCard
                        key={i}
                        finding={f}
                        onLineClick={jumpToLine}
                        onFixWithAi={() => handleAiFix(f, `recheck-${i}`)}
                        fixingWithAi={aiFixingKey === `recheck-${i}`}
                        fixWithAiDisabled={fixingAll || (aiFixingKey !== null && aiFixingKey !== `recheck-${i}`)}
                      />
                    ))
                  )}
                </>
              ) : (
                <>
                  <div className="mb-2 flex items-center justify-between">
                    <div className="text-[11px] font-medium tracking-wide text-muted-on-paper uppercase">
                      {findings.length} finding{findings.length === 1 ? '' : 's'} in this file
                    </div>
                  </div>
                  {findings.length > 1 && (
                    <button
                      onClick={handleFixAll}
                      disabled={fixingAll || rechecking || aiFixingKey !== null}
                      className="mb-3 flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-lg bg-cobalt px-4 py-2.5 text-sm font-bold text-white disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      <SparkleIcon className="h-4 w-4" />
                      {fixingAll
                        ? 'Fixing all issues…'
                        : rechecking
                          ? 'Re-checking…'
                          : `Fix all ${findings.length} issues with AI`}
                      <span className="rounded bg-white/20 px-1.5 py-0.5 text-[10px] tracking-wide uppercase">
                        Pro
                      </span>
                    </button>
                  )}
                  {findings.length === 0 ? (
                    <p className="text-sm text-muted-on-paper">No findings to reference — edit freely.</p>
                  ) : (
                    findings.map((f, i) => (
                      <FindingCard
                        key={i}
                        finding={f}
                        onLineClick={jumpToLine}
                        onFixWithAi={() => handleAiFix(f, `main-${i}`)}
                        fixingWithAi={aiFixingKey === `main-${i}`}
                        fixWithAiDisabled={fixingAll || (aiFixingKey !== null && aiFixingKey !== `main-${i}`)}
                      />
                    ))
                  )}
                </>
              )}
            </div>

            <div className="space-y-3 border-t border-paper-line p-4">
              {/* Available as soon as a fix has been applied — whether from "Fix with
                  AI" on a single finding, "Fix all issues", or a hand edit — so the
                  user can confirm it's actually resolved before ever committing,
                  not just after. */}
              {recheckError && (
                <div className="rounded-md border border-critical/40 bg-critical/10 px-3 py-2 text-xs text-critical">
                  {recheckError}
                </div>
              )}
              <button
                onClick={handleRecheck}
                disabled={rechecking || content === null}
                className="w-full cursor-pointer rounded-lg border border-cobalt px-4 py-2.5 text-sm font-bold text-cobalt disabled:cursor-wait disabled:opacity-50"
              >
                {rechecking ? 'Re-checking…' : recheckResult ? 'Re-check again' : 'Re-check — is this resolved?'}
              </button>

              {result ? (
                <div className="space-y-2 rounded-lg border border-pass/40 bg-pass/10 p-3 text-[13px] text-pass">
                  <div className="font-semibold">{result.created ? 'Pull request opened' : 'Commit pushed'}</div>
                  <div className="flex flex-col gap-1">
                    <a href={result.commitUrl} target="_blank" rel="noreferrer" className="underline">
                      View commit
                    </a>
                    {result.pullRequestUrl && (
                      <a href={result.pullRequestUrl} target="_blank" rel="noreferrer" className="underline">
                        {result.created ? 'View pull request' : 'View on the open PR/MR'}
                      </a>
                    )}
                  </div>
                </div>
              ) : (
                <>
                  {commitError && (
                    <div className="rounded-md border border-critical/40 bg-critical/10 px-3 py-2 text-xs text-critical">
                      {commitError}
                    </div>
                  )}
                  <input
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    placeholder="Commit message (optional)"
                    className="w-full rounded-md border border-paper-line bg-paper px-2.5 py-1.5 text-xs text-black outline-none placeholder:text-muted-on-paper/70"
                  />
                  <button
                    onClick={handleCommit}
                    disabled={committing || content === null}
                    className="w-full cursor-pointer rounded-lg bg-cobalt px-4 py-2.5 text-sm font-bold text-white disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {committing ? 'Committing…' : 'Commit fix'}
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

const NOTICE_STYLE: Record<FixValidation['status'] | 'unknown', { box: string; title: string }> = {
  passed: { box: 'border-cobalt/40 bg-cobalt/10 text-cobalt', title: 'AI applied a fix.' },
  failed: { box: 'border-critical/40 bg-critical/10 text-[#F3B7BF]', title: 'This AI fix failed an automatic check.' },
  not_checked: { box: 'border-[#d97706]/40 bg-[#d97706]/10 text-[#f0a64a]', title: 'AI applied a suggested fix.' },
  unknown: { box: 'border-cobalt/40 bg-cobalt/10 text-cobalt', title: 'AI applied a fix.' },
};

/**
 * What the AI changed and what was checked automatically, kept apart: a fix
 * is shown as checked only when the backend's checks passed, and one that
 * failed says so plainly and offers to put the original back.
 */
function AiFixNotice({
  explanation,
  validation,
  onRestore,
}: {
  explanation: string;
  validation: FixValidation | null;
  onRestore?: () => void;
}) {
  const style = NOTICE_STYLE[validation?.status ?? 'unknown'];
  const warnings = validation?.checks.filter((c) => c.status === 'warning') ?? [];
  return (
    <div className={`mb-3 rounded-lg border px-3.5 py-2.5 text-[13px] ${style.box}`}>
      <p>
        <span className="font-semibold">{style.title}</span> {explanation}
      </p>
      <p className="mt-1.5">
        {validation ? validation.summary : 'Review the change in the editor before committing.'}
      </p>
      {warnings.map((w) => (
        <p key={w.name} className="mt-1.5">
          ⚠️ {w.detail}
        </p>
      ))}
      {onRestore && (
        <button onClick={onRestore} className="mt-2 font-semibold underline underline-offset-2 hover:no-underline">
          Restore the original file
        </button>
      )}
    </div>
  );
}

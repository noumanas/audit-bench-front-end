'use client';

import { useState } from 'react';
import { FeedbackReason, Finding, FindingStatus, StatusFeedback } from '@/lib/types';
import { SeverityBadge } from './SeverityBadge';
import { ChevronRightIcon, SparkleIcon } from './icons';

const SEVERITY_BORDER: Record<Finding['severity'], string> = {
  critical: 'border-l-critical',
  high: 'border-l-high',
  medium: 'border-l-medium',
  low: 'border-l-low',
  info: 'border-l-paper-line',
};

const STATUS_LABEL: Record<FindingStatus, string> = {
  open: 'Open',
  in_progress: 'In progress',
  wont_fix: "Won't fix",
};

const STATUS_PILL: Record<FindingStatus, string> = {
  open: '',
  in_progress: 'border-cobalt/40 bg-cobalt/10 text-cobalt',
  wont_fix: 'border-paper-line bg-paper text-muted-on-paper',
};

/**
 * What a finding rests on, shown instead of a bare confidence score: a
 * second check proved it, a deterministic tool found it, a second check
 * couldn't prove it, or it's an AI finding nobody re-checked.
 */
type Basis = 'verified' | 'tool' | 'needs_review' | 'ai' | 'unknown';

function basisOf(f: Finding): Basis {
  if (f.verification === 'confirmed') return 'verified';
  if (f.verification === 'uncertain') return 'needs_review';
  if (f.source === 'tool') return 'tool';
  if (f.source === 'ai') return 'ai';
  return 'unknown';
}

const BASIS: Record<Exclude<Basis, 'unknown'>, { label: string; tone: string; box: string; explain: string }> = {
  verified: {
    label: '✓ Verified',
    tone: 'text-pass',
    box: 'border-pass/30 bg-pass/5',
    explain: 'A second, independent check tested this against the code and found the lines that prove it.',
  },
  tool: {
    label: 'Found by a code check',
    tone: 'text-cobalt',
    box: 'border-cobalt/30 bg-cobalt/5',
    explain: 'Found by a deterministic check (a linter, Ruff, the compiler or a rule), not by AI.',
  },
  needs_review: {
    label: 'Needs review',
    tone: 'text-[#b45309]',
    box: 'border-[#b45309]/30 bg-[#b45309]/5',
    explain:
      "A second check couldn't prove this from the code it could see. It may depend on a caller, a validator or a setting it wasn't shown, so it was lowered to medium. Check it before acting on it.",
  },
  ai: {
    label: 'AI finding',
    tone: 'text-muted-on-paper',
    box: 'border-paper-line bg-paper',
    explain: 'Found by the AI review and not independently checked: only critical and high findings get a second check.',
  },
};

const REASONS: Array<{ key: FeedbackReason; label: string }> = [
  { key: 'false_positive', label: "False positive: the issue isn't there" },
  { key: 'not_relevant', label: 'Not related to this change' },
  { key: 'wrong_severity', label: 'Real, but the severity is wrong' },
  { key: 'invalid_fix', label: 'Real, but the suggested fix is wrong' },
  { key: 'accepted_risk', label: 'Real, and we accept the risk' },
  { key: 'other', label: 'Other' },
];

export function FindingCard({
  finding,
  defaultOpen = false,
  open: controlledOpen,
  onOpenChange,
  number,
  anchorId,
  onLineClick,
  onFixWithAi,
  fixingWithAi = false,
  fixWithAiDisabled = false,
  status = 'open',
  onStatusChange,
  statusUpdating = false,
  askWhyWontFix = false,
  diffReview = false,
}: {
  finding: Finding;
  defaultOpen?: boolean;
  /** Controlled open state (e.g. an "Expand all" toggle); falls back to internal state when omitted. */
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  /** Shown as "F01" so a finding can be referred to in a conversation or ticket. */
  number?: number;
  /** DOM id so a finding can be linked to directly. */
  anchorId?: string;
  /** When provided, the "L<n>" badge becomes clickable and jumps the editor to that line instead of just displaying it. */
  onLineClick?: (line: number) => void;
  /** When provided, shows a "Fix with AI" button (Pro+ plans) that sends this finding to the AI and applies the fix directly. */
  onFixWithAi?: () => void;
  fixingWithAi?: boolean;
  /** Disables this card's button while another finding's AI fix is in flight. */
  fixWithAiDisabled?: boolean;
  /** Triage state — defaults to 'open' when the caller doesn't track status (e.g. a preview card). */
  status?: FindingStatus;
  /** When provided, shows Open / In progress / Won't fix buttons inside the card. */
  onStatusChange?: (status: FindingStatus, feedback?: StatusFeedback) => void;
  statusUpdating?: boolean;
  /** Ask why before marking "won't fix" (only where the answer is recorded as review feedback). */
  askWhyWontFix?: boolean;
  /** A pull request review: "not relevant" means not related to the change. */
  diffReview?: boolean;
}) {
  const [innerOpen, setInnerOpen] = useState(defaultOpen);
  const basis = basisOf(finding);
  const confidence = `${Math.round(finding.confidence * 100)}%`;
  const [askingWhy, setAskingWhy] = useState(false);
  const [reason, setReason] = useState<FeedbackReason | null>(null);
  const [comment, setComment] = useState('');
  const chooseStatus = (s: FindingStatus) => {
    if (s === status) return;
    if (s === 'wont_fix' && askWhyWontFix) {
      setAskingWhy(true);
      return;
    }
    setAskingWhy(false);
    onStatusChange?.(s);
  };
  const saveWontFix = (withReason: boolean) => {
    onStatusChange?.('wont_fix', withReason && reason ? { reason, comment } : {});
    setAskingWhy(false);
    setReason(null);
    setComment('');
  };
  const open = controlledOpen ?? innerOpen;
  const toggle = () => {
    const next = !open;
    if (controlledOpen === undefined) setInnerOpen(next);
    onOpenChange?.(next);
  };
  const dismissed = status === 'wont_fix';
  const lineLabel =
    finding.endLine && finding.line != null && finding.endLine > finding.line
      ? `L${finding.line}–${finding.endLine}`
      : `L${finding.line}`;

  return (
    <div
      id={anchorId}
      className={`mb-2.5 scroll-mt-6 overflow-hidden rounded-lg border border-l-4 border-paper-line bg-paper-card ${SEVERITY_BORDER[finding.severity]} ${
        dismissed ? 'opacity-60' : ''
      }`}
    >
      <div
        role="button"
        tabIndex={0}
        aria-expanded={open}
        onClick={toggle}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            toggle();
          }
        }}
        className="flex w-full cursor-pointer items-start gap-2.5 px-3.5 py-3 text-left hover:bg-paper/60"
      >
        <div className="pt-0.5">
          <SeverityBadge level={finding.severity} />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-baseline gap-x-2">
            {number != null && (
              <span className="font-mono text-[11px] text-muted-on-paper tabular-nums">
                F{String(number).padStart(2, '0')}
              </span>
            )}
            <span className={`text-sm font-semibold text-black ${dismissed ? 'line-through' : ''}`}>
              {finding.title}
            </span>
          </div>
          <div className="mt-0.5 font-mono text-[11px] text-muted-on-paper">
            {finding.category} ·{' '}
            {basis === 'unknown' ? (
              `${confidence} confidence`
            ) : (
              <span className={BASIS[basis].tone} title={BASIS[basis].explain}>
                {BASIS[basis].label}
              </span>
            )}
          </div>
        </div>
        {status !== 'open' && (
          <span
            className={`mt-0.5 shrink-0 rounded-full border px-2 py-0.5 font-mono text-[10px] font-bold whitespace-nowrap uppercase ${STATUS_PILL[status]}`}
          >
            {STATUS_LABEL[status]}
          </span>
        )}
        {finding.line != null &&
          (onLineClick ? (
            <button
              onClick={(e) => {
                e.stopPropagation();
                onLineClick(finding.line!);
              }}
              title={`Jump to line ${finding.line}`}
              className="mt-0.5 shrink-0 cursor-pointer rounded border border-paper-line px-1.5 py-0.5 font-mono text-[11px] text-muted-on-paper hover:border-cobalt hover:text-cobalt"
            >
              {lineLabel}
            </button>
          ) : (
            <span className="mt-0.5 shrink-0 rounded border border-paper-line px-1.5 py-0.5 font-mono text-[11px] text-muted-on-paper">
              {lineLabel}
            </span>
          ))}
        <ChevronRightIcon
          className={`mt-1 h-4 w-4 shrink-0 text-muted-on-paper transition-transform ${open ? 'rotate-90' : ''}`}
        />
      </div>

      {open && (
        <div className="space-y-3 border-t border-paper-line px-3.5 pt-3 pb-3.5">
          <Section title="Why it matters">
            <p className="text-[13.5px] leading-relaxed text-black">{finding.description}</p>
          </Section>

          {finding.evidence && (
            <Section title="Evidence">
              <pre className="overflow-x-auto rounded-md bg-ink p-3 font-mono text-[12px] leading-relaxed whitespace-pre text-white">
                {finding.evidence}
              </pre>
            </Section>
          )}

          {finding.failureScenario && (
            <Section title="What goes wrong">
              <p className="text-[13px] leading-relaxed text-black">{finding.failureScenario}</p>
            </Section>
          )}

          {finding.testEvidence && (
            <Section title="Tests">
              <p className="text-[13px] leading-relaxed text-black">{finding.testEvidence}</p>
            </Section>
          )}

          {basis !== 'unknown' && (
            <div className={`rounded-md border px-3 py-2.5 ${BASIS[basis].box}`}>
              <div className={`mb-1 text-[11px] font-medium tracking-wide uppercase ${BASIS[basis].tone}`}>
                How this was found · {BASIS[basis].label}
              </div>
              <p className="text-[12.5px] leading-relaxed text-black">
                {BASIS[basis].explain}
                {basis === 'tool' && <> {finding.rootCause}</>}
                {basis === 'ai' && <> The reviewer rated its own confidence {confidence}.</>}
              </p>
              {!finding.evidence && basis !== 'tool' && (
                <p className="mt-1 text-[12px] text-muted-on-paper">No code was quoted as evidence for this finding.</p>
              )}
            </div>
          )}

          {basis !== 'tool' && (
            <Section title="Root cause">
              <p className="text-[13px] leading-relaxed text-black">{finding.rootCause}</p>
            </Section>
          )}

          <div className="rounded-md border border-paper-line bg-paper px-3 py-2.5">
            <div className="mb-1 text-[11px] font-medium tracking-wide text-muted-on-paper uppercase">Suggested fix</div>
            <p className="text-[13px] leading-relaxed text-black">{finding.suggestedFix}</p>
            {finding.examplePatch && <PatchBlock patch={finding.examplePatch} />}
            {onFixWithAi && (
              <>
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    onFixWithAi();
                  }}
                  disabled={fixingWithAi || fixWithAiDisabled}
                  className="mt-2.5 flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-md border border-cobalt bg-paper-card px-3 py-1.5 text-xs font-bold text-cobalt hover:bg-cobalt hover:text-white disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <SparkleIcon className="h-3.5 w-3.5" />
                  {fixingWithAi ? 'Asking AI…' : 'Draft a fix with AI'}
                  <span className="rounded bg-cobalt/15 px-1 py-0.5 text-[9px] tracking-wide uppercase">Pro</span>
                </button>
                <p className="mt-1 text-center text-[11px] text-muted-on-paper">
                  Optional. It only fills the editor; nothing is committed until you choose to.
                </p>
              </>
            )}
          </div>

          {onStatusChange && (
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[11px] tracking-wide text-muted-on-paper uppercase">Status</span>
              <div
                className="flex rounded-md border border-paper-line bg-paper p-0.5"
                role="group"
                aria-label="Finding status"
              >
                {(Object.keys(STATUS_LABEL) as FindingStatus[]).map((s) => (
                  <button
                    key={s}
                    onClick={() => chooseStatus(s)}
                    disabled={statusUpdating}
                    aria-pressed={status === s}
                    className={`cursor-pointer rounded px-2.5 py-1 text-[12px] font-medium disabled:cursor-wait ${
                      status === s ? 'bg-black text-white' : 'text-muted-on-paper hover:text-black'
                    }`}
                  >
                    {STATUS_LABEL[s]}
                  </button>
                ))}
              </div>
              {statusUpdating && <span className="text-[11px] text-muted-on-paper">Saving…</span>}
            </div>
          )}

          {askingWhy && (
            <div className="rounded-md border border-paper-line bg-paper px-3 py-2.5">
              <div className="text-[12.5px] font-semibold text-black">Why won&rsquo;t you fix it?</div>
              <p className="mt-0.5 text-[11.5px] text-muted-on-paper">
                Your answer helps the reviewer stop repeating the same mistake. Optional.
              </p>
              <div className="mt-2 flex flex-wrap gap-1.5" role="radiogroup" aria-label="Reason">
                {REASONS.map((r) => (
                  <button
                    key={r.key}
                    role="radio"
                    aria-checked={reason === r.key}
                    onClick={() => setReason(reason === r.key ? null : r.key)}
                    className={`cursor-pointer rounded-full border px-2.5 py-1 text-[11.5px] ${
                      reason === r.key
                        ? 'border-black bg-black text-white'
                        : 'border-paper-line bg-paper-card text-black hover:border-black'
                    }`}
                  >
                    {r.key === 'not_relevant' && !diffReview ? 'Not relevant here' : r.label}
                  </button>
                ))}
              </div>
              <textarea
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                maxLength={1000}
                rows={2}
                placeholder="What did it get wrong? (optional)"
                aria-label="What did the finding get wrong?"
                className="mt-2 w-full resize-y rounded-md border border-paper-line bg-paper-card px-2.5 py-1.5 text-[12.5px] text-black placeholder:text-muted-on-paper focus:border-cobalt focus:outline-none"
              />
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <button
                  onClick={() => saveWontFix(true)}
                  disabled={!reason || statusUpdating}
                  className="cursor-pointer rounded-md bg-black px-3 py-1.5 text-[12px] font-bold text-white disabled:cursor-not-allowed disabled:opacity-40"
                >
                  Mark won&rsquo;t fix
                </button>
                <button
                  onClick={() => saveWontFix(false)}
                  disabled={statusUpdating}
                  className="cursor-pointer rounded-md px-2 py-1.5 text-[12px] text-muted-on-paper hover:text-black"
                >
                  Skip the reason
                </button>
                <button
                  onClick={() => setAskingWhy(false)}
                  className="ml-auto cursor-pointer text-[12px] text-muted-on-paper hover:text-black"
                >
                  Cancel
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <div className="mb-1 text-[11px] font-medium tracking-wide text-muted-on-paper uppercase">{title}</div>
      {children}
    </div>
  );
}

function PatchBlock({ patch }: { patch: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="mt-2.5 overflow-hidden rounded-md bg-ink">
      <div className="flex items-center justify-between border-b border-ink-line px-3 py-1.5">
        <span className="text-[10px] tracking-wide text-muted-on-ink uppercase">Example patch</span>
        <button
          onClick={(e) => {
            e.stopPropagation();
            void navigator.clipboard.writeText(patch).then(() => {
              setCopied(true);
              setTimeout(() => setCopied(false), 1500);
            });
          }}
          className="cursor-pointer text-[11px] font-semibold text-muted-on-ink hover:text-white"
        >
          {copied ? 'Copied' : 'Copy'}
        </button>
      </div>
      <pre className="overflow-x-auto p-3 font-mono text-[12px] leading-relaxed text-white">{patch}</pre>
    </div>
  );
}

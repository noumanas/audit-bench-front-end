'use client';

import { useEffect, useMemo, useState } from 'react';
import {
  createReviewRule,
  deleteReviewRule,
  getReviewOutcomes,
  getReviewQuality,
  getReviewSettings,
  listReviewRules,
  updateReviewRule,
  updateReviewSettings,
} from '@/lib/api';
import type {
  OutcomeCounts,
  ReviewOutcomes,
  ReviewQuality,
  ReviewRule,
  ReviewRuleKind,
  ReviewSettings,
  ReviewThresholds,
  ReviewTool,
} from '@/lib/types';
import { ReviewQualityPanel } from '@/components/ReviewQualityPanel';
import { RequireAuth } from '@/components/RequireAuth';
import { PageHeader } from '@/components/PageHeader';
import { useAuth } from '@/lib/AuthContext';

const KINDS: Record<ReviewRuleKind, { label: string; hint: string; placeholder: string }> = {
  instruction: {
    label: 'Instruction',
    hint: 'Guidance the AI follows on every review.',
    placeholder: 'e.g. We validate input with zod at the API boundary, so don’t flag missing checks inside services.',
  },
  ignore_path: {
    label: 'Ignore files',
    hint: 'A path pattern. Matching files are never reviewed.',
    placeholder: 'e.g. src/generated/**   or   *.min.js',
  },
  suppress: {
    label: "Don't flag",
    hint: 'A kind of comment your team doesn’t want.',
    placeholder: 'e.g. console.log statements in scripts/',
  },
};

export default function ReviewRulesPage() {
  return (
    <RequireAuth>
      <RulesInner />
    </RequireAuth>
  );
}

function RulesInner() {
  const { user } = useAuth();
  const [rules, setRules] = useState<ReviewRule[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    listReviewRules()
      .then(setRules)
      .catch((err) => setError(err instanceof Error ? err.message : 'Could not load your rules.'));
  }, []);

  const manual = useMemo(() => (rules ?? []).filter((r) => r.source === 'manual'), [rules]);
  const learned = useMemo(() => (rules ?? []).filter((r) => r.source === 'learned'), [rules]);
  const canShare = Boolean(user?.organization) && (user?.orgRole === 'owner' || user?.orgRole === 'admin');
  // Personal accounts tune their own reviews; in a team only owners and admins can.
  const canTune = !user?.organization || canShare;

  const replace = (rule: ReviewRule) => setRules((rs) => (rs ?? []).map((r) => (r.id === rule.id ? rule : r)));
  const remove = (id: string) => setRules((rs) => (rs ?? []).filter((r) => r.id !== id));

  return (
    <div className="mx-auto max-w-4xl px-6 py-10">
      <PageHeader
        kicker="Review"
        title="Review rules"
        description="Teach Audit Bench Ai how your team reviews. Rules apply to every pull request review and repository scan. It also learns on its own: 👍/👎 on its GitHub comments, “not an issue” replies and Won’t fix in reports all count."
      />

      {error && (
        <p
          role="alert"
          className="mb-5 rounded-lg border border-critical/40 bg-critical/10 px-4 py-3 text-[13px] text-[#F3B7BF]"
        >
          {error}
        </p>
      )}

      <OutcomesCard />
      <QualityCard />
      <StrictnessCard canTune={canTune} team={Boolean(user?.organization)} />

      <AddRule canShare={canShare} onAdded={(r) => setRules((rs) => [r, ...(rs ?? [])])} onError={setError} />
      <p className="-mt-5 mb-8 text-[12px] leading-relaxed text-muted-on-ink">
        Prefer keeping conventions in the code? Commit an <code className="font-mono">auditbench.md</code> file (or{' '}
        <code className="font-mono">.github/auditbench.md</code>) to the repository, written in plain English. Every
        review of that repository follows it.
      </p>

      <Section
        title="Your rules"
        empty="No rules yet. Add one above, for example a folder to skip or a convention the AI should know."
        loading={rules === null}
        rules={manual}
        onChange={replace}
        onRemove={remove}
        onError={setError}
      />

      <Section
        title="Learned from your team"
        empty="Nothing learned yet. When your team dismisses the same kind of comment twice in a repository (👎, “not an issue”, or Won’t fix), Audit Bench Ai stops raising it and lists it here."
        loading={rules === null}
        rules={learned}
        onChange={replace}
        onRemove={remove}
        onError={setError}
      />
    </div>
  );
}

function AddRule({
  canShare,
  onAdded,
  onError,
}: {
  canShare: boolean;
  onAdded: (r: ReviewRule) => void;
  onError: (msg: string | null) => void;
}) {
  const [kind, setKind] = useState<ReviewRuleKind>('instruction');
  const [text, setText] = useState('');
  const [repo, setRepo] = useState('');
  const [shared, setShared] = useState(false);
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    if (!text.trim()) return;
    setBusy(true);
    onError(null);
    try {
      onAdded(await createReviewRule({ kind, text: text.trim(), repo: repo.trim() || undefined, shared }));
      setText('');
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Could not add the rule.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        void submit();
      }}
      className="mb-8 rounded-lg border border-ink-line bg-ink-soft p-4"
    >
      <div role="radiogroup" aria-label="Kind of rule" className="mb-3 flex flex-wrap gap-2">
        {(Object.keys(KINDS) as ReviewRuleKind[]).map((k) => (
          <button
            key={k}
            type="button"
            role="radio"
            aria-checked={kind === k}
            onClick={() => setKind(k)}
            className={`cursor-pointer rounded-md px-3 py-1.5 text-[13px] font-semibold ${
              kind === k ? 'bg-cobalt text-white' : 'border border-ink-line text-muted-on-ink hover:text-white'
            }`}
          >
            {KINDS[k].label}
          </button>
        ))}
      </div>
      <p className="mb-2 text-[12px] text-muted-on-ink">{KINDS[kind].hint}</p>
      <textarea
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder={KINDS[kind].placeholder}
        rows={kind === 'instruction' ? 3 : 1}
        maxLength={500}
        className={`w-full rounded-md border border-ink-line bg-ink px-3 py-2 text-[13px] text-white outline-none placeholder:text-muted-on-ink focus:border-cobalt ${
          kind === 'ignore_path' ? 'font-mono' : ''
        }`}
      />
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <input
          value={repo}
          onChange={(e) => setRepo(e.target.value)}
          placeholder="owner/repo (optional: every repository)"
          aria-label="Only for this repository"
          className="min-w-[14rem] flex-1 rounded-md border border-ink-line bg-ink px-3 py-1.5 font-mono text-[12px] text-white outline-none placeholder:text-muted-on-ink focus:border-cobalt"
        />
        {canShare && (
          <label className="flex cursor-pointer items-center gap-2 text-[12px] text-muted-on-ink">
            <input
              type="checkbox"
              checked={shared}
              onChange={(e) => setShared(e.target.checked)}
              className="h-3.5 w-3.5 accent-cobalt"
            />
            Apply to my whole team
          </label>
        )}
        <button
          type="submit"
          disabled={busy || !text.trim()}
          className="cursor-pointer rounded-md bg-cobalt px-4 py-1.5 text-sm font-bold text-white hover:bg-cobalt-dark disabled:cursor-not-allowed disabled:opacity-50"
        >
          {busy ? 'Adding…' : 'Add rule'}
        </button>
      </div>
    </form>
  );
}

function Section({
  title,
  empty,
  loading,
  rules,
  onChange,
  onRemove,
  onError,
}: {
  title: string;
  empty: string;
  loading: boolean;
  rules: ReviewRule[];
  onChange: (r: ReviewRule) => void;
  onRemove: (id: string) => void;
  onError: (msg: string | null) => void;
}) {
  return (
    <section className="mb-8">
      <h2 className="mb-3 text-[11px] font-medium tracking-wide text-muted-on-ink uppercase">
        {title}
        {rules.length > 0 && ` (${rules.length})`}
      </h2>
      {loading ? (
        <div className="h-20 animate-pulse rounded-lg bg-ink-soft" />
      ) : rules.length === 0 ? (
        <p className="rounded-lg border border-dashed border-ink-line px-4 py-4 text-[13px] text-muted-on-ink">
          {empty}
        </p>
      ) : (
        <ul className="divide-y divide-ink-line overflow-hidden rounded-lg border border-ink-line bg-ink-soft">
          {rules.map((r) => (
            <RuleRow key={r.id} rule={r} onChange={onChange} onRemove={onRemove} onError={onError} />
          ))}
        </ul>
      )}
    </section>
  );
}

function RuleRow({
  rule,
  onChange,
  onRemove,
  onError,
}: {
  rule: ReviewRule;
  onChange: (r: ReviewRule) => void;
  onRemove: (id: string) => void;
  onError: (msg: string | null) => void;
}) {
  const [busy, setBusy] = useState(false);
  const run = async (fn: () => Promise<void>) => {
    setBusy(true);
    onError(null);
    try {
      await fn();
    } catch (err) {
      onError(err instanceof Error ? err.message : 'That did not work.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <li className={`flex flex-wrap items-start gap-x-4 gap-y-2 px-4 py-3 ${rule.enabled ? '' : 'opacity-60'}`}>
      <div className="min-w-[14rem] flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded bg-ink-line px-1.5 py-px text-[10px] font-medium text-muted-on-ink uppercase">
            {KINDS[rule.kind]?.label ?? rule.kind}
          </span>
          <span className="text-[11px] text-muted-on-ink">
            {rule.repo ? <span className="font-mono">{rule.repo}</span> : 'All repositories'}
            {rule.organizationId ? ' · whole team' : ' · just you'}
            {rule.source === 'learned' && ` · dismissed ${rule.evidence} time${rule.evidence === 1 ? '' : 's'}`}
          </span>
        </div>
        <p className={`mt-1 text-[13px] break-words text-white ${rule.kind === 'ignore_path' ? 'font-mono' : ''}`}>
          {rule.text}
        </p>
      </div>
      <label className="flex cursor-pointer items-center gap-2 pt-0.5 text-[12px] text-muted-on-ink">
        <input
          type="checkbox"
          checked={rule.enabled}
          disabled={busy}
          onChange={() => void run(async () => onChange(await updateReviewRule(rule.id, { enabled: !rule.enabled })))}
          className="h-3.5 w-3.5 accent-cobalt"
        />
        On
      </label>
      <button
        disabled={busy}
        onClick={() => {
          if (window.confirm('Delete this rule?')) {
            void run(async () => {
              await deleteReviewRule(rule.id);
              onRemove(rule.id);
            });
          }
        }}
        className="cursor-pointer pt-0.5 text-[12px] text-muted-on-ink hover:text-[#F3B7BF] disabled:opacity-50"
      >
        Delete
      </button>
    </li>
  );
}

/** How useful reviews were: what happened to findings by the time their PRs closed. */
function OutcomesCard() {
  const [data, setData] = useState<ReviewOutcomes | null>(null);
  useEffect(() => {
    getReviewOutcomes()
      .then(setData)
      .catch(() => setData(null));
  }, []);
  if (!data) return null;
  const pct = (n: number, of: number) => (of ? `${Math.round((n / of) * 100)}%` : '–');
  const cats = Object.entries(data.byCategory).sort((a, b) => b[1].total - a[1].total);
  return (
    <section className="mb-8 rounded-lg border border-ink-line bg-ink-soft p-4">
      <h2 className="text-sm font-bold text-white">What happened to findings (last {data.days} days)</h2>
      {data.total.total === 0 ? (
        <p className="mt-1 text-[12px] leading-relaxed text-muted-on-ink">
          Nothing yet. When a reviewed pull request closes, each GitHub App comment is counted as accepted (thread
          resolved, the code changed, or 👍), dismissed (👎) or ignored.
        </p>
      ) : (
        <>
          <div className="mt-3 grid grid-cols-3 gap-2">
            <Stat label="Accepted" value={pct(data.total.accepted, data.total.total)} tone="text-pass" />
            <Stat label="Dismissed" value={pct(data.total.dismissed, data.total.total)} tone="text-[#F3B7BF]" />
            <Stat label="Ignored" value={pct(data.total.ignored, data.total.total)} tone="text-muted-on-ink" />
          </div>
          <p className="mt-2 text-[11px] text-muted-on-ink">
            {data.total.total} findings on closed pull requests. Accepted means the thread was resolved, the code it was
            on changed, or someone reacted 👍.
          </p>
          {cats.length > 1 && (
            <ul className="mt-3 divide-y divide-ink-line overflow-hidden rounded-md border border-ink-line">
              {cats.map(([cat, c]) => (
                <CategoryRow key={cat} cat={cat} c={c} pct={pct} />
              ))}
            </ul>
          )}
        </>
      )}
    </section>
  );
}

function Stat({ label, value, tone }: { label: string; value: string; tone: string }) {
  return (
    <div className="rounded-md border border-ink-line bg-ink px-3 py-2">
      <div className={`text-lg font-bold tabular-nums ${tone}`}>{value}</div>
      <div className="text-[11px] text-muted-on-ink">{label}</div>
    </div>
  );
}

function CategoryRow({ cat, c, pct }: { cat: string; c: OutcomeCounts; pct: (n: number, of: number) => string }) {
  return (
    <li className="flex flex-wrap items-center gap-x-4 gap-y-1 bg-ink px-3 py-2 text-[12px]">
      <span className="min-w-[8rem] flex-1 font-semibold text-white">{cat}</span>
      <span className="text-pass">{pct(c.accepted, c.total)} accepted</span>
      <span className="text-[#F3B7BF]">{pct(c.dismissed, c.total)} dismissed</span>
      <span className="text-muted-on-ink">
        {pct(c.ignored, c.total)} ignored · {c.total}
      </span>
    </li>
  );
}

function QualityCard() {
  const [data, setData] = useState<ReviewQuality | null>(null);
  useEffect(() => {
    getReviewQuality()
      .then(setData)
      .catch(() => setData(null));
  }, []);
  if (!data || data.volume.reviews === 0) return null;
  return (
    <section className="mb-8 rounded-lg border border-ink-line bg-ink-soft p-4">
      <h2 className="mb-3 text-sm font-bold text-white">Review quality (last {data.days} days)</h2>
      <ReviewQualityPanel data={data} scope="team" />
    </section>
  );
}

const STRICTNESS_FIELDS: Array<{
  key: 'minConfidence' | 'severeMinConfidence' | 'deepNesting' | 'veryHighComplexity';
  label: string;
  hint: string;
  step: number;
  percent?: boolean;
}> = [
  {
    key: 'minConfidence',
    label: 'Minimum confidence to post a finding',
    hint: 'Raise it for fewer, surer comments. Lower it to see more possible issues.',
    step: 0.05,
    percent: true,
  },
  {
    key: 'severeMinConfidence',
    label: 'Confidence a critical or high finding needs',
    hint: 'Below this, it is posted as medium, so an unconfirmed concern can’t block a merge.',
    step: 0.05,
    percent: true,
  },
  {
    key: 'deepNesting',
    label: 'Nesting depth that counts as hard to follow',
    hint: 'Conditions nested this deep get a maintainability comment.',
    step: 1,
  },
  {
    key: 'veryHighComplexity',
    label: 'Paths through a function that count as too many',
    hint: 'Flags a function this branchy even when it is flat.',
    step: 1,
  },
];

const TOOL_GROUPS: Array<{ title: string; note: string; tools: Array<{ key: ReviewTool; label: string; hint: string }> }> = [
  {
    title: 'Local checks',
    note: 'Free: they run on our server before any AI is used.',
    tools: [
      { key: 'eslint', label: 'ESLint', hint: 'Lint rules for JavaScript and TypeScript.' },
      { key: 'typescript', label: 'TypeScript compiler', hint: 'Syntax and type errors in TypeScript and JavaScript.' },
      { key: 'ruff', label: 'Ruff', hint: 'Python: Bandit’s security rules, undefined names and syntax errors.' },
      { key: 'python-rules', label: 'Python rules', hint: 'Hardcoded credentials, debug mode, SQL strings passed to execute().' },
      { key: 'language-rules', label: 'Rules for other languages', hint: 'C#, Java, Go, PHP, Ruby and more: SQL built from values, risky APIs.' },
      { key: 'iac', label: 'Infrastructure rules', hint: 'Dockerfile, Kubernetes and Terraform settings.' },
      { key: 'semgrep', label: 'Semgrep', hint: 'Semgrep’s community rules.' },
      { key: 'complexity', label: 'Complexity findings', hint: 'Deeply nested or very branchy functions.' },
    ],
  },
  {
    title: 'AI review',
    note: 'These use AI tokens. Turning them off makes reviews cheaper and less accurate.',
    tools: [
      {
        key: 'second-check',
        label: 'Second check of serious findings',
        hint: 'One extra AI call when a file has a critical or high finding; withdraws the ones the code disproves.',
      },
      {
        key: 'repo-context',
        label: 'Code from the rest of the repository',
        hint: 'On pull requests, shows the reviewer the functions a change calls, its callers and its tests.',
      },
    ],
  },
  {
    title: 'Pull requests',
    note: '',
    tools: [{ key: 'dependencies', label: 'Dependency vulnerabilities', hint: 'Checks changed dependency files against OSV.dev.' }],
  },
];

const sameTools = (a: ReviewTool[] = [], b: ReviewTool[] = []) => a.length === b.length && a.every((t) => b.includes(t));

function StrictnessCard({ canTune, team }: { canTune: boolean; team: boolean }) {
  const [settings, setSettings] = useState<ReviewSettings | null>(null);
  const [draft, setDraft] = useState<ReviewThresholds | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    getReviewSettings()
      .then((s) => {
        setSettings(s);
        setDraft(s.thresholds);
      })
      .catch(() => setSettings(null));
  }, []);
  if (!settings || !draft) return null;

  const changed = (Object.keys(draft) as (keyof ReviewThresholds)[]).some((k) =>
    k === 'disabledTools' ? !sameTools(draft.disabledTools, settings.thresholds.disabledTools) : draft[k] !== settings.thresholds[k],
  );
  const known = new Set(settings.tools ?? []);
  const disabled = new Set(draft.disabledTools ?? []);
  const toggleTool = (tool: ReviewTool, on: boolean) => {
    const next = new Set(disabled);
    if (on) next.delete(tool);
    else next.add(tool);
    setDraft({ ...draft, disabledTools: [...next] });
  };
  const notInstalled = (tool: ReviewTool) =>
    (tool === 'ruff' && settings.installed?.ruff === false) || (tool === 'semgrep' && settings.installed?.semgrep === false);
  const save = async (next: ReviewThresholds) => {
    setBusy(true);
    setMessage(null);
    try {
      const saved = await updateReviewSettings(next);
      setSettings({ ...settings, thresholds: saved });
      setDraft(saved);
      setMessage({ ok: true, text: 'Saved. The next reviews use these settings.' });
    } catch (err) {
      setMessage({ ok: false, text: err instanceof Error ? err.message : 'Could not save the settings.' });
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="mb-8 rounded-lg border border-ink-line bg-ink-soft p-4">
      <h2 className="text-sm font-bold text-white">Review strictness</h2>
      <p className="mt-1 mb-4 text-[12px] leading-relaxed text-muted-on-ink">
        How sure Audit Bench Ai must be before it comments, and when complexity is worth raising.
        {team ? ' Applies to your whole team.' : ''}
        {!canTune ? ' Only your team’s owners and admins can change these.' : ''}
      </p>
      <div className="grid gap-4 sm:grid-cols-2">
        {STRICTNESS_FIELDS.map((f) => {
          const lim = settings.limits[f.key];
          const value = draft[f.key];
          return (
            <label key={f.key} htmlFor={`strict-${f.key}`} className="block">
              <span className="flex items-baseline justify-between gap-2 text-[12px] font-semibold text-white">
                {f.label}
                <span className="font-mono text-[12px] text-[#a58bff] tabular-nums">
                  {f.percent ? `${Math.round(value * 100)}%` : value}
                </span>
              </span>
              <input
                id={`strict-${f.key}`}
                type="range"
                min={lim.min}
                max={lim.max}
                step={f.step}
                value={value}
                disabled={!canTune || busy}
                onChange={(e) => setDraft({ ...draft, [f.key]: Number(e.target.value) })}
                className="mt-2 w-full accent-[#7546f4] disabled:opacity-50"
              />
              <span className="mt-1 block text-[11px] leading-snug text-muted-on-ink">
                {f.hint} Default {f.percent ? `${Math.round(settings.defaults[f.key] * 100)}%` : settings.defaults[f.key]}.
              </span>
            </label>
          );
        })}
      </div>
      <label htmlFor="strict-suggestions" className="mt-4 flex items-start gap-2.5 text-[12px] text-white">
        <input
          id="strict-suggestions"
          type="checkbox"
          checked={draft.optionalSuggestions}
          disabled={!canTune || busy}
          onChange={(e) => setDraft({ ...draft, optionalSuggestions: e.target.checked })}
          className="mt-0.5 accent-[#7546f4]"
        />
        <span>
          <span className="font-semibold">List optional suggestions on pull requests</span>
          <span className="block text-[11px] text-muted-on-ink">
            Nice-to-have ideas go in a collapsed section of the review summary, never as comments, and never affect
            the verdict.
          </span>
        </span>
      </label>
      {known.size > 0 && (
        <div className="mt-6 border-t border-ink-line pt-4">
          <h3 className="text-[13px] font-bold text-white">Analysis tools</h3>
          <p className="mt-1 text-[12px] leading-relaxed text-muted-on-ink">
            Switch off the checks your team doesn&rsquo;t want. The secrets scan always runs.
          </p>
          {TOOL_GROUPS.map((group) => {
            const tools = group.tools.filter((t) => known.has(t.key));
            if (!tools.length) return null;
            return (
              <fieldset key={group.title} className="mt-3">
                <legend className="text-[11px] font-semibold tracking-wide text-[#d4d4d4] uppercase">{group.title}</legend>
                {group.note && <p className="mt-0.5 text-[11px] text-muted-on-ink">{group.note}</p>}
                <div className="mt-2 grid gap-2 sm:grid-cols-2">
                  {tools.map((t) => (
                    <label key={t.key} htmlFor={`tool-${t.key}`} className="flex items-start gap-2.5 text-[12px] text-white">
                      <input
                        id={`tool-${t.key}`}
                        type="checkbox"
                        checked={!disabled.has(t.key)}
                        disabled={!canTune || busy}
                        onChange={(e) => toggleTool(t.key, e.target.checked)}
                        className="mt-0.5 accent-[#7546f4]"
                      />
                      <span>
                        <span className="font-semibold">{t.label}</span>
                        <span className="block text-[11px] leading-snug text-muted-on-ink">
                          {t.hint}
                          {notInstalled(t.key) && (
                            <span className="text-[#F0CE9A]"> Not installed on this server, so it doesn&rsquo;t run either way.</span>
                          )}
                        </span>
                      </span>
                    </label>
                  ))}
                </div>
              </fieldset>
            );
          })}
        </div>
      )}
      {canTune && (
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => save(draft)}
            disabled={!changed || busy}
            className="cursor-pointer rounded-md bg-cobalt px-3.5 py-1.5 text-xs font-bold text-white disabled:cursor-not-allowed disabled:opacity-50"
          >
            {busy ? 'Saving…' : 'Save'}
          </button>
          <button
            type="button"
            onClick={() => save(settings.defaults)}
            disabled={busy}
            className="cursor-pointer rounded-md border border-ink-line px-3.5 py-1.5 text-xs font-semibold text-muted-on-ink hover:text-white disabled:opacity-50"
          >
            Reset to defaults
          </button>
          {message && (
            <span role="status" className={`text-[12px] ${message.ok ? 'text-pass' : 'text-[#F3B7BF]'}`}>
              {message.text}
            </span>
          )}
        </div>
      )}
    </section>
  );
}

'use client';

import { useEffect, useState } from 'react';
import { getAdminUserUsage, renewUserPlan, updateUserProfile, updateUserRole, updateUserStatus } from '@/lib/api';
import { AdminUser, AdminUserUsageDetail, Plan, Role } from '@/lib/types';
import { formatDateTime, timeAgo } from '@/lib/time';
import { VerdictBadge } from '@/components/VerdictBadge';
import { UsageMeter, compactNumber } from './usageDisplay';
import { ActivityBadge, Location, activityDetail, deviceLabel, locationLabel, methodLabel } from './activityDisplay';
import { ContributionCalendar, calendarFromDaily } from './ContributionCalendar';

const ROLE_LABEL: Record<Role, string> = { user: 'User', admin: 'Admin', super_admin: 'Super Admin' };

/**
 * Slide-over with everything about one user: plan and term, quota meters,
 * a GitHub-style contribution calendar, token totals, recent runs and account actions.
 * Changes are reported back through onChanged so the list row updates
 * without a full reload.
 */
export function AdminUserDrawer({
  user,
  plans,
  canManageRoles,
  isSelf,
  onClose,
  onChanged,
}: {
  user: AdminUser;
  plans: Plan[];
  canManageRoles: boolean;
  isSelf: boolean;
  onClose: () => void;
  onChanged: (patch: Partial<AdminUser> & { id: string }) => void;
}) {
  const [detail, setDetail] = useState<AdminUserUsageDetail | null>(null);
  const [loadedFor, setLoadedFor] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [name, setName] = useState(user.name ?? '');
  const [planId, setPlanId] = useState(user.plan.id);
  const [reloadTick, setReloadTick] = useState(0);

  useEffect(() => {
    let cancelled = false;
    getAdminUserUsage(user.id)
      .then((d) => {
        if (cancelled) return;
        setDetail(d);
        setLoadedFor(user.id);
      })
      .catch((err) => !cancelled && setError(err instanceof Error ? err.message : 'Failed to load usage.'));
    return () => {
      cancelled = true;
    };
  }, [user.id, reloadTick]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const run = async (key: string, fn: () => Promise<void>) => {
    setBusy(key);
    setError(null);
    try {
      await fn();
      setReloadTick((t) => t + 1);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong.');
    } finally {
      setBusy(null);
    }
  };

  const saveProfile = () =>
    run('profile', async () => {
      const updated = await updateUserProfile(user.id, { name: name.trim(), planId });
      onChanged({ ...updated, effectivePlan: updated.plan, planExpired: false });
    });
  const renew = () =>
    run('renew', async () => {
      const r = await renewUserPlan(user.id);
      onChanged({
        id: user.id,
        planExpiresAt: r.planExpiresAt,
        plan: r.plan,
        effectivePlan: r.plan,
        planExpired: false,
      });
    });
  const changeRole = (role: Role) =>
    run('role', async () => {
      const updated = await updateUserRole(user.id, role);
      onChanged(updated);
    });
  const toggleStatus = () =>
    run('status', async () => {
      const updated = await updateUserStatus(user.id, !user.isActive);
      onChanged(updated);
    });

  const loading = loadedFor !== user.id;
  const dirty = name.trim() !== (user.name ?? '') || planId !== user.plan.id;
  const isPaid = user.plan.slug !== 'free';
  const expires = user.planExpiresAt ? new Date(user.planExpiresAt) : null;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-label={`User ${user.email}`}
    >
      <button className="absolute inset-0 cursor-default bg-black/50" aria-label="Close" onClick={onClose} />
      <aside className="relative flex h-full w-full max-w-[760px] flex-col overflow-y-auto border-l border-ink-line bg-ink shadow-2xl">
        <header className="sticky top-0 z-10 flex items-start gap-3 border-b border-ink-line bg-ink-soft px-5 py-4">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <span className={`h-2 w-2 shrink-0 rounded-full ${user.isActive ? 'bg-pass' : 'bg-critical'}`} />
              <h2 className="truncate font-mono text-sm font-bold text-white">{user.email}</h2>
            </div>
            <p className="mt-0.5 truncate pl-4 text-[12px] text-muted-on-ink">
              {user.name || 'No name'} · {ROLE_LABEL[user.role]}
              {isSelf && ' (you)'}
              {user.organization && ` · ${user.organization.name}${user.orgRole ? ` (${user.orgRole})` : ''}`}
            </p>
          </div>
          <button
            onClick={onClose}
            className="cursor-pointer rounded-md border border-ink-line px-2.5 py-1 text-xs text-muted-on-ink hover:text-white"
          >
            Close
          </button>
        </header>

        <div className="space-y-6 px-5 py-5">
          {error && (
            <div className="rounded-lg border border-critical/40 bg-critical/10 px-3.5 py-2.5 text-[13px] text-[#F3B7BF]">
              {error}
            </div>
          )}

          <Section title="Plan">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <span className="text-base font-bold text-white">{user.effectivePlan?.name ?? user.plan.name}</span>
              {user.planExpired && (
                <span className="rounded bg-critical/15 px-1.5 py-0.5 text-[10px] font-medium text-critical uppercase">
                  {user.plan.name} expired
                </span>
              )}
              {expires && !user.planExpired && (
                <span className="text-[12px] text-muted-on-ink" title={formatDateTime(user.planExpiresAt!)}>
                  Until {expires.toLocaleDateString(undefined, { dateStyle: 'medium' })} ({timeAgo(user.planExpiresAt!)}
                  )
                </span>
              )}
              {isPaid && (
                <button
                  onClick={renew}
                  disabled={busy !== null}
                  className="ml-auto cursor-pointer rounded-md border border-cobalt px-2.5 py-1 text-[12px] font-bold text-cobalt disabled:opacity-50"
                >
                  {busy === 'renew' ? 'Renewing…' : 'Renew +30 days'}
                </button>
              )}
            </div>
            {user.organization && (
              <p className="mt-1 text-[11px] text-muted-on-ink">
                Limits come from the team plan of {user.organization.name}; usage below is the team&apos;s shared pool.
              </p>
            )}
          </Section>

          <Section title="Usage">
            {loading || !detail ? (
              <div className="h-24 animate-pulse rounded-lg bg-ink-soft" />
            ) : (
              <>
                <div className="grid gap-3 sm:grid-cols-3">
                  <UsageMeter label="AI runs today" used={detail.quota.dailyUsed} limit={detail.quota.dailyLimit} />
                  <UsageMeter
                    label="AI runs this month"
                    used={detail.quota.monthlyUsed}
                    limit={detail.quota.monthlyLimit}
                  />
                  <UsageMeter
                    label="AI repo scans"
                    used={detail.quota.repoScansUsed}
                    limit={detail.quota.repoScanLimit}
                  />
                </div>
                <div className="mt-3">
                  <ContributionCalendar days={detail.calendar ?? calendarFromDaily(detail.daily)} />
                </div>
                <LastThirtyDays daily={detail.daily} />
                <dl className="mt-3 grid grid-cols-2 overflow-hidden rounded-lg border border-ink-line bg-ink-soft sm:grid-cols-4">
                  <Stat label="Audits (all time)" value={detail.totals.audits.toLocaleString()} />
                  <Stat label="Scans (all time)" value={detail.totals.scans.toLocaleString()} />
                  <Stat
                    label="Input tokens"
                    value={compactNumber(detail.totals.inputTokens)}
                    title={detail.totals.inputTokens.toLocaleString()}
                  />
                  <Stat
                    label="Output tokens"
                    value={compactNumber(detail.totals.outputTokens)}
                    title={detail.totals.outputTokens.toLocaleString()}
                  />
                </dl>
              </>
            )}
          </Section>

          <Section title="Recent runs">
            {loading || !detail ? (
              <div className="h-20 animate-pulse rounded-lg bg-ink-soft" />
            ) : detail.recent.length === 0 ? (
              <p className="text-[13px] text-muted-on-ink">No audits or scans yet.</p>
            ) : (
              <RecentRuns runs={detail.recent} />
            )}
          </Section>

          <Section title="Onboarding">
            {loading || !detail ? (
              <div className="h-14 animate-pulse rounded-lg bg-ink-soft" />
            ) : detail.user.signupMethod || detail.user.signupSource || detail.user.signupCountry ? (
              <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-[12px]">
                <Info label="Signed up with" value={methodLabel(detail.user.signupMethod) ?? 'Unknown'} />
                <Info
                  label="Came from"
                  value={
                    (detail.user.signupSource ?? 'Unknown') +
                    (detail.user.signupCampaign ? ` · ${detail.user.signupCampaign}` : '')
                  }
                />
                <Info
                  label="Signup location"
                  value={
                    locationLabel({ city: detail.user.signupCity, countryCode: detail.user.signupCountry }) ??
                    'Unknown'
                  }
                />
                <Info label="Region" value={detail.user.signupRegion ?? '—'} />
              </dl>
            ) : (
              <p className="text-[13px] text-muted-on-ink">
                Joined before onboarding tracking was added — no signup source recorded.
              </p>
            )}
          </Section>

          <Section title="Sign-ins & events">
            {loading || !detail ? (
              <div className="h-20 animate-pulse rounded-lg bg-ink-soft" />
            ) : detail.activity.length === 0 ? (
              <p className="text-[13px] text-muted-on-ink">No sign-ins recorded since activity tracking began.</p>
            ) : (
              <ul className="divide-y divide-ink-line overflow-hidden rounded-lg border border-ink-line">
                {detail.activity.map((a) => {
                  const extra = [activityDetail(a), methodLabel(a.method), deviceLabel(a.userAgent)]
                    .filter(Boolean)
                    .join(' · ');
                  return (
                    <li key={a.id} className="flex items-center gap-3 bg-ink-soft px-3.5 py-2.5 text-[12px]">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <ActivityBadge type={a.type} />
                          <span className="text-white">
                            <Location city={a.city} countryCode={a.countryCode} />
                          </span>
                        </div>
                        <div className="mt-1 truncate text-[11px] text-muted-on-ink">
                          {[a.ip, extra].filter(Boolean).join(' · ')}
                        </div>
                      </div>
                      <span
                        className="w-20 shrink-0 text-right text-[11px] text-muted-on-ink"
                        title={formatDateTime(a.createdAt)}
                      >
                        {timeAgo(a.createdAt)}
                      </span>
                    </li>
                  );
                })}
              </ul>
            )}
          </Section>

          <Section title="Account">
            <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-[12px]">
              <Info
                label="Joined"
                value={new Date(user.createdAt).toLocaleDateString(undefined, { dateStyle: 'medium' })}
              />
              <Info
                label="Last login"
                value={user.lastLoginAt ? timeAgo(user.lastLoginAt) : 'Never'}
                title={user.lastLoginAt ? formatDateTime(user.lastLoginAt) : undefined}
              />
              <Info label="Last active" value={user.lastActiveAt ? timeAgo(user.lastActiveAt) : 'No activity'} />
              <Info
                label="Git hosts"
                value={
                  [
                    user.githubUsername && `GitHub @${user.githubUsername}`,
                    user.gitlabUsername && `GitLab @${user.gitlabUsername}`,
                  ]
                    .filter(Boolean)
                    .join(' · ') || 'Not connected'
                }
              />
            </dl>
            {detail && detail.planRequests.length > 0 && (
              <div className="mt-3">
                <div className="mb-1 text-[10px] tracking-wide text-muted-on-ink uppercase">
                  Plan requests
                </div>
                <ul className="space-y-1 text-[12px] text-muted-on-ink">
                  {detail.planRequests.map((r) => (
                    <li key={r.id}>
                      <span className="text-white">{r.requestedPlan.name}</span> · {r.status} ·{' '}
                      {timeAgo(r.createdAt)}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </Section>

          <Section title="Edit">
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="text-[12px] text-muted-on-ink">
                Name
                <input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="mt-1 w-full rounded-md border border-ink-line bg-ink-soft px-2.5 py-1.5 text-sm text-white outline-none focus:border-cobalt"
                />
              </label>
              <label className="text-[12px] text-muted-on-ink">
                Personal plan
                <select
                  value={planId}
                  onChange={(e) => setPlanId(e.target.value)}
                  className="mt-1 w-full rounded-md border border-ink-line bg-ink-soft px-2.5 py-1.5 text-sm text-white outline-none focus:border-cobalt"
                >
                  {plans.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <p className="mt-1.5 text-[11px] text-muted-on-ink">Setting a paid plan starts a new 30-day term.</p>
            <button
              onClick={saveProfile}
              disabled={!dirty || busy !== null}
              className="mt-3 cursor-pointer rounded-md bg-cobalt px-3.5 py-1.5 text-sm font-bold text-white disabled:cursor-not-allowed disabled:opacity-40"
            >
              {busy === 'profile' ? 'Saving…' : 'Save changes'}
            </button>
          </Section>

          {canManageRoles && !isSelf && (
            <Section title="Access">
              <div className="flex flex-wrap items-end gap-3">
                <label className="text-[12px] text-muted-on-ink">
                  Role
                  <select
                    value={user.role}
                    disabled={busy !== null}
                    onChange={(e) => changeRole(e.target.value as Role)}
                    className="mt-1 block rounded-md border border-ink-line bg-ink-soft px-2.5 py-1.5 text-sm text-white outline-none"
                  >
                    <option value="user">User</option>
                    <option value="admin">Admin</option>
                    <option value="super_admin">Super Admin</option>
                  </select>
                </label>
                <button
                  onClick={() => {
                    if (
                      !user.isActive ||
                      window.confirm(`Suspend ${user.email}? They'll be signed out and blocked until reactivated.`)
                    ) {
                      void toggleStatus();
                    }
                  }}
                  disabled={busy !== null}
                  className={`cursor-pointer rounded-md border px-3.5 py-1.5 text-sm font-bold disabled:opacity-50 ${
                    user.isActive
                      ? 'border-critical/40 text-critical hover:bg-critical/10'
                      : 'border-pass/40 text-pass hover:bg-pass/10'
                  }`}
                >
                  {busy === 'status' ? 'Working…' : user.isActive ? 'Suspend account' : 'Reactivate account'}
                </button>
              </div>
            </Section>
          )}
        </div>
      </aside>
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section>
      <h3 className="mb-2.5 text-[11px] font-medium tracking-wide text-muted-on-ink uppercase">{title}</h3>
      {children}
    </section>
  );
}

function Stat({ label, value, title }: { label: string; value: string; title?: string }) {
  return (
    <div className="border-ink-line px-3.5 py-2.5 sm:[&:not(:first-child)]:border-l" title={title}>
      <dd className="text-[15px] font-semibold text-white tabular-nums">{value}</dd>
      <dt className="text-[11px] text-muted-on-ink">{label}</dt>
    </div>
  );
}

function Info({ label, value, title }: { label: string; value: string; title?: string }) {
  return (
    <div title={title}>
      <dt className="text-[10px] tracking-wide text-muted-on-ink uppercase">{label}</dt>
      <dd className="text-white">{value}</dd>
    </div>
  );
}

/** The 30-day line under the calendar: runs, AI share and tokens. */
function LastThirtyDays({ daily }: { daily: AdminUserUsageDetail['daily'] }) {
  const runs = daily.reduce((s, d) => s + d.audits + d.scans, 0);
  const ai = daily.reduce((s, d) => s + d.aiRuns, 0);
  const tokens = daily.reduce((s, d) => s + d.tokens, 0);
  return (
    <p className="mt-2 text-[12px] text-muted-on-ink">
      Last 30 days: <span className="text-white">{runs.toLocaleString()}</span> {runs === 1 ? 'run' : 'runs'} ·{' '}
      <span className="text-[#c5b3ff]">{ai.toLocaleString()} used AI</span> ·{' '}
      <span title={tokens.toLocaleString()}>{compactNumber(tokens)} tokens</span>
    </p>
  );
}

type Run = AdminUserUsageDetail['recent'][number];

/** "owner/repo#12" → repo and PR number, so the number stays visible when the repo name truncates. */
function splitLabel(label: string): { name: string; number: string | null } {
  const m = /^(.*)#(\d+)$/.exec(label);
  return m ? { name: m[1], number: m[2] } : { name: label, number: null };
}

const RUN_ICON_COLOR = { pass: '#3fb56f', warn: '#f0a64a', fail: '#f07a89', pending: '#adadad' } as const;

/** Small status glyph in the GitHub style: a ring with a check, dot or cross. */
function RunIcon({ run }: { run: Run }) {
  const kind: keyof typeof RUN_ICON_COLOR =
    run.status !== 'completed'
      ? run.status === 'failed'
        ? 'fail'
        : 'pending'
      : run.verdict === 'pass'
        ? 'pass'
        : run.verdict === 'do_not_ship'
          ? 'fail'
          : 'warn';
  const color = RUN_ICON_COLOR[kind];
  return (
    <svg viewBox="0 0 16 16" className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true">
      <circle cx="8" cy="8" r="6.75" fill="none" stroke={color} strokeWidth="1.5" />
      {kind === 'pass' && (
        <path
          d="M5 8.2l2 2 4-4.2"
          fill="none"
          stroke={color}
          strokeWidth="1.6"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      )}
      {kind === 'fail' && (
        <path d="M5.75 5.75l4.5 4.5m0-4.5l-4.5 4.5" stroke={color} strokeWidth="1.6" strokeLinecap="round" />
      )}
      {kind === 'warn' && <circle cx="8" cy="8" r="2.5" fill={color} />}
      {kind === 'pending' && <circle cx="8" cy="8" r="1.5" fill={color} />}
    </svg>
  );
}

/** Recent audits and scans as a GitHub-style list: a header with counts, then one compact row per run. */
function RecentRuns({ runs }: { runs: Run[] }) {
  const scans = runs.filter((r) => r.kind === 'scan').length;
  const audits = runs.length - scans;
  return (
    <div className="overflow-hidden rounded-lg border border-ink-line">
      <div className="flex items-center gap-4 border-b border-ink-line bg-[#1a1a1a] px-3.5 py-2 text-[12px] text-muted-on-ink">
        <span>
          <span className="font-semibold text-white">{scans}</span> {scans === 1 ? 'scan' : 'scans'}
        </span>
        <span>
          <span className="font-semibold text-white">{audits}</span> {audits === 1 ? 'audit' : 'audits'}
        </span>
        <span className="ml-auto">Latest {runs.length}</span>
      </div>
      <ul className="divide-y divide-ink-line">
        {runs.map((r) => {
          const { name, number } = splitLabel(r.label);
          return (
            <li key={`${r.kind}:${r.id}`} className="flex gap-2.5 bg-ink-soft px-3.5 py-2.5 hover:bg-[#191919]">
              <RunIcon run={r} />
              <div className="min-w-0 flex-1">
                <div className="flex min-w-0 items-center gap-2">
                  <span className="flex min-w-0 items-baseline text-[13px]" title={r.label}>
                    <span className="truncate font-semibold text-white">{name}</span>
                    {number && <span className="shrink-0 pl-1 text-muted-on-ink">#{number}</span>}
                  </span>
                  {r.verdict && r.status === 'completed' ? (
                    <VerdictBadge verdict={r.verdict} size="sm" />
                  ) : (
                    <span className="shrink-0 rounded-full border border-ink-line px-2 py-px text-[11px] leading-[18px] text-muted-on-ink">
                      {r.status}
                    </span>
                  )}
                </div>
                <div className="mt-0.5 flex flex-wrap items-center gap-x-1 text-[12px] text-muted-on-ink">
                  <span className="capitalize">{r.kind}</span>
                  <span>·</span>
                  {r.usedAi ? (
                    <span>
                      {r.provider}
                      {r.tokens > 0 && (
                        <span title={`${r.tokens.toLocaleString()} tokens`}> · {compactNumber(r.tokens)} tokens</span>
                      )}
                    </span>
                  ) : (
                    <span>local checks only</span>
                  )}
                  {r.posted === 'posted' && <span className="text-[#5cc98f]">· posted to PR</span>}
                  {r.posted === 'failed' && (
                    <span className="text-[#F3B7BF]" title={r.postError ?? undefined}>
                      · not posted to PR
                    </span>
                  )}
                  <span>·</span>
                  <time dateTime={r.createdAt} title={formatDateTime(r.createdAt)}>
                    {timeAgo(r.createdAt)}
                  </time>
                </div>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

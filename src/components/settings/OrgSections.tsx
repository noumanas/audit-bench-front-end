'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useAuth } from '@/lib/AuthContext';
import {
  deleteOrganization,
  getMyOrganization,
  getOrganizationActivity,
  leaveOrganization,
  listRepositoryScans,
  listWebhookConfigs,
  updateWebhookConfig,
} from '@/lib/api';
import type { OrgActivityEntry, OrganizationDetail, ScanJob, WebhookConfig } from '@/lib/types';
import { GithubAppCard } from '@/components/GithubAppCard';
import { WebhookSection } from '@/components/IntegrationsPanel';
import { PlanPanel } from '@/components/PlanPanel';
import { UsageStrip } from '@/components/UsageStrip';
import { BitbucketLogoIcon, GithubLogoIcon, GitlabLogoIcon, SearchIcon } from '@/components/icons';
import { formatDateTime, timeAgo } from '@/lib/time';
import { TeamView } from './TeamView';
import { EmptyState, ErrorNote, Panel, Row, SettingsGroup, StatusDot, Toggle, td, th } from './ui';

const ROLE: Record<string, string> = { owner: 'Owner', admin: 'Admin', member: 'Member' };

export function OrganizationSection() {
  const { refreshUser } = useAuth();
  const [org, setOrg] = useState<OrganizationDetail | null | undefined>(undefined);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    getMyOrganization()
      .then(setOrg)
      .catch((err) => setError(err instanceof Error ? err.message : 'Could not load your organization.'));
  }, []);

  if (error) return <ErrorNote>{error}</ErrorNote>;
  if (org === undefined) return <p className="text-sm text-muted-on-ink">Loading…</p>;
  // No organization yet: the team view offers to create one.
  if (org === null) return <TeamView />;

  const isOwner = org.myRole === 'owner';
  const leaveOrDelete = async () => {
    const question = isOwner
      ? `Delete ${org.name}? Members lose access to its shared reviews and plan. This cannot be undone.`
      : `Leave ${org.name}? You'll go back to your personal workspace and plan.`;
    if (!confirm(question)) return;
    try {
      await (isOwner ? deleteOrganization() : leaveOrganization());
      await refreshUser();
      setOrg(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'That didn’t work. Try again.');
    }
  };
  // The API returns only invites still waiting to be accepted.
  const pending = org.invites.length;

  return (
    <>
      <SettingsGroup title="Organization details">
        <Panel>
          <Row label="Name">
            <span className="text-[13.5px] text-white">{org.name}</span>
          </Row>
          <Row label="Handle" hint="Used in links to this organization.">
            <span className="font-mono text-[13px] text-muted-on-ink">{org.slug}</span>
          </Row>
          <Row label="Plan" hint="Shared by everyone in the organization.">
            <Link href="/app/settings/billing" className="text-[13px] text-[#a58bff] hover:underline">
              {org.plan.name}
            </Link>
          </Row>
          <Row label="Your role">
            <span className="text-[13px] text-muted-on-ink">{ROLE[org.myRole]}</span>
          </Row>
          <Row
            label="People"
            hint={pending ? `${pending} invite${pending === 1 ? '' : 's'} waiting to be accepted.` : undefined}
          >
            <Link href="/app/settings/people" className="text-[13px] text-[#a58bff] hover:underline">
              {org.members.length} member{org.members.length === 1 ? '' : 's'} →
            </Link>
          </Row>
        </Panel>
      </SettingsGroup>

      <SettingsGroup title="Danger zone">
        <div className="flex flex-col gap-3 rounded-lg border border-critical/40 bg-critical/5 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="text-[13.5px] font-semibold text-[#F3B7BF]">{isOwner ? 'Delete this organization' : 'Leave this organization'}</div>
            <div className="text-[12px] text-muted-on-ink">
              {isOwner
                ? 'Removes the shared workspace for every member. Their own accounts are kept.'
                : 'You keep your account and go back to your personal workspace.'}
            </div>
          </div>
          <button
            onClick={leaveOrDelete}
            className="cursor-pointer rounded-md border border-critical/50 px-3 py-1.5 text-[12px] font-semibold text-[#F3B7BF] hover:bg-critical/15"
          >
            {isOwner ? 'Delete organization' : 'Leave organization'}
          </button>
        </div>
      </SettingsGroup>
    </>
  );
}

export function PeopleSection() {
  return <TeamView />;
}

export function CodeProvidersSection() {
  return (
    <>
      <SettingsGroup
        title="GitHub App"
        description="Install the app on your organization or account to review pull requests automatically, without a personal token."
      >
        <GithubAppCard />
      </SettingsGroup>
      <SettingsGroup title="Personal connections">
        <p className="text-[13px] text-muted-on-ink">
          GitLab and Bitbucket, and GitHub through your own account, are connected per person under{' '}
          <Link href="/app/settings/connections" className="text-[#a58bff] hover:underline">
            Connections
          </Link>
          .
        </p>
      </SettingsGroup>
    </>
  );
}

const HOST_ICON = { github: GithubLogoIcon, gitlab: GitlabLogoIcon, bitbucket: BitbucketLogoIcon };
const SOURCE_HOST: Record<string, keyof typeof HOST_ICON | undefined> = {
  github_repo: 'github',
  github_pr: 'github',
  gitlab_repo: 'gitlab',
  gitlab_mr: 'gitlab',
  bitbucket_repo: 'bitbucket',
  bitbucket_pr: 'bitbucket',
};
const PAGE = 10;

interface RepoRow {
  key: string;
  name: string;
  host: keyof typeof HOST_ICON;
  reviews: number;
  last: string | null;
  config: WebhookConfig | null;
}

/** Every repository you've reviewed or set up, with its review count and whether new pull requests are reviewed automatically. */
export function RepositoriesSection() {
  const [configs, setConfigs] = useState<WebhookConfig[] | null>(null);
  const [scans, setScans] = useState<ScanJob[] | null>(null);
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(0);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [setupKey, setSetupKey] = useState(0);

  useEffect(() => {
    listWebhookConfigs().then(setConfigs, () => setConfigs([]));
    listRepositoryScans().then(setScans, () => setScans([]));
  }, [setupKey]);

  const rows = useMemo<RepoRow[]>(() => {
    const map = new Map<string, RepoRow>();
    for (const s of scans ?? []) {
      const host = SOURCE_HOST[s.sourceType];
      if (!host) continue;
      const name = s.sourceName.replace(/\s*[#!]\d+$/, '').trim();
      const key = `${host}:${name.toLowerCase()}`;
      const row = map.get(key) ?? { key, name, host, reviews: 0, last: null, config: null };
      row.reviews++;
      if (!row.last || s.createdAt > row.last) row.last = s.createdAt;
      map.set(key, row);
    }
    for (const c of configs ?? []) {
      const key = `${c.provider}:${c.repoIdentifier.toLowerCase()}`;
      const row = map.get(key) ?? { key, name: c.repoIdentifier, host: c.provider, reviews: 0, last: null, config: null };
      row.config = c;
      map.set(key, row);
    }
    return [...map.values()].sort((a, b) => b.reviews - a.reviews || a.name.localeCompare(b.name));
  }, [configs, scans]);

  const filtered = rows.filter((r) => r.name.toLowerCase().includes(query.trim().toLowerCase()));
  const pages = Math.max(1, Math.ceil(filtered.length / PAGE));
  const shown = filtered.slice(page * PAGE, page * PAGE + PAGE);
  const loading = configs === null || scans === null;

  const toggle = async (config: WebhookConfig) => {
    setBusy(config.id);
    setError(null);
    try {
      const updated = await updateWebhookConfig(config.id, !config.autoReview);
      setConfigs((prev) => (prev ?? []).map((c) => (c.id === updated.id ? updated : c)));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not change auto review.');
    } finally {
      setBusy(null);
    }
  };

  return (
    <>
      <SettingsGroup title="Manage repositories">
        {error && <ErrorNote>{error}</ErrorNote>}
        <label className="mb-3 flex items-center gap-2 rounded-md border border-ink-line bg-ink-soft px-3 py-2">
          <SearchIcon className="h-4 w-4 text-muted-on-ink" />
          <input
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setPage(0);
            }}
            placeholder="Search repositories by name"
            className="min-w-0 flex-1 bg-transparent text-[13px] text-white outline-none placeholder:text-muted-on-ink/70"
          />
        </label>
        <Panel>
          {loading ? (
            <p className="px-4 py-6 text-sm text-muted-on-ink">Loading…</p>
          ) : !filtered.length ? (
            <EmptyState title={rows.length ? 'No repositories match' : 'No repositories yet'}>
              {rows.length ? 'Try another name.' : 'Scan a repository, review a pull request, or add one below.'}
            </EmptyState>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[560px]">
                <thead className="border-b border-ink-line bg-ink/40">
                  <tr>
                    <th className={th}>Repository</th>
                    <th className={th}>Reviews</th>
                    <th className={th}>Last review</th>
                    <th className={`${th} text-right`}>Auto review</th>
                  </tr>
                </thead>
                <tbody>
                  {shown.map((r) => {
                    const Icon = HOST_ICON[r.host];
                    return (
                      <tr key={r.key} className="border-b border-ink-line last:border-b-0">
                        <td className={td}>
                          <span className="flex items-center gap-2.5">
                            <Icon className="h-4 w-4 shrink-0" />
                            <span className="truncate">{r.name}</span>
                          </span>
                        </td>
                        <td className={`${td} text-muted-on-ink tabular-nums`}>
                          {r.reviews} review{r.reviews === 1 ? '' : 's'}
                        </td>
                        <td className={`${td} text-muted-on-ink`} title={r.last ? formatDateTime(r.last) : undefined}>
                          {r.last ? timeAgo(r.last) : '—'}
                        </td>
                        <td className={`${td} text-right`}>
                          {r.config ? (
                            <span className="inline-flex items-center gap-2.5">
                              <span className="text-[12px] text-muted-on-ink">{r.config.autoReview ? 'Enabled' : 'Disabled'}</span>
                              <Toggle
                                checked={r.config.autoReview}
                                disabled={busy === r.config.id}
                                onChange={() => toggle(r.config!)}
                                label={`Auto review for ${r.name}`}
                              />
                            </span>
                          ) : (
                            <a href="#add-repository" className="text-[12px] text-[#a58bff] hover:underline">
                              Set up
                            </a>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </Panel>
        {pages > 1 && (
          <div className="mt-3 flex items-center justify-between text-[12px] text-muted-on-ink">
            <span>
              {page * PAGE + 1}–{Math.min(filtered.length, page * PAGE + PAGE)} of {filtered.length}
            </span>
            <span className="flex items-center gap-1">
              <button
                onClick={() => setPage((p) => Math.max(0, p - 1))}
                disabled={page === 0}
                className="cursor-pointer rounded border border-ink-line px-2.5 py-1 disabled:cursor-default disabled:opacity-40"
                aria-label="Previous page"
              >
                ‹
              </button>
              <span className="px-2 tabular-nums">
                {page + 1} / {pages}
              </span>
              <button
                onClick={() => setPage((p) => Math.min(pages - 1, p + 1))}
                disabled={page >= pages - 1}
                className="cursor-pointer rounded border border-ink-line px-2.5 py-1 disabled:cursor-default disabled:opacity-40"
                aria-label="Next page"
              >
                ›
              </button>
            </span>
          </div>
        )}
      </SettingsGroup>

      <div id="add-repository" className="scroll-mt-6">
        <SettingsGroup
          title="Add a repository"
          description="Set up automatic pull request reviews and @auditbench replies for a repository through a webhook. With the GitHub App installed, its repositories are reviewed without this."
          action={
            <button onClick={() => setSetupKey((k) => k + 1)} className="cursor-pointer text-[12px] text-muted-on-ink hover:text-white">
              Refresh list
            </button>
          }
        >
          <WebhookSection />
        </SettingsGroup>
      </div>
    </>
  );
}

export function IntegrationsSection() {
  const items: Array<{ name: string; detail: string; href: string; cta: string }> = [
    { name: 'GitHub App', detail: 'Automatic pull request reviews, inline comments and a merge check.', href: '/app/settings/code-providers', cta: 'Manage' },
    { name: 'GitLab and Bitbucket', detail: 'Merge and pull request reviews through a webhook.', href: '/app/settings/repositories#add-repository', cta: 'Set up' },
    { name: 'Command line and CI', detail: 'Run reviews from a terminal or a pipeline with your API key.', href: '/docs/cli', cta: 'Docs' },
    { name: 'README badge', detail: 'Show your latest verdict in a repository README.', href: '/app/settings/api-keys', cta: 'Get badge' },
  ];
  return (
    <SettingsGroup title="Available" description="Ways to bring Audit Bench Ai into the tools your team already uses.">
      <Panel>
        {items.map((i) => (
          <Row key={i.name} label={i.name} hint={i.detail}>
            <Link
              href={i.href}
              className="rounded-md border border-ink-line px-3 py-1 text-[12px] font-semibold text-white hover:border-cobalt hover:text-[#c9b8ff]"
            >
              {i.cta}
            </Link>
          </Row>
        ))}
      </Panel>
    </SettingsGroup>
  );
}

export function BillingSection() {
  return (
    <>
      <SettingsGroup title="Usage this month">
        <UsageStrip planHref="/app/settings/billing" />
      </SettingsGroup>
      <SettingsGroup title="Manage plan">
        <PlanPanel />
      </SettingsGroup>
    </>
  );
}

const KIND_LABEL: Record<OrgActivityEntry['kind'], string> = {
  signup: 'Signed up',
  login: 'Signed in',
  login_failed: 'Failed sign-in',
  plan_requested: 'Requested a plan',
  plan_approved: 'Plan approved',
  plan_rejected: 'Plan request declined',
  password_reset: 'Reset password',
  pr_review: 'Pull request review',
  repo_scan: 'Repository scan',
  file_audit: 'File audit',
};
const KIND_FILTERS = [
  { key: 'all', label: 'All events' },
  { key: 'reviews', label: 'Reviews and scans' },
  { key: 'access', label: 'Sign-ins and access' },
] as const;

export function AuditLogSection() {
  const { user } = useAuth();
  const [entries, setEntries] = useState<OrgActivityEntry[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<(typeof KIND_FILTERS)[number]['key']>('all');
  const [query, setQuery] = useState('');
  const canSee = Boolean(user?.organization) && (user?.orgRole === 'owner' || user?.orgRole === 'admin');

  useEffect(() => {
    if (!canSee) return;
    getOrganizationActivity()
      .then(setEntries)
      .catch((err) => setError(err instanceof Error ? err.message : 'Could not load the audit log.'));
  }, [canSee]);

  if (!user?.organization) {
    return (
      <Panel>
        <EmptyState title="An audit log is for teams">
          <Link href="/app/settings/organization" className="text-[#a58bff] hover:underline">
            Create an organization
          </Link>{' '}
          to see who ran which reviews and when members signed in.
        </EmptyState>
      </Panel>
    );
  }
  if (!canSee) {
    return (
      <Panel>
        <EmptyState title="Owners and admins only">Ask an owner or admin of {user.organization.name} if you need it.</EmptyState>
      </Panel>
    );
  }

  const isReview = (k: OrgActivityEntry['kind']) => k === 'pr_review' || k === 'repo_scan' || k === 'file_audit';
  const q = query.trim().toLowerCase();
  const shown = (entries ?? []).filter(
    (e) =>
      (filter === 'all' || (filter === 'reviews' ? isReview(e.kind) : !isReview(e.kind))) &&
      (!q || [e.actor?.email, e.target, KIND_LABEL[e.kind]].some((v) => v?.toLowerCase().includes(q))),
  );

  return (
    <SettingsGroup
      title="Activity"
      description="Who ran which reviews and scans, and when members signed in, over the latest 100 events. Network details aren’t shown."
    >
      {error && <ErrorNote>{error}</ErrorNote>}
      <div className="mb-3 flex flex-col gap-2 sm:flex-row">
        <label className="flex flex-1 items-center gap-2 rounded-md border border-ink-line bg-ink-soft px-3 py-2">
          <SearchIcon className="h-4 w-4 text-muted-on-ink" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by person or repository"
            className="min-w-0 flex-1 bg-transparent text-[13px] text-white outline-none placeholder:text-muted-on-ink/70"
          />
        </label>
        <select
          value={filter}
          onChange={(e) => setFilter(e.target.value as typeof filter)}
          aria-label="Filter events"
          className="rounded-md border border-ink-line bg-ink-soft px-3 py-2 text-[13px] text-white outline-none"
        >
          {KIND_FILTERS.map((f) => (
            <option key={f.key} value={f.key}>
              {f.label}
            </option>
          ))}
        </select>
      </div>
      <Panel>
        {entries === null && !error ? (
          <p className="px-4 py-6 text-sm text-muted-on-ink">Loading…</p>
        ) : !shown.length ? (
          <EmptyState title="Nothing here yet" />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[560px]">
              <thead className="border-b border-ink-line bg-ink/40">
                <tr>
                  <th className={th}>Event</th>
                  <th className={th}>Who</th>
                  <th className={th}>Details</th>
                  <th className={`${th} text-right`}>When</th>
                </tr>
              </thead>
              <tbody>
                {shown.map((e) => (
                  <tr key={e.id} className="border-b border-ink-line last:border-b-0">
                    <td className={td}>
                      {e.kind === 'login_failed' ? <StatusDot tone="warn">{KIND_LABEL[e.kind]}</StatusDot> : KIND_LABEL[e.kind]}
                    </td>
                    <td className={`${td} font-mono text-[12px] text-muted-on-ink`}>{e.actor?.email ?? '—'}</td>
                    <td className={`${td} text-muted-on-ink`}>
                      {[e.target, e.detail].filter(Boolean).join(' · ') || '—'}
                    </td>
                    <td className={`${td} text-right text-muted-on-ink`} title={formatDateTime(e.createdAt)}>
                      {timeAgo(e.createdAt)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>
    </SettingsGroup>
  );
}

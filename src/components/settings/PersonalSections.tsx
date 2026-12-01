'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useAuth } from '@/lib/AuthContext';
import {
  disconnectBitbucket,
  disconnectGithub,
  disconnectGitlab,
  getBitbucketStatus,
  getGithubStatus,
  getGitlabStatus,
  startHostConnect,
} from '@/lib/api';
import { DeleteAccountCard } from '@/components/DeleteAccountCard';
import { ApiKeySection, BadgeSection } from '@/components/IntegrationsPanel';
import { BitbucketLogoIcon, GithubLogoIcon, GitlabLogoIcon } from '@/components/icons';
import { formatDateTime } from '@/lib/time';
import { ErrorNote, Panel, Row, SettingsGroup, StatusDot, td, th } from './ui';

const ROLE: Record<string, string> = { owner: 'Owner', admin: 'Admin', member: 'Member' };

export function AccountSection() {
  const { user } = useAuth();
  if (!user) return null;
  return (
    <>
      <SettingsGroup title="Profile">
        <Panel>
          <Row label="Name">
            <span className="text-[13.5px] text-white">{user.name || '—'}</span>
          </Row>
          <Row label="Email" hint="Where reviews, invites and plan notices are sent.">
            <span className="font-mono text-[13px] text-muted-on-ink">{user.email}</span>
          </Row>
          <Row label="Member since">
            <span className="text-[13px] text-muted-on-ink">{formatDateTime(user.createdAt)}</span>
          </Row>
        </Panel>
      </SettingsGroup>

      <SettingsGroup title="Roles & access">
        <Panel>
          <table className="w-full">
            <thead className="border-b border-ink-line bg-ink/40">
              <tr>
                <th className={th}>Workspace</th>
                <th className={th}>Role</th>
                <th className={`${th} text-right`}>Plan</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td className={td}>{user.organization?.name ?? 'Personal workspace'}</td>
                <td className={`${td} text-muted-on-ink`}>{user.orgRole ? ROLE[user.orgRole] : 'Owner'}</td>
                <td className={`${td} text-right text-muted-on-ink`}>{user.plan.name}</td>
              </tr>
            </tbody>
          </table>
        </Panel>
        {!user.organization && (
          <p className="mt-2 text-[12px] text-muted-on-ink">
            Working with others?{' '}
            <Link href="/app/settings/organization" className="text-[#a58bff] hover:underline">
              Create an organization
            </Link>{' '}
            to share reviews, rules and a plan.
          </p>
        )}
      </SettingsGroup>

      <SettingsGroup title="Danger zone">
        <DeleteAccountCard />
      </SettingsGroup>
    </>
  );
}

type HostKey = 'github' | 'gitlab' | 'bitbucket';
type HostState = { connected: boolean; username: string | null; via?: string | null } | 'error' | null;

const HOSTS: Array<{ key: HostKey; name: string; icon: (p: { className?: string }) => React.ReactElement }> = [
  { key: 'github', name: 'GitHub', icon: GithubLogoIcon },
  { key: 'gitlab', name: 'GitLab', icon: GitlabLogoIcon },
  { key: 'bitbucket', name: 'Bitbucket', icon: BitbucketLogoIcon },
];

export function ConnectionsSection() {
  const [states, setStates] = useState<Record<HostKey, HostState>>({ github: null, gitlab: null, bitbucket: null });
  const [busy, setBusy] = useState<HostKey | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => {
    const set = (key: HostKey) => (s: HostState) => setStates((prev) => ({ ...prev, [key]: s }));
    getGithubStatus().then(set('github'), () => set('github')('error'));
    getGitlabStatus().then(set('gitlab'), () => set('gitlab')('error'));
    getBitbucketStatus().then(set('bitbucket'), () => set('bitbucket')('error'));
  }, []);
  useEffect(load, [load]);

  const connect = async (key: HostKey) => {
    setError(null);
    // Bitbucket connects with an app password, entered where repositories are picked.
    if (key === 'bitbucket') {
      window.location.assign('/app/repository?source=bitbucket');
      return;
    }
    setBusy(key);
    try {
      const { url } = await startHostConnect(key);
      window.location.assign(url);
    } catch (err) {
      setBusy(null);
      setError(err instanceof Error ? err.message : 'Could not start connecting.');
    }
  };

  const disconnect = async (key: HostKey, name: string) => {
    if (!confirm(`Disconnect ${name}? Past scans are kept; new scans of its repositories need it connected again.`)) return;
    setBusy(key);
    setError(null);
    try {
      await (key === 'github' ? disconnectGithub() : key === 'gitlab' ? disconnectGitlab() : disconnectBitbucket());
      load();
    } catch (err) {
      setError(err instanceof Error ? err.message : `Could not disconnect ${name}.`);
    } finally {
      setBusy(null);
    }
  };

  return (
    <SettingsGroup
      title="Linked accounts"
      description="The Git hosts Audit Bench Ai reads repositories and pull requests from with your access."
    >
      {error && <ErrorNote>{error}</ErrorNote>}
      <Panel>
        <table className="w-full">
          <thead className="border-b border-ink-line bg-ink/40">
            <tr>
              <th className={th}>Provider</th>
              <th className={th}>Status</th>
              <th className={`${th} text-right`}>Action</th>
            </tr>
          </thead>
          <tbody>
            {HOSTS.map(({ key, name, icon: Icon }) => {
              const s = states[key];
              const connected = s !== null && s !== 'error' && s.connected;
              return (
                <tr key={key} className="border-b border-ink-line last:border-b-0">
                  <td className={td}>
                    <span className="flex items-center gap-2.5">
                      <Icon className="h-[18px] w-[18px]" />
                      {name}
                      {connected && s.username && <span className="text-muted-on-ink">@{s.username}</span>}
                    </span>
                  </td>
                  <td className={td}>
                    {s === null ? (
                      <span className="text-[12px] text-muted-on-ink">Checking…</span>
                    ) : s === 'error' ? (
                      <StatusDot tone="warn">Unavailable</StatusDot>
                    ) : connected ? (
                      <StatusDot tone="ok">{s.via === 'app' ? 'Via GitHub App' : 'Connected'}</StatusDot>
                    ) : (
                      <StatusDot tone="off">Not connected</StatusDot>
                    )}
                  </td>
                  <td className={`${td} text-right`}>
                    {s !== null && s !== 'error' && (
                      <button
                        onClick={() => (connected ? disconnect(key, name) : connect(key))}
                        disabled={busy === key}
                        className={`cursor-pointer rounded-md border px-3 py-1 text-[12px] font-semibold disabled:cursor-wait disabled:opacity-60 ${
                          connected
                            ? 'border-ink-line text-muted-on-ink hover:border-critical/50 hover:text-[#F3B7BF]'
                            : 'border-cobalt/60 text-[#c9b8ff] hover:bg-cobalt hover:text-white'
                        }`}
                      >
                        {busy === key ? 'Working…' : connected ? 'Disconnect' : 'Connect'}
                      </button>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </Panel>
    </SettingsGroup>
  );
}

export function ApiKeysSection() {
  return (
    <>
      <SettingsGroup
        title="API key"
        description="For the CLI and CI pipelines. It acts as you: keep it in a secret store, never in code."
      >
        <ApiKeySection />
      </SettingsGroup>
      <SettingsGroup title="README badge" description="Show your latest verdict in a repository README.">
        <BadgeSection />
      </SettingsGroup>
    </>
  );
}

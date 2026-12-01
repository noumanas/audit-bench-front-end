'use client';

import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { RequireAuth } from '@/components/RequireAuth';
import { EmbeddedContext } from '@/components/settings/Embedded';
import { AccountSection, ApiKeysSection, ConnectionsSection } from '@/components/settings/PersonalSections';
import {
  AuditLogSection,
  BillingSection,
  CodeProvidersSection,
  IntegrationsSection,
  OrganizationSection,
  PeopleSection,
  RepositoriesSection,
} from '@/components/settings/OrgSections';
import { MemoryView, ReviewSettingsView } from '@/components/settings/ReviewRules';
import {
  BrainIcon,
  BuildingIcon,
  CardIcon,
  GitBranchIcon,
  KeyIcon,
  LayersIcon,
  LogIcon,
  PlugIcon,
  PullRequestIcon,
  UserIcon,
  UsersIcon,
} from '@/components/icons';

type Icon = (p: { className?: string }) => React.ReactElement;
interface SettingsPage {
  slug: string;
  label: string;
  icon: Icon;
  tag?: string;
  render: () => React.ReactNode;
}

const GROUPS: Array<{ label: string; pages: SettingsPage[] }> = [
  {
    label: 'Personal',
    pages: [
      { slug: 'account', label: 'Account', icon: UserIcon, render: () => <AccountSection /> },
      { slug: 'connections', label: 'Connections', icon: PlugIcon, render: () => <ConnectionsSection /> },
      { slug: 'api-keys', label: 'API keys', icon: KeyIcon, render: () => <ApiKeysSection /> },
    ],
  },
  {
    label: 'Organization',
    pages: [
      { slug: 'organization', label: 'Organization', icon: BuildingIcon, render: () => <OrganizationSection /> },
      { slug: 'people', label: 'People', icon: UsersIcon, render: () => <PeopleSection /> },
      { slug: 'code-providers', label: 'Code providers', icon: GitBranchIcon, render: () => <CodeProvidersSection /> },
      { slug: 'repositories', label: 'Repositories', icon: LayersIcon, render: () => <RepositoriesSection /> },
      { slug: 'integrations', label: 'Integrations', icon: PlugIcon, render: () => <IntegrationsSection /> },
      { slug: 'billing', label: 'Billing', icon: CardIcon, render: () => <BillingSection /> },
      { slug: 'audit-log', label: 'Audit log', icon: LogIcon, tag: 'Beta', render: () => <AuditLogSection /> },
    ],
  },
  {
    label: 'Products',
    pages: [
      { slug: 'code-review', label: 'Code review', icon: PullRequestIcon, render: () => <ReviewSettingsView /> },
      { slug: 'memory', label: 'Memory', icon: BrainIcon, render: () => <MemoryView /> },
    ],
  },
];

const ALL = GROUPS.flatMap((g) => g.pages.map((p) => ({ ...p, group: g.label })));

export default function SettingsPage() {
  const params = useParams<{ section?: string[] }>();
  const router = useRouter();
  const slug = params.section?.[0] ?? 'account';
  const current = ALL.find((p) => p.slug === slug) ?? ALL[0];

  return (
    <RequireAuth>
      <div className="flex min-h-screen flex-col lg:flex-row">
        {/* Settings menu: a column on wide screens, a dropdown on narrow ones. */}
        <aside className="hidden w-56 shrink-0 border-r border-ink-line px-3 py-5 lg:block">
          <div className="mb-4 px-2.5 text-[14px] font-semibold text-white">Settings</div>
          <nav aria-label="Settings" className="flex flex-col gap-5">
            {GROUPS.map((g) => (
              <div key={g.label}>
                <div className="mb-1 px-2.5 text-[11px] text-muted-on-ink/80">{g.label}</div>
                <div className="flex flex-col gap-0.5">
                  {g.pages.map((p) => {
                    const active = p.slug === current.slug;
                    const PIcon = p.icon;
                    return (
                      <Link
                        key={p.slug}
                        href={`/app/settings/${p.slug}`}
                        aria-current={active ? 'page' : undefined}
                        className={`flex items-center gap-2.5 rounded-md px-2.5 py-[7px] text-[13.5px] ${
                          active ? 'bg-ink-line/80 font-semibold text-white' : 'text-muted-on-ink hover:bg-ink-line/50 hover:text-white'
                        }`}
                      >
                        <PIcon className="h-4 w-4 shrink-0" />
                        {p.label}
                        {p.tag && (
                          <span className="ml-auto rounded bg-cobalt/20 px-1.5 py-px text-[10px] font-semibold text-[#c9b8ff]">{p.tag}</span>
                        )}
                      </Link>
                    );
                  })}
                </div>
              </div>
            ))}
          </nav>
        </aside>

        <div className="min-w-0 flex-1">
          <header className="flex flex-wrap items-center gap-3 border-b border-ink-line px-4 py-3.5 sm:px-8">
            <div className="text-[14px] text-muted-on-ink">
              {current.group} <span className="mx-1.5 text-ink-line">/</span>
              <span className="font-semibold text-white">{current.label}</span>
            </div>
            <select
              value={current.slug}
              onChange={(e) => router.push(`/app/settings/${e.target.value}`)}
              aria-label="Settings page"
              className="ml-auto rounded-md border border-ink-line bg-ink-soft px-2.5 py-1.5 text-[13px] text-white outline-none lg:hidden"
            >
              {GROUPS.map((g) => (
                <optgroup key={g.label} label={g.label}>
                  {g.pages.map((p) => (
                    <option key={p.slug} value={p.slug}>
                      {p.label}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
          </header>
          <div className="mx-auto max-w-4xl px-4 py-7 sm:px-8">
            <EmbeddedContext.Provider value={true}>{current.render()}</EmbeddedContext.Provider>
          </div>
        </div>
      </div>
    </RequireAuth>
  );
}

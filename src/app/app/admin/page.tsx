'use client';

import { Suspense, useEffect, useState } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { RequireAdmin } from '@/components/RequireAdmin';
import { AdminUsersTable } from '@/components/admin/AdminUsersTable';
import { PlanRequestsTable } from '@/components/admin/PlanRequestsTable';
import { WebVitalsTable } from '@/components/admin/WebVitalsTable';
import { RevenueDashboard } from '@/components/admin/RevenueDashboard';
import { GithubAppAdmin } from '@/components/admin/GithubAppAdmin';
import { EmailCampaigns } from '@/components/admin/EmailCampaigns';
import { ActivityLogPanel } from '@/components/admin/ActivityLogPanel';
import { NotificationBell } from '@/components/admin/NotificationBell';
import { ReviewQualityAdmin } from '@/components/admin/ReviewQualityAdmin';
import { getAdminActivitySummary } from '@/lib/api';
import { useAuth } from '@/lib/AuthContext';

type Tab = 'revenue' | 'activity' | 'requests' | 'users' | 'quality' | 'emails' | 'github-app' | 'vitals';

interface Section {
  id: Tab;
  label: string;
  /** Super-admin only; the API enforces this too. */
  superOnly?: boolean;
  /** Path data in the 24px stroke style of components/icons.tsx. */
  icon: string;
  description: string;
}

// Grouped like Settings: what's happening, who the customers are, how the product performs, and platform setup.
const GROUPS: Array<{ label: string; sections: Section[] }> = [
  {
    label: 'Overview',
    sections: [
      { id: 'activity', label: 'Activity', icon: 'M3 12h4l3-7 4 14 3-7h4', description: 'Sign-ups, sign-ins and plan requests as they happen.' },
      { id: 'revenue', label: 'Revenue', superOnly: true, icon: 'M4 19V9m6 10V5m6 14v-7m4 7H3', description: 'Subscriptions, payments and recurring revenue.' },
    ],
  },
  {
    label: 'Customers',
    sections: [
      {
        id: 'users',
        label: 'Users',
        icon: 'M16 19v-1a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4v1m6.5-9a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM21 19v-1a4 4 0 0 0-3-3.9M16 3.1a3.5 3.5 0 0 1 0 6.8',
        description: 'Accounts, plans, roles and usage.',
      },
      { id: 'requests', label: 'Plan requests', icon: 'M5 4h14v16l-7-3-7 3V4zm4 5h6m-6 4h4', description: 'Plan upgrades waiting for approval.' },
      { id: 'emails', label: 'Emails', superOnly: true, icon: 'M3 6h18v12H3zM3 7l9 6 9-6', description: 'Upgrade and re-engagement campaigns.' },
    ],
  },
  {
    label: 'Product',
    sections: [
      { id: 'quality', label: 'Review quality', icon: 'M9 12l2 2 4-4M12 3l7 3v5c0 4.5-3 8.2-7 9-4-.8-7-4.5-7-9V6l7-3z', description: 'Precision, dismissals and disputes across every team.' },
      { id: 'vitals', label: 'Web Vitals', icon: 'M12 3a9 9 0 1 0 9 9M12 12l5-5', description: 'How fast the site loads for real visitors.' },
    ],
  },
  {
    label: 'Platform',
    sections: [
      {
        id: 'github-app',
        label: 'GitHub App',
        superOnly: true,
        icon: 'M6 3v12m0 0a3 3 0 1 0 0 6 3 3 0 0 0 0-6zm12-6a3 3 0 1 0 0-6 3 3 0 0 0 0 6zm0 0a9 9 0 0 1-9 9',
        description: 'The GitHub App the bot reviews pull requests through.',
      },
    ],
  },
];

function Icon({ d }: { d: string }) {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={d} />
    </svg>
  );
}

export default function AdminPage() {
  return (
    <Suspense fallback={null}>
      <AdminPageInner />
    </Suspense>
  );
}

function AdminPageInner() {
  const { user } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const isSuperAdmin = user?.role === 'super_admin';
  const groups = GROUPS.map((g) => ({ ...g, sections: g.sections.filter((s) => !s.superOnly || isSuperAdmin) })).filter(
    (g) => g.sections.length,
  );
  const visible = groups.flatMap((g) => g.sections.map((s) => ({ ...s, group: g.label })));

  // The section lives in the URL (?tab=), so links keep working: GitHub returns to
  // ?tab=github-app and notification emails link to ?tab=activity.
  const requested = useSearchParams().get('tab');
  const fallback: Tab = isSuperAdmin ? 'revenue' : 'activity';
  const current = visible.find((s) => s.id === requested) ?? visible.find((s) => s.id === fallback) ?? visible[0];
  const go = (tab: Tab) => router.replace(`${pathname}?tab=${tab}`, { scroll: false });

  const [pending, setPending] = useState<number | null>(null);
  useEffect(() => {
    getAdminActivitySummary()
      .then((s) => setPending(s.pendingRequests))
      .catch(() => {});
  }, [current?.id]);

  if (!current) return null;

  return (
    <RequireAdmin>
      <div className="flex min-h-screen flex-col lg:flex-row">
        {/* Admin menu: a column on wide screens, a dropdown on narrow ones (same as Settings). */}
        <aside className="hidden w-56 shrink-0 border-r border-ink-line px-3 py-5 lg:block">
          <div className="mb-4 flex items-center gap-2 px-2.5">
            <span className="text-[14px] font-semibold text-white">Admin</span>
            <span className="rounded bg-cobalt/20 px-1.5 py-px text-[10px] font-semibold text-[#c9b8ff]">
              {isSuperAdmin ? 'Super admin' : 'Admin'}
            </span>
          </div>
          <nav aria-label="Admin" className="flex flex-col gap-5">
            {groups.map((g) => (
              <div key={g.label}>
                <div className="mb-1 px-2.5 text-[11px] text-muted-on-ink/80">{g.label}</div>
                <div className="flex flex-col gap-0.5">
                  {g.sections.map((s) => {
                    const active = s.id === current.id;
                    return (
                      <button
                        key={s.id}
                        onClick={() => go(s.id)}
                        aria-current={active ? 'page' : undefined}
                        className={`flex cursor-pointer items-center gap-2.5 rounded-md px-2.5 py-[7px] text-left text-[13.5px] ${
                          active ? 'bg-ink-line/80 font-semibold text-white' : 'text-muted-on-ink hover:bg-ink-line/50 hover:text-white'
                        }`}
                      >
                        <Icon d={s.icon} />
                        {s.label}
                        {s.id === 'requests' && pending ? (
                          <span className="ml-auto rounded-full bg-high/20 px-1.5 font-mono text-[10px] font-bold text-[#F0CE9A]">
                            {pending}
                          </span>
                        ) : null}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </nav>
        </aside>

        <div className="min-w-0 flex-1">
          <header className="flex flex-wrap items-center gap-3 border-b border-ink-line px-4 py-3 sm:px-8">
            <div className="text-[14px] text-muted-on-ink">
              Admin <span className="mx-1.5 text-ink-line">/</span>
              {current.group} <span className="mx-1.5 text-ink-line">/</span>
              <span className="font-semibold text-white">{current.label}</span>
            </div>
            <div className="ml-auto flex items-center gap-2">
              <select
                value={current.id}
                onChange={(e) => go(e.target.value as Tab)}
                aria-label="Admin section"
                className="rounded-md border border-ink-line bg-ink-soft px-2.5 py-1.5 text-[13px] text-white outline-none lg:hidden"
              >
                {groups.map((g) => (
                  <optgroup key={g.label} label={g.label}>
                    {g.sections.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.label}
                        {s.id === 'requests' && pending ? ` (${pending})` : ''}
                      </option>
                    ))}
                  </optgroup>
                ))}
              </select>
              <NotificationBell onNavigate={go} />
            </div>
          </header>

          <div className="mx-auto max-w-7xl px-4 py-7 sm:px-8">
            <div className="mb-5">
              <h1 className="text-lg font-semibold text-white">{current.label}</h1>
              <p className="mt-0.5 text-[13px] text-muted-on-ink">{current.description}</p>
            </div>
            {current.id === 'revenue' && isSuperAdmin && <RevenueDashboard />}
            {current.id === 'activity' && <ActivityLogPanel />}
            {current.id === 'requests' && <PlanRequestsTable />}
            {current.id === 'users' && <AdminUsersTable />}
            {current.id === 'quality' && <ReviewQualityAdmin />}
            {current.id === 'vitals' && <WebVitalsTable />}
            {current.id === 'github-app' && isSuperAdmin && <GithubAppAdmin />}
            {current.id === 'emails' && isSuperAdmin && <EmailCampaigns />}
          </div>
        </div>
      </div>
    </RequireAdmin>
  );
}

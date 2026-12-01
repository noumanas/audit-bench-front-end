'use client';

import { Suspense } from 'react';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { RequireAuth } from '@/components/RequireAuth';
import { AppPage, SectionTitle, headerButton } from '@/components/AppPage';
import { MemoryView, OutcomesCard, QualityCard, ReviewSettingsView } from '@/components/settings/ReviewRules';
import { EmbeddedContext } from '@/components/settings/Embedded';

const TABS = [
  { key: 'memory', label: 'Memory' },
  { key: 'settings', label: 'Review settings' },
  { key: 'quality', label: 'Quality' },
] as const;
type Tab = (typeof TABS)[number]['key'];

function RulesInner() {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const raw = params.get('tab');
  const tab: Tab = TABS.some((t) => t.key === raw) ? (raw as Tab) : 'memory';

  return (
    <AppPage
      crumbs={['Rules & Memory', TABS.find((t) => t.key === tab)!.label]}
      actions={
        <Link href="/docs/configuration" className={headerButton}>
          auditbench.md guide
        </Link>
      }
      tabs={[...TABS]}
      activeTab={tab}
      onTab={(k) => router.replace(`${pathname}?tab=${k}`, { scroll: false })}
    >
      <div className="mx-auto max-w-4xl">
        <EmbeddedContext.Provider value={true}>
          {tab === 'memory' && (
            <>
              <SectionTitle>Rules</SectionTitle>
              <MemoryView />
            </>
          )}
          {tab === 'settings' && (
            <>
              <SectionTitle>Strictness and tools</SectionTitle>
              <ReviewSettingsView />
            </>
          )}
          {tab === 'quality' && (
            <>
              <SectionTitle>Review quality</SectionTitle>
              <QualityCard />
              <OutcomesCard />
            </>
          )}
        </EmbeddedContext.Provider>
      </div>
    </AppPage>
  );
}

export default function ReviewRulesPage() {
  return (
    <RequireAuth>
      <Suspense fallback={null}>
        <RulesInner />
      </Suspense>
    </RequireAuth>
  );
}

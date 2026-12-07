'use client';

import { useState } from 'react';
import Link from 'next/link';
import { RequireAuth } from '@/components/RequireAuth';
import { AppPage, headerButton } from '@/components/AppPage';
import { TargetsPanel } from '@/components/dynamic-scan/TargetsPanel';
import { RunsPanel } from '@/components/dynamic-scan/RunsPanel';

type Tab = 'targets' | 'runs';

export default function DynamicScanPage() {
  return (
    <RequireAuth>
      <DynamicScanInner />
    </RequireAuth>
  );
}

function DynamicScanInner() {
  const [tab, setTab] = useState<Tab>('targets');
  const [focusRunId, setFocusRunId] = useState<string | null>(null);

  return (
    <AppPage
      crumbs={['Dynamic scan']}
      actions={
        <Link href="/docs" className={headerButton}>
          How it works
        </Link>
      }
      tabs={[
        { key: 'targets', label: 'Targets' },
        { key: 'runs', label: 'Scans' },
      ]}
      activeTab={tab}
      onTab={(k) => setTab(k)}
    >
      <div className="mx-auto max-w-4xl">
        <p className="mb-5 rounded-lg border border-ink-line bg-ink-soft/40 px-4 py-3 text-[12.5px] text-muted-on-ink">
          Dynamic scanning attacks a <span className="font-medium text-white">staging</span> app you&apos;ve verified you
          control, then maps each confirmed exploit back to the code. It never touches a host you haven&apos;t proven ownership of.
        </p>
        {tab === 'targets' ? (
          <TargetsPanel
            onScanStarted={(id) => {
              setFocusRunId(id);
              setTab('runs');
            }}
          />
        ) : (
          <RunsPanel key={focusRunId ?? 'list'} focusRunId={focusRunId} />
        )}
      </div>
    </AppPage>
  );
}

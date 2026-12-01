'use client';

import { useState } from 'react';
import Link from 'next/link';
import { RequireAuth } from '@/components/RequireAuth';
import { AppPage, downloadCsv, headerButton } from '@/components/AppPage';
import { FindingsExplorer, ReportFilters } from '@/components/analytics/FindingsExplorer';
import { DownloadIcon, SettingsIcon } from '@/components/icons';
import type { FindingsReport } from '@/lib/types';

export default function SecurityPage() {
  const [days, setDays] = useState(30);
  const [repo, setRepo] = useState('');
  const [report, setReport] = useState<FindingsReport | null>(null);

  const exportCsv = () =>
    report &&
    downloadCsv(
      `security-findings-${days}d-${new Date().toISOString().slice(0, 10)}.csv`,
      report.findings.map((f) => ({
        date: f.createdAt,
        title: f.title,
        severity: f.severity,
        file: f.path,
        line: f.line,
        review: f.sourceName,
        status: f.status,
        verification: f.verification ?? '',
      })),
    );

  return (
    <RequireAuth>
      <AppPage
        crumbs={['Security', 'Overview']}
        actions={
          <>
            <button onClick={exportCsv} disabled={!report?.findings.length} className={headerButton}>
              <DownloadIcon className="h-4 w-4" />
              Export
            </button>
            <Link href="/app/settings/code-review" className={headerButton}>
              <SettingsIcon className="h-4 w-4" />
              Analysis settings
            </Link>
          </>
        }
        tabs={[{ key: 'overview', label: 'Overview' }]}
        activeTab="overview"
        filters={<ReportFilters repo={repo} onRepo={setRepo} days={days} onDays={setDays} />}
      >
        <FindingsExplorer scope="security" days={days} repo={repo} onLoaded={setReport} />
      </AppPage>
    </RequireAuth>
  );
}

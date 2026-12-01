'use client';

import { RequireAuth } from '@/components/RequireAuth';
import { TeamView } from '@/components/settings/TeamView';

export default function TeamPage() {
  return (
    <RequireAuth>
      <TeamView />
    </RequireAuth>
  );
}

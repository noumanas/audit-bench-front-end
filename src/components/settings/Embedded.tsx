'use client';

import { createContext, useContext } from 'react';

/**
 * True when a page's content is shown inside the Settings hub rather than on
 * its own route: the content then drops its page padding, and PageHeader
 * shrinks to a section heading under the hub's own breadcrumb.
 */
export const EmbeddedContext = createContext(false);
export const useEmbedded = () => useContext(EmbeddedContext);

/** A page's outer container, or nothing extra when embedded in Settings. */
export function PageContainer({
  children,
  className = 'mx-auto max-w-4xl px-6 py-10',
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return useEmbedded() ? <>{children}</> : <div className={className}>{children}</div>;
}

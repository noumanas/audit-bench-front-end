'use client';

import { useState } from 'react';
import type { WithdrawnFinding } from '@/lib/types';
import { ChevronRightIcon } from './icons';

/**
 * Findings the independent second check tested against the code and
 * withdrew, with its reason. Shown collapsed, so a wrong withdrawal (a real
 * problem the check talked itself out of) can still be spotted.
 */
export function WithdrawnFindings({ items }: { items?: WithdrawnFinding[] | null }) {
  const [open, setOpen] = useState(false);
  if (!items?.length) return null;
  return (
    <div className="mt-2 rounded-lg border border-dashed border-paper-line bg-paper px-3.5 py-2.5">
      <button
        onClick={() => setOpen(!open)}
        aria-expanded={open}
        className="flex w-full cursor-pointer items-center gap-2 text-left text-[12.5px] text-muted-on-paper hover:text-black"
      >
        <ChevronRightIcon className={`h-3.5 w-3.5 shrink-0 transition-transform ${open ? 'rotate-90' : ''}`} />
        <span>
          <span className="font-semibold text-black">{items.length}</span> withdrawn after a second check
        </span>
      </button>
      {open && (
        <div className="mt-2 space-y-2">
          <p className="text-[11.5px] leading-relaxed text-muted-on-paper">
            A second, independent check tested these against the code and found them wrong, so they aren&rsquo;t
            counted. If one of them is real, treat it as a finding.
          </p>
          <ul className="space-y-1.5">
            {items.map((w, i) => (
              <li key={i} className="rounded-md border border-paper-line bg-paper-card px-3 py-2">
                <div className="flex flex-wrap items-baseline gap-x-2">
                  <span className="text-[13px] font-semibold text-black line-through decoration-muted-on-paper/60">
                    {w.title}
                  </span>
                  <span className="font-mono text-[11px] text-muted-on-paper">
                    {w.severity} · {w.category}
                    {w.line != null ? ` · L${w.line}` : ''}
                  </span>
                </div>
                <p className="mt-0.5 text-[12.5px] leading-relaxed text-black">
                  <span className="text-muted-on-paper">Why withdrawn: </span>
                  {w.reason}
                </p>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

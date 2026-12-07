'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useAuth } from '@/lib/AuthContext';
import { getUsage } from '@/lib/api';
import { Usage } from '@/lib/types';
import { Logo } from './Logo';
import {
  BookIcon,
  BrainIcon,
  BuildingIcon,
  CardIcon,
  ChartIcon,
  ChevronUpDownIcon,
  EyeIcon,
  FileIcon,
  GitBranchIcon,
  GridIcon,
  LogOutIcon,
  PullRequestIcon,
  SettingsIcon,
  ShieldIcon,
} from './icons';

type IconType = (props: { className?: string }) => React.ReactElement;
type NavLink = { href: string; label: string; icon: IconType; tag?: string };

/** The daily work: what was reviewed, what's risky, what the reviewer learned, how it's going. */
const MAIN: NavLink[] = [
  { href: '/app/dashboard', label: 'Overview', icon: GridIcon },
  { href: '/app/reviews', label: 'Code Review', icon: PullRequestIcon },
  { href: '/app/security', label: 'Security', icon: ShieldIcon },
  { href: '/app/rules', label: 'Rules & Memory', icon: BrainIcon },
  { href: '/app/analytics', label: 'Analytics', icon: ChartIcon },
];

const RUN: NavLink[] = [
  { href: '/app', label: 'Audit a file', icon: FileIcon },
  { href: '/app/repository', label: 'Scan a repository', icon: GitBranchIcon },
];

const PRODUCTS: NavLink[] = [
  { href: '/app/dynamic-scan', label: 'Dynamic scan', icon: ShieldIcon, tag: 'Beta' },
  { href: '/app/compliance', label: 'Compliance', icon: ShieldIcon, tag: 'Team' },
  // Enterprise only: the page shows an upgrade prompt to other plans (see DueDiligenceGate).
  { href: '/app/due-diligence', label: 'Due diligence', icon: FileIcon, tag: 'Enterprise' },
  // Gated per plan (Team/Enterprise); the page shows an upgrade prompt otherwise.
  { href: '/app/lab', label: 'Alignment lab', icon: EyeIcon },
];

function isActive(pathname: string, href: string): boolean {
  if (href === '/app') return pathname === '/app';
  return pathname === href || pathname.startsWith(`${href}/`);
}

function NavItem({ link, pathname, onNavigate }: { link: NavLink; pathname: string; onNavigate?: () => void }) {
  const active = isActive(pathname, link.href);
  const Icon = link.icon;
  return (
    <Link
      href={link.href}
      onClick={onNavigate}
      aria-current={active ? 'page' : undefined}
      className={`flex items-center gap-2.5 rounded-md px-2.5 py-[7px] text-[13.5px] transition-colors ${
        active ? 'bg-ink-line/80 font-semibold text-white' : 'text-muted-on-ink hover:bg-ink-line/50 hover:text-white'
      }`}
    >
      <Icon className={`h-[17px] w-[17px] shrink-0 ${active ? 'text-[#a58bff]' : ''}`} />
      <span className="truncate">{link.label}</span>
      {link.tag && (
        <span className="ml-auto rounded border border-ink-line px-1.5 py-px font-mono text-[9px] font-bold tracking-wide text-muted-on-ink uppercase">
          {link.tag}
        </span>
      )}
    </Link>
  );
}

function Group({ label, links, pathname, onNavigate }: { label?: string; links: NavLink[]; pathname: string; onNavigate?: () => void }) {
  return (
    <div>
      {label && <div className="mb-1 px-2.5 text-[10.5px] font-medium tracking-wide text-muted-on-ink/70 uppercase">{label}</div>}
      <div className="flex flex-col gap-0.5">
        {links.map((l) => (
          <NavItem key={l.href} link={l} pathname={pathname} onNavigate={onNavigate} />
        ))}
      </div>
    </div>
  );
}

function NavLinks({ isAdmin, pathname, onNavigate }: { isAdmin: boolean; pathname: string; onNavigate?: () => void }) {
  return (
    <nav className="flex flex-col gap-5 px-3" aria-label="Main">
      <Group links={MAIN} pathname={pathname} onNavigate={onNavigate} />
      <Group label="Run a review" links={RUN} pathname={pathname} onNavigate={onNavigate} />
      <Group label="More products" links={PRODUCTS} pathname={pathname} onNavigate={onNavigate} />
      <div className="border-t border-ink-line pt-4">
        <Group
          links={[
            { href: '/app/settings', label: 'Settings', icon: SettingsIcon },
            ...(isAdmin ? [{ href: '/app/admin', label: 'Admin', icon: BuildingIcon }] : []),
          ]}
          pathname={pathname}
          onNavigate={onNavigate}
        />
      </div>
    </nav>
  );
}

function CreditsMeter() {
  const [usage, setUsage] = useState<Usage | null>(null);
  useEffect(() => {
    getUsage()
      .then(setUsage)
      .catch(() => {});
  }, []);
  if (!usage) return null;
  if (usage.monthlyLimit == null) {
    return <div className="px-4 pb-2 text-[11px] text-muted-on-ink">Unlimited audits this month</div>;
  }
  const remaining = Math.max(0, usage.monthlyLimit - usage.monthlyUsed);
  const pct = Math.max(4, Math.min(100, Math.round((remaining / usage.monthlyLimit) * 100)));
  const low = remaining <= usage.monthlyLimit * 0.15;
  return (
    <Link href="/app/settings/billing" className="block px-4 pb-3 hover:opacity-90" title="Plan and usage">
      <div className="flex items-baseline justify-between text-[11px] text-muted-on-ink">
        <span>Credits</span>
        <span className="font-mono text-white tabular-nums">
          {remaining}/{usage.monthlyLimit}
        </span>
      </div>
      <div className="mt-1.5 h-1 w-full overflow-hidden rounded-full bg-ink-line">
        <div className={`h-full rounded-full ${low ? 'bg-critical' : 'bg-cobalt'}`} style={{ width: `${pct}%` }} />
      </div>
    </Link>
  );
}

/** The workspace button at the bottom, with a menu for docs, plan, organization settings and signing out. */
function WorkspaceMenu({ onLogout, onNavigate }: { onLogout: () => void; onNavigate?: () => void }) {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent | KeyboardEvent) => {
      if (e instanceof KeyboardEvent ? e.key === 'Escape' : !ref.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', close);
    document.addEventListener('keydown', close);
    return () => {
      document.removeEventListener('mousedown', close);
      document.removeEventListener('keydown', close);
    };
  }, [open]);

  if (!user) return null;
  const name = user.organization?.name ?? 'Personal workspace';
  const go = () => {
    setOpen(false);
    onNavigate?.();
  };
  const item = 'flex w-full cursor-pointer items-center gap-2.5 rounded-md px-2.5 py-2 text-[13px] text-[#e5e5e5] hover:bg-ink-line';

  return (
    <div ref={ref} className="relative border-t border-ink-line p-2">
      {open && (
        <div
          role="menu"
          className="absolute right-2 bottom-full left-2 mb-1 rounded-lg border border-ink-line bg-ink-soft p-1.5 shadow-2xl shadow-black/60"
        >
          <div className="truncate px-2.5 pt-1 pb-2 text-[11.5px] text-muted-on-ink">{user.email}</div>
          <Link role="menuitem" href="/docs" onClick={go} className={item}>
            <BookIcon className="h-4 w-4" /> Docs
          </Link>
          <Link role="menuitem" href="/app/settings/billing" onClick={go} className={item}>
            <CardIcon className="h-4 w-4" /> Plan &amp; billing
          </Link>
          <div className="my-1 border-t border-ink-line" />
          <Link role="menuitem" href="/app/settings/organization" onClick={go} className={item}>
            <BuildingIcon className="h-4 w-4" /> Organization settings
          </Link>
          <div className="my-1 border-t border-ink-line" />
          <button
            role="menuitem"
            onClick={() => {
              setOpen(false);
              onLogout();
            }}
            className={item}
          >
            <LogOutIcon className="h-4 w-4" /> Log out
          </button>
        </div>
      )}
      <button
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="menu"
        aria-expanded={open}
        className="flex w-full cursor-pointer items-center gap-2.5 rounded-md px-2.5 py-2 text-left hover:bg-ink-line/60"
      >
        <BuildingIcon className="h-[17px] w-[17px] shrink-0 text-muted-on-ink" />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[13px] font-semibold text-white">{name}</span>
          <span className="block truncate text-[11px] text-muted-on-ink">{user.plan.name} plan</span>
        </span>
        <ChevronUpDownIcon className="h-4 w-4 shrink-0 text-muted-on-ink" />
      </button>
    </div>
  );
}

export function Sidebar() {
  const pathname = usePathname();
  const { user, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const isAdmin = user?.role === 'admin' || user?.role === 'super_admin';

  const handleLogout = () => {
    setOpen(false);
    logout();
  };

  const footer = (onNavigate?: () => void) => (
    <div className="mt-auto pt-4">
      <CreditsMeter />
      <WorkspaceMenu onLogout={handleLogout} onNavigate={onNavigate} />
    </div>
  );

  return (
    <>
      {/* Mobile top bar: the persistent sidebar below is desktop-only */}
      <div className="flex items-center justify-between border-b border-ink-line px-4 py-3 md:hidden print:hidden">
        <Link href="/app/dashboard">
          <Logo size="md" />
        </Link>
        <button
          onClick={() => setOpen(true)}
          aria-label="Open menu"
          aria-expanded={open}
          className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-md border border-ink-line text-lg text-muted-on-ink"
        >
          ☰
        </button>
      </div>

      {open && (
        <div className="fixed inset-0 z-50 flex md:hidden">
          <div className="absolute inset-0 bg-black/60" onClick={() => setOpen(false)} />
          <div className="fade-up relative flex h-full w-72 flex-col overflow-y-auto bg-ink-soft">
            <div className="flex items-center justify-between px-4 py-4">
              <Link href="/app/dashboard" onClick={() => setOpen(false)}>
                <Logo size="md" />
              </Link>
              <button onClick={() => setOpen(false)} aria-label="Close menu" className="cursor-pointer text-lg text-muted-on-ink hover:text-white">
                ✕
              </button>
            </div>
            <NavLinks isAdmin={isAdmin} pathname={pathname} onNavigate={() => setOpen(false)} />
            {footer(() => setOpen(false))}
          </div>
        </div>
      )}

      {/* Desktop: sticky and viewport-height, so it stays put while <main> scrolls. */}
      <aside className="hidden shrink-0 flex-col border-r border-ink-line bg-ink-soft md:sticky md:top-0 md:flex md:h-screen md:w-60 md:overflow-y-auto print:hidden">
        <div className="px-5 py-5">
          <Link href="/app/dashboard" className="transition-opacity hover:opacity-80">
            <Logo size="md" />
          </Link>
        </div>
        <NavLinks isAdmin={isAdmin} pathname={pathname} />
        {footer()}
      </aside>
    </>
  );
}

import Link from 'next/link';
import { can, ROLE_LABEL, type Role } from '@unigate/shared';

const NAV: { href: string; label: string; area: Parameters<typeof can>[1] }[] = [
  { href: '/dashboard', label: 'Overview', area: 'applications' },
  { href: '/applications', label: 'Applications', area: 'applications' },
  { href: '/records', label: 'Records hub', area: 'records' },
  { href: '/payments', label: 'Paystack ledger', area: 'payments' },
  { href: '/programs', label: 'Programmes', area: 'forms' },
  { href: '/settings/branding', label: 'Branding', area: 'branding' },
  { href: '/settings/banners', label: 'Banners', area: 'branding' },
  { href: '/settings/fees', label: 'Fees & pricing', area: 'fees' },
  { href: '/settings/forms', label: 'Form builder', area: 'forms' },
  { href: '/settings/content', label: 'FAQs & sessions', area: 'branding' },
  { href: '/settings/staff', label: 'Staff & roles', area: 'staff' },
  { href: '/settings/logs', label: 'Audit logs', area: 'logs' },
];

export function Sidebar({ role, name, email }: { role: Role; name: string; email: string }) {
  const items = NAV.filter((n) => can(role, n.area) || (n.href === '/dashboard'));
  return (
    <aside className="border-b border-line bg-primary text-white lg:fixed lg:inset-y-0 lg:w-60 lg:border-b-0">
      <div className="flex items-center justify-between px-4 py-3 lg:block">
        <p className="font-heading text-lg font-bold">Admin</p>
        <p className="hidden text-xs opacity-80 lg:block">{name} · {ROLE_LABEL[role]}</p>
      </div>
      <nav aria-label="Admin" className="flex gap-1 overflow-x-auto px-2 pb-2 lg:block lg:space-y-0.5 lg:overflow-visible lg:px-3">
        {items.map((n) => <Link key={n.href} href={n.href} className="block whitespace-nowrap rounded-ctl px-3 py-2 text-sm hover:bg-white/15">{n.label}</Link>)}
        <Link href="/security" className="block whitespace-nowrap rounded-ctl px-3 py-2 text-sm hover:bg-white/15">My security</Link>
      </nav>
      <form action="/auth/signout" method="post" className="px-4 pb-3 lg:absolute lg:bottom-0 lg:w-full">
        <p className="mb-1 hidden truncate text-xs opacity-70 lg:block">{email}</p>
        <button className="text-sm underline opacity-90">Sign out</button>
      </form>
    </aside>
  );
}

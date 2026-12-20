import { requireStaff } from '@/lib/session';
import { Sidebar } from '@/components/Sidebar';

export const dynamic = 'force-dynamic';

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const staff = await requireStaff();
  return (
    <div className="min-h-screen">
      <Sidebar role={staff.role} name={staff.full_name} email={staff.email} />
      <main className="px-4 py-6 lg:ml-60 lg:px-8">{children}</main>
    </div>
  );
}

import { getPublicConfig } from '@/lib/config';
import { MaintenancePage } from '@/components/MaintenancePage';
export const metadata = { robots: { index: false } };
export default async function Preview() {
  const { settings } = await getPublicConfig();
  return <div className="fixed inset-0 z-50 overflow-auto"><MaintenancePage name={settings.site_name} message={settings.maintenance_message} logo={settings.logo_light_url} whatsapp={settings.whatsapp_number} /></div>;
}

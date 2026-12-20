import { NextResponse } from 'next/server';
import { getPublicConfig } from '@/lib/config';

export async function GET() {
  const { settings, banners, session } = await getPublicConfig();
  const { maintenance_message, ...rest } = settings;
  return NextResponse.json({ settings: rest, banners, session, maintenance_message: settings.maintenance_mode ? maintenance_message : null });
}

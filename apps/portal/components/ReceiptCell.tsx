'use client';
import { useState } from 'react';
import Link from 'next/link';
import { PayButton } from './PayButton';

/** Receipt link. Locked until the receipt fee is paid; the price only appears after the person taps it. */
export function ReceiptCell({ reference, refNo, unlocked, priceNaira }: { reference: string; refNo: string; unlocked: boolean; priceNaira: number }) {
  const [open, setOpen] = useState(false);
  if (unlocked) return <Link className="text-primary underline" href={`/dashboard/receipt/${reference}`}>View receipt</Link>;
  if (!open) return <button type="button" className="text-primary underline" onClick={() => setOpen(true)}>Receipt</button>;
  return (
    <div className="space-y-2 rounded-ctl border border-line bg-canvas p-3 text-left">
      <p className="text-sm">Generating this receipt costs <strong>₦{priceNaira.toLocaleString('en-NG')}</strong>.</p>
      <div className="flex flex-wrap items-center gap-2">
        <PayButton kind="receipt" refNo={refNo} target={reference} label={`Pay ₦${priceNaira.toLocaleString('en-NG')} and generate`} variant="btn-primary btn-sm" />
        <button type="button" className="btn-outline btn-sm" onClick={() => setOpen(false)}>Cancel</button>
      </div>
    </div>
  );
}

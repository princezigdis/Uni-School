import type { Metadata } from 'next';
import { PageTitle } from '@unigate/ui';

export const metadata: Metadata = { title: 'Terms of use' };

export default function Terms() {
  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <PageTitle title="Terms of use" subtitle="Please read before you apply." />
      <div className="card space-y-3 text-[15px] leading-relaxed">
        <p>By applying you confirm that all information and documents you submit are true and belong to you. False information can lead to withdrawal of your application or admission.</p>
        <p>Application and records fees are paid online through Paystack. Fees are fixed by the school, are shown before you pay, and are not refundable unless the school decides otherwise.</p>
        <p>Your name and application type cannot be changed after you start an application. Check them carefully.</p>
        <p>We use your details only to process your application and records requests, and to contact you about them. We do not sell your data.</p>
        <p>The school may update these terms. Contact support if you have questions.</p>
      </div>
    </div>
  );
}

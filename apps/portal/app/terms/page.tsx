import type { Metadata } from 'next';
import { PageTitle } from '@unigate/ui';

export const metadata: Metadata = { title: 'Terms of use' };

export default function Terms() {
  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <PageTitle title="Terms of use" subtitle="Please read before you apply." />
      <div className="card space-y-3 text-[15px] leading-relaxed">
        <h2 className="font-heading text-[17px] font-semibold">1. Your information</h2>
        <p>By applying you confirm that all information and documents you submit are true and belong to you. False or forged information can lead to your application being rejected or your admission being withdrawn.</p>
        <h2 className="font-heading text-[17px] font-semibold">2. Your reference number</h2>
        <p>There are no accounts or passwords. Your 10-digit reference number and your surname are what give access to your application. Keep your reference number safe and do not share it. The school is not responsible for loss that results from a reference number you share.</p>
        <h2 className="font-heading text-[17px] font-semibold">3. Name and application type</h2>
        <p>Your name and application type cannot be changed after you start an application. Check them carefully before you continue.</p>
        <h2 className="font-heading text-[17px] font-semibold">4. Programmes and eligibility</h2>
        <p>You can only apply for programmes shown on the Programmes list. Check the requirements for your programme before you pay. Meeting the minimum requirements does not guarantee admission.</p>
        <h2 className="font-heading text-[17px] font-semibold">5. Fees and payments</h2>
        <p>Fees are fixed by the school and shown before you pay. Payments are made online through Paystack. Fees may not be refunded, including where you pay for a programme that is not offered or where your details were entered wrongly.</p>
        <h2 className="font-heading text-[17px] font-semibold">6. Application slip and receipts</h2>
        <p>Your application slip and each payment receipt are issued after the fee shown for them is paid. A slip or receipt is valid only for the application or payment it was issued for.</p>
        <h2 className="font-heading text-[17px] font-semibold">7. Documents and verification</h2>
        <p>The school may ask you to correct or re-upload documents and may ask for original copies for checking. Where physical copies are required, bring them within the time stated on your slip.</p>
        <h2 className="font-heading text-[17px] font-semibold">8. Your data</h2>
        <p>We use your details only to process your application and records requests, and to contact you about them. We do not sell your data. We keep it only as long as the school needs it.</p>
        <h2 className="font-heading text-[17px] font-semibold">9. Changes to these terms</h2>
        <p>The school may update these terms. Contact support on WhatsApp if you have questions.</p>
      </div>
    </div>
  );
}

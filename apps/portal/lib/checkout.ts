/** Opens the Paystack payment window on top of the page, so the customer never leaves the site. */
export async function openCheckout(j: { authorization_url: string; access_code?: string; reference: string; free?: boolean }): Promise<void> {
  const done = () => window.location.assign(`/payment/callback?reference=${encodeURIComponent(j.reference)}`);
  if (j.free || !j.access_code) { window.location.assign(j.authorization_url); return; }
  try {
    const { default: PaystackPop } = await import('@paystack/inline-js');
    const popup = new PaystackPop();
    await new Promise<void>((resolve) => {
      popup.resumeTransaction(j.access_code!, {
        onSuccess: () => { done(); resolve(); },
        onCancel: () => resolve(),
        onError: () => { window.location.assign(j.authorization_url); resolve(); },
      });
    });
  } catch {
    window.location.assign(j.authorization_url); // fallback if the popup cannot load
  }
}

import { Fraunces, DM_Sans } from 'next/font/google';

const display = Fraunces({ subsets: ['latin'], weight: ['500', '600'], style: ['normal', 'italic'], display: 'swap' });
const body = DM_Sans({ subsets: ['latin'], weight: ['400', '500', '600'], display: 'swap' });

// Fine film-grain texture, drawn by the browser (no image file needed).
const GRAIN = "url(\"data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='180' height='180'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='.9' numOctaves='2' stitchTiles='stitch'/><feColorMatrix values='0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0 0 0 .55 0'/></filter><rect width='100%' height='100%' filter='url(%23n)'/></svg>\")";

export function MaintenancePage({ name, message, logo, whatsapp }: { name: string; message: string | null; logo: string | null; whatsapp: string | null }) {
  return (
    <main className={`${body.className} relative isolate flex min-h-screen flex-col overflow-hidden text-[#f4efe6]`} style={{ background: '#0a0f1e' }}>
      <style>{`
        @keyframes mt-pulse{0%,100%{opacity:1;transform:scale(1)}50%{opacity:.35;transform:scale(.7)}}
        @keyframes mt-slide{0%{transform:translateX(-100%)}100%{transform:translateX(260%)}}
        @keyframes mt-float{0%,100%{transform:translate3d(0,0,0)}50%{transform:translate3d(0,-18px,0)}}
        @media (prefers-reduced-motion:reduce){*{animation:none!important}}
      `}</style>

      {/* colour glows */}
      <div aria-hidden className="absolute -left-32 -top-32 -z-10 h-[420px] w-[420px] rounded-full opacity-60 blur-3xl" style={{ background: 'radial-gradient(circle,#f5b942 0%,rgba(245,185,66,0) 70%)', animation: 'mt-float 9s ease-in-out infinite' }} />
      <div aria-hidden className="absolute -bottom-40 -right-24 -z-10 h-[480px] w-[480px] rounded-full opacity-50 blur-3xl" style={{ background: 'radial-gradient(circle,#2ec4b6 0%,rgba(46,196,182,0) 70%)', animation: 'mt-float 11s ease-in-out infinite reverse' }} />
      {/* grain + fine grid */}
      <div aria-hidden className="absolute inset-0 -z-10 opacity-[.12] mix-blend-overlay" style={{ backgroundImage: GRAIN }} />
      <div aria-hidden className="absolute inset-0 -z-10 opacity-[.07]" style={{ backgroundImage: 'linear-gradient(#fff 1px,transparent 1px),linear-gradient(90deg,#fff 1px,transparent 1px)', backgroundSize: '44px 44px', maskImage: 'radial-gradient(ellipse at center,#000 30%,transparent 75%)', WebkitMaskImage: 'radial-gradient(ellipse at center,#000 30%,transparent 75%)' }} />

      <header className="flex items-center gap-3 px-6 pt-7 sm:px-10">
        {logo ? <img src={logo} alt={name} className="h-10 w-auto" /> : <span className="text-[15px] font-semibold tracking-wide">{name}</span>}
      </header>

      <section className="mx-auto flex w-full max-w-2xl flex-1 flex-col justify-center px-6 py-12 sm:px-10">
        <span className="inline-flex w-fit items-center gap-2 rounded-full border px-3.5 py-1.5 text-[12px] font-medium uppercase tracking-[.18em]" style={{ borderColor: 'rgba(245,185,66,.45)', color: '#f5b942', background: 'rgba(245,185,66,.08)' }}>
          <span className="h-2 w-2 rounded-full" style={{ background: '#f5b942', animation: 'mt-pulse 1.6s ease-in-out infinite' }} />
          Scheduled maintenance
        </span>

        <h1 className={`${display.className} mt-7 text-[44px] font-medium leading-[1.02] tracking-tight sm:text-[68px]`}>
          We’ll be <em className="italic" style={{ color: '#f5b942' }}>right back.</em>
        </h1>

        <p className="mt-6 max-w-md text-[17px] leading-relaxed text-[#f4efe6]/75">
          {message || 'We are making the portal better. Your applications and payments are safe, and nothing you did before is lost.'}
        </p>

        <div className="mt-9 max-w-md">
          <div className="relative h-[5px] overflow-hidden rounded-full" style={{ background: 'rgba(244,239,230,.14)' }}>
            <div className="absolute inset-y-0 left-0 w-2/5 rounded-full" style={{ background: 'linear-gradient(90deg,#f5b942,#2ec4b6)', animation: 'mt-slide 2.4s cubic-bezier(.6,0,.4,1) infinite' }} />
          </div>
          <p className="mt-3 text-[13px] text-[#f4efe6]/55">Update in progress. This page refreshes when we are done.</p>
        </div>

        {whatsapp && (
          <a href={`https://wa.me/${whatsapp.replace(/\D/g, '')}`} className="mt-10 inline-flex w-fit items-center gap-2 rounded-full px-5 py-3 text-[14px] font-semibold transition-transform active:scale-95" style={{ background: '#f4efe6', color: '#0a0f1e' }}>
            Need help? Message support
            <span aria-hidden>→</span>
          </a>
        )}
      </section>

      <footer className="px-6 pb-7 text-[12px] text-[#f4efe6]/45 sm:px-10">© {name}</footer>
    </main>
  );
}

import { Fraunces, DM_Sans } from 'next/font/google';

const display = Fraunces({ subsets: ['latin'], weight: ['400', '500', '600'], style: ['normal', 'italic'], display: 'swap' });
const body = DM_Sans({ subsets: ['latin'], weight: ['400', '500', '600'], display: 'swap' });

// Fine film-grain texture, drawn by the browser (no image file needed).
const GRAIN = "url(\"data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='180' height='180'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='.9' numOctaves='2' stitchTiles='stitch'/><feColorMatrix values='0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0 0 0 .55 0'/></filter><rect width='100%' height='100%' filter='url(%23n)'/></svg>\")";

// Palette taken from the bird: magenta, violet, blue, teal, lime.
const FEATHERS = [
  { left: '8%', size: 46, dur: 19, delay: -2, from: '#e879f9', to: '#7c3aed', rot: -24 },
  { left: '22%', size: 30, dur: 25, delay: -11, from: '#38bdf8', to: '#2dd4bf', rot: 18 },
  { left: '38%', size: 38, dur: 22, delay: -6, from: '#a3e635', to: '#2dd4bf', rot: -10 },
  { left: '56%', size: 52, dur: 27, delay: -15, from: '#f472b6', to: '#a855f7', rot: 28 },
  { left: '71%', size: 34, dur: 21, delay: -9, from: '#60a5fa', to: '#818cf8', rot: -32 },
  { left: '84%', size: 44, dur: 24, delay: -4, from: '#c084fc', to: '#38bdf8', rot: 14 },
  { left: '93%', size: 26, dur: 29, delay: -18, from: '#2dd4bf', to: '#a3e635', rot: -18 },
];

function Feather({ f, i }: { f: (typeof FEATHERS)[number]; i: number }) {
  const id = `fg${i}`;
  return (
    <svg aria-hidden viewBox="-30 -180 60 190" width={f.size} className="absolute bottom-[-12%] -z-10" style={{ left: f.left, animation: `lb-drift ${f.dur}s linear ${f.delay}s infinite`, ['--r' as string]: `${f.rot}deg`, opacity: 0 }}>
      <defs><linearGradient id={id} x1="0" y1="1" x2="0" y2="0"><stop offset="0" stopColor={f.from} /><stop offset="1" stopColor={f.to} /></linearGradient></defs>
      <path d="M0,8 C22,-40 26,-120 2,-176 C-20,-120 -18,-40 0,8Z" fill={`url(#${id})`} />
      <path d="M0,8 C1,-60 1,-120 2,-170" stroke="#07061a" strokeOpacity=".35" strokeWidth="1.4" fill="none" />
    </svg>
  );
}

export function MaintenancePage({ message, whatsapp }: { name?: string; message: string | null; logo?: string | null; whatsapp: string | null }) {
  return (
    <main className={`${body.className} relative isolate flex min-h-screen flex-col items-center overflow-hidden text-[#f3f0ff]`} style={{ background: '#07061a' }}>
      <style>{`
        @keyframes lb-float{0%,100%{transform:translateY(0) rotate(-1.5deg)}50%{transform:translateY(-14px) rotate(1.5deg)}}
        @keyframes lb-drift{0%{transform:translate3d(0,0,0) rotate(var(--r));opacity:0}10%{opacity:.5}85%{opacity:.35}100%{transform:translate3d(40px,-125vh,0) rotate(calc(var(--r) + 50deg));opacity:0}}
        @keyframes lb-aurora{0%,100%{transform:translate3d(0,0,0) scale(1)}50%{transform:translate3d(30px,-24px,0) scale(1.12)}}
        @keyframes lb-glow{0%,100%{opacity:.55}50%{opacity:.9}}
        @media (prefers-reduced-motion:reduce){*{animation:none!important}}
      `}</style>

      {/* aurora glows in the colours of the bird */}
      <div aria-hidden className="absolute -left-40 top-[-8%] -z-10 h-[520px] w-[520px] rounded-full blur-3xl" style={{ background: 'radial-gradient(circle,rgba(168,85,247,.55),rgba(168,85,247,0) 70%)', animation: 'lb-aurora 14s ease-in-out infinite' }} />
      <div aria-hidden className="absolute -right-44 top-[22%] -z-10 h-[560px] w-[560px] rounded-full blur-3xl" style={{ background: 'radial-gradient(circle,rgba(56,189,248,.45),rgba(56,189,248,0) 70%)', animation: 'lb-aurora 17s ease-in-out -5s infinite' }} />
      <div aria-hidden className="absolute -bottom-52 left-[10%] -z-10 h-[520px] w-[520px] rounded-full blur-3xl" style={{ background: 'radial-gradient(circle,rgba(45,212,191,.38),rgba(163,230,53,.12) 55%,rgba(45,212,191,0) 72%)', animation: 'lb-aurora 19s ease-in-out -9s infinite' }} />
      <div aria-hidden className="absolute -bottom-20 -right-20 -z-10 h-[360px] w-[360px] rounded-full blur-3xl" style={{ background: 'radial-gradient(circle,rgba(244,114,182,.35),rgba(244,114,182,0) 70%)', animation: 'lb-aurora 16s ease-in-out -2s infinite' }} />

      {/* drifting feathers */}
      {FEATHERS.map((f, i) => <Feather key={i} f={f} i={i} />)}

      {/* texture */}
      <div aria-hidden className="absolute inset-0 -z-10 opacity-[.13] mix-blend-overlay" style={{ backgroundImage: GRAIN }} />
      <div aria-hidden className="absolute inset-0 -z-10 opacity-[.5]" style={{ background: 'radial-gradient(ellipse at 50% 38%,rgba(7,6,26,0) 25%,rgba(7,6,26,.85) 100%)' }} />

      <section className="relative z-10 mx-auto flex w-full min-w-0 max-w-xl flex-1 flex-col items-center justify-center px-6 pb-10 pt-14 text-center">
        <div className="relative">
          <div aria-hidden className="absolute left-1/2 top-1/2 -z-10 h-[300px] w-[300px] -translate-x-1/2 -translate-y-1/2 rounded-full blur-3xl" style={{ background: 'radial-gradient(circle,rgba(192,132,252,.6),rgba(56,189,248,.25) 55%,rgba(56,189,248,0) 72%)', animation: 'lb-glow 5s ease-in-out infinite' }} />
          <img src="/london-bird.png" alt="London Bird" width={190} height={292} className="h-auto w-[150px] select-none drop-shadow-[0_18px_40px_rgba(124,58,237,.55)] sm:w-[190px]" style={{ animation: 'lb-float 6.5s ease-in-out infinite' }} />
        </div>

        <p className="mt-9 text-[12px] font-medium uppercase tracking-[.42em] text-[#c4b5fd]">London Bird</p>

        <h1 className={`${display.className} mt-4 text-[40px] font-normal leading-[1.05] tracking-tight sm:text-[58px]`}>
          Something new is <em className="italic" style={{ backgroundImage: 'linear-gradient(90deg,#f0abfc,#a78bfa 35%,#38bdf8 70%,#2dd4bf)', WebkitBackgroundClip: 'text', backgroundClip: 'text', color: 'transparent' }}>taking flight.</em>
        </h1>

        <p className="mt-5 max-w-sm text-[16px] leading-relaxed text-[#f3f0ff]/70">
          {message || 'A fresh experience is almost ready. Thank you for your patience.'}
        </p>

        {whatsapp && (
          <a href={`https://wa.me/${whatsapp.replace(/\D/g, '')}`} className="mt-9 inline-flex items-center gap-2 rounded-full p-[1.5px] transition-transform active:scale-95" style={{ background: 'linear-gradient(90deg,#e879f9,#818cf8,#38bdf8,#2dd4bf)' }}>
            <span className="inline-flex items-center gap-2 rounded-full px-6 py-3 text-[14px] font-semibold" style={{ background: '#0d0b26' }}>
              Message support <span aria-hidden>→</span>
            </span>
          </a>
        )}
      </section>

      <p className="relative z-10 pb-7 text-[12px] tracking-wide text-[#f3f0ff]/45">© {new Date().getFullYear()} London Bird</p>
    </main>
  );
}

// Moderátor: pusa se hýbe podle hlasitosti hlasu, výraz, hlava a gesta podle nálady. Obrys mu kreslí barva světel.
import { useEffect, useRef } from 'react';
import type { Mood } from '../game/types.ts';

export function Moderator({ mood, talking, level }: { mood: Mood; talking: boolean; level: () => number }) {
  const mouth = useRef<SVGGElement>(null), head = useRef<SVGGElement>(null), body = useRef<SVGGElement>(null);
  useEffect(() => {
    let raf = 0, open = 0;
    const draw = () => {
      const t = performance.now();
      open += (level() - open) * 0.42;
      mouth.current?.setAttribute('transform', `translate(212 176) scale(${(1 - open * 0.16).toFixed(3)} ${(0.1 + open).toFixed(3)})`);
      const sway = talking ? Math.sin(t / 510) * 2.2 + Math.sin(t / 230) * 0.9 : Math.sin(t / 1500) * 0.8;
      head.current?.setAttribute('transform', `rotate(${sway.toFixed(2)} 210 236) translate(0 ${(-open * 3.5).toFixed(1)})`);
      body.current?.setAttribute('transform', `translate(${(Math.sin(t / 1700) * 2.5).toFixed(1)} ${(Math.sin(t / 1300) * 1.6).toFixed(1)})`);
      raf = requestAnimationFrame(draw);
    };
    draw();
    return () => cancelAnimationFrame(raf);
  }, [level, talking]);
  const brow = { ok: 0, radost: -4, sok: -10, napeti: -1 }[mood];
  const wide = mood === 'sok' ? 1.22 : 1;

  return (
    <svg className={`moderator ${mood} ${talking ? 'talking' : ''}`} viewBox="0 0 420 900" aria-hidden="true">
      <defs>
        <linearGradient id="m-suit" x1="0" x2="1"><stop offset="0" stopColor="#1c3550" /><stop offset=".5" stopColor="#12243a" /><stop offset="1" stopColor="#0a1626" /></linearGradient>
        <linearGradient id="m-arm" x1="0" x2="1"><stop offset="0" stopColor="#25435f" /><stop offset="1" stopColor="#10213a" /></linearGradient>
        <linearGradient id="m-skin" x1="0" x2="1"><stop offset="0" stopColor="#ffd9b5" /><stop offset=".62" stopColor="#f0b98d" /><stop offset="1" stopColor="#cf8f63" /></linearGradient>
        <linearGradient id="m-hair" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#6a452b" /><stop offset="1" stopColor="#2a170d" /></linearGradient>
        <linearGradient id="m-leg" x1="0" x2="1"><stop offset="0" stopColor="#1a3049" /><stop offset="1" stopColor="#091422" /></linearGradient>
      </defs>
      <g ref={body}>
        {/* nohy a boty */}
        <path d="M146 540h66l-6 306h-50z" fill="url(#m-leg)" /><path d="M210 540h66l-14 306h-48z" fill="url(#m-leg)" />
        <path d="M206 560l4 280" stroke="#060e18" strokeWidth="4" />
        <path d="M132 872q8-30 36-30h38v30zM212 872v-30h40q30 2 38 30z" fill="#05090e" /><path d="M132 872h74M212 872h78" stroke="#fff" strokeWidth="5" />
        {/* levá ruka s kartičkami */}
        <g className="arm-l">
          <path d="M128 288q-46 72-30 160" fill="none" stroke="url(#m-arm)" strokeWidth="46" strokeLinecap="round" />
          <g transform="translate(98 462)"><path d="M-22-4l44-10 10 54-44 10z" fill="#fff" /><path d="M-15 8l30-7M-13 18l30-7M-11 28l22-5" className="k1s" strokeWidth="3" /><path d="M-16-14q18-12 32 2l2 22q-18 12-36 0z" fill="url(#m-skin)" /></g>
        </g>
        {/* sako */}
        <path d="M112 306q6-46 60-58h76q54 12 60 58l-22 160 6 92q-82 22-164 0l6-92z" fill="url(#m-suit)" />
        <path d="M176 246h68l-34 128z" fill="#fff" /><path d="M176 246l34 22 34-22-34 74z" fill="#dfe8ee" /><path d="M200 268h20l-4 18 10 74-16 22-16-22 10-74z" className="k1f" />
        <path d="M172 246l-22 30 18 22-12 10 54 78zM248 246l22 30-18 22 12 10-54 78z" fill="#0a1728" /><path d="M172 246l-22 30 18 22-12 10 54 78M248 246l22 30-18 22 12 10-54 78" fill="none" stroke="#35587a" strokeWidth="2.5" />
        <path d="M210 386v170" stroke="#060e18" strokeWidth="4" /><circle cx="218" cy="420" r="5" fill="#9fb6c8" /><circle cx="218" cy="462" r="5" fill="#9fb6c8" />
        <path d="M252 330l30-6 2 10-30 6z" fill="#fff" />
        {/* obrysové světlo */}
        <path d="M112 306q6-46 60-58M134 466l-22-160M308 306l-22 160" fill="none" className="k1s" strokeWidth="5" opacity=".85" />
        {/* hlava */}
        <g ref={head}>
          <path d="M184 206h52v40q-26 26-52 0z" fill="#c98a5f" />
          <path d="M150 122q-6-84 64-84 66 0 58 84l-8 40H158z" fill="url(#m-hair)" />
          <path d="M156 116q0-52 54-52t54 52v34q0 42-28 62-26 18-52 0-28-20-28-62z" fill="url(#m-skin)" />
          <path d="M148 126q-10 0-6 18 4 20 14 18zM272 126q10 0 6 18-4 20-14 18z" fill="#dca377" />
          <path d="M156 146q2 44 28 62 26 18 52 0 26-18 28-62-6 30-20 34-34-10-68 0-14-4-20-34z" fill="#4a2f1e" opacity=".28" />
          <path d="M152 122q-8-70 54-76 62-10 66 50 2 14-4 28-2-30-20-40-30 14-66 6-22 4-30 32z" fill="url(#m-hair)" /><path d="M176 62q30-20 68-6" stroke="#9a6b45" strokeWidth="5" fill="none" strokeLinecap="round" opacity=".7" />
          <g className="blink" style={{ transformOrigin: '210px 128px' }}>
            <ellipse cx="189" cy="128" rx="10" ry={7.5 * wide} fill="#fff" /><ellipse cx="233" cy="128" rx="10" ry={7.5 * wide} fill="#fff" />
            <circle cx="190" cy="128" r="5.4" fill="#2b5876" /><circle cx="232" cy="128" r="5.4" fill="#2b5876" /><circle cx="190" cy="128" r="2.6" fill="#050b10" /><circle cx="232" cy="128" r="2.6" fill="#050b10" /><circle cx="192" cy="126" r="1.6" fill="#fff" /><circle cx="234" cy="126" r="1.6" fill="#fff" />
          </g>
          <g stroke="#35200f" strokeWidth="6" strokeLinecap="round" fill="none" style={{ transition: 'transform .2s', transform: `translateY(${brow}px)` }}><path d={'M177 113q12-7 24-2'} /><path d={mood === 'napeti' ? 'M245 106q-12-8-24-1' : 'M245 113q-12-7-24-2'} /></g>
          <path d="M212 132q-7 18 2 22" fill="none" stroke="#b87a4f" strokeWidth="4" strokeLinecap="round" />
          <path d={mood === 'sok' ? 'M196 172q16 4 32 0' : 'M190 168q4 6 8 8M234 168q-4 6-8 8'} fill="none" stroke="#a5683f" strokeWidth="3" strokeLinecap="round" />
          <g ref={mouth} transform="translate(212 176) scale(1 .1)"><path d="M-20-2q20-7 40 0-2 24-20 24T-20-2z" fill="#6b1420" /><path d="M-17-1q17-5 34 0l-2 6q-15 4-30 0z" fill="#fff" /><ellipse cy="16" rx="10" ry="5" fill="#e0646e" /></g>
          <path d="M276 132q10 4 6 18" fill="none" stroke="#dfe8ee" strokeWidth="4" /><path d="M280 150q-14 30-46 36" fill="none" stroke="#0a1016" strokeWidth="4" /><circle cx="236" cy="188" r="6" fill="#0a1016" />
        </g>
        {/* pravá ruka gestikuluje */}
        <g className="arm-r">
          <path d="M292 288q58 60 34 128" fill="none" stroke="url(#m-arm)" strokeWidth="46" strokeLinecap="round" />
          <path d="M318 442q-16-10-12-26l28-10q18 10 16 28l14 16q2 8-8 6l-16-6-6 6q-12 0-16-14z" fill="url(#m-skin)" />
        </g>
      </g>
    </svg>
  );
}

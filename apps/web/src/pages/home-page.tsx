import { useEffect, useState, useRef } from 'react';
import brandMark from '../assets/yellowlime-mark.png';
import brandWordmark from '../assets/yellowlime-wordmark.png';
import { Link } from 'wouter';
import { ArrowRight, Plus } from 'lucide-react';
import { Spotlight } from '../components/spotlight';
import { useListPartners } from '@yellowlime/api-client-react';
import { now, id } from '../lib/studio';

/**
 * Homepage hero in the style of createliv.pages.dev: a large rounded "stage"
 * with a soft glow, the logo in an orbit with a moving dot, and the name with
 * a spaced subtitle. The logo animation (slow spin, shine, glow, typing) plays
 * once on load and again on hover or tap.
 */
/** Gedempt Yellowlime-groen podium onder het meebewegende licht. */
export const HOME_STAGE_COLOR = 'rgba(168,201,160,0.72)';
export const HOME_STAGE_COLOR_DARK = 'rgba(12,32,26,0.93)';

export function HomeHero() {
  const dark = useIsDark();
  // The intro (spin-in, shine, typing "AI Agent") plays once and then stays.
  const [playing, setPlaying] = useState(false);
  useEffect(() => { const timer = setTimeout(() => setPlaying(true), 250); return () => clearTimeout(timer); }, []);

  // After the intro the logo keeps turning slowly; a mouse click speeds it up
  // for a moment, after which it slows down smoothly to the calm speed again.
  const orbit = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = orbit.current;
    if (!el || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const BASE = 14; // degrees per second
    let angle = 0, speed = 0, target = BASE, last = 0, frame = 0, held = false;
    const startAfterIntro = setTimeout(() => { last = performance.now(); frame = requestAnimationFrame(tick); }, 4800);
    function tick(now: number) {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (!held) target = Math.max(BASE, target - (target - BASE) * 1.6 * dt); // slow down
      speed += (target - speed) * Math.min(1, 6 * dt);
      angle = (angle + speed * dt) % 360;
      el!.style.transform = `rotate(${angle}deg)`;
      frame = requestAnimationFrame(tick);
    }
    const down = () => {
      held = true;
      target = Math.min(720, Math.max(target, BASE) + 360);
      if (!frame) { clearTimeout(startAfterIntro); last = performance.now(); frame = requestAnimationFrame(tick); }
    };
    const up = () => { held = false; };
    // Only a click on the logo itself speeds it up; it keeps its angle.
    el.addEventListener('pointerdown', down);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
    return () => { clearTimeout(startAfterIntro); cancelAnimationFrame(frame); el.removeEventListener('pointerdown', down); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', up); };
  }, []);

  return <section className="home-stage" aria-label="Yellowlime AI Agent">
    <Spotlight stageColor={dark ? HOME_STAGE_COLOR_DARK : HOME_STAGE_COLOR} glow={dark ? 0.32 : 1} anchorSelector=".home-mark" />
    <div className={`home-hero ${playing ? 'on' : ''}`}>
      <div className="home-orbit" ref={orbit} title="Klik om sneller te laten draaien">
        <span className="home-mark" role="img" aria-label="Yellowlime-logo" style={{ ['--mark' as string]: `url(${brandMark})` }} />
      </div>
      <h1 className="home-name">
        <span className="home-wm" role="img" aria-label="Yellowlime" style={{ ['--wm' as string]: `url(${brandWordmark})` }} />
        <span className="home-sub">AI Agent</span>
      </h1>
    </div>
  </section>;
}

/** True while the dark theme is on (follows the class on <html>). */
export function useIsDark(): boolean {
  const [dark, setDark] = useState(() => document.documentElement.classList.contains('dark'));
  useEffect(() => {
    const obs = new MutationObserver(() => setDark(document.documentElement.classList.contains('dark')));
    obs.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
    return () => obs.disconnect();
  }, []);
  return dark;
}

export function HomePartners({ partners }: { partners: Array<{ id: number; companyName: string; websiteUrl: string; logoPath?: string | null }> }) {
  const host = (url: string) => { try { return new URL(url).hostname.replace(/^www\./, ''); } catch { return url; } };
  return <section className="home-section">
    <h2 className="home-heading">Onze partners</h2>
    <div className="home-cards">
      {partners.slice(0, 4).map((partner, index) => <Link key={partner.id} href={`/partners/${partner.id}`} className="home-card" style={{ ['--i' as string]: index }} data-testid={`home-partner-${partner.id}`}>
        {partner.logoPath
          ? <img className="home-card-photo" src={`/api/storage${partner.logoPath}`} alt="" />
          : <span className="home-card-letter" aria-hidden="true">{partner.companyName.trim().charAt(0).toUpperCase()}</span>}
        <span className="home-card-text"><b>{partner.companyName}</b><small>{host(partner.websiteUrl)}</small></span>
      </Link>)}
      <Link href="/partners" className="home-card home-card-new" style={{ ['--i' as string]: Math.min(partners.length, 4) }} data-testid="home-partner-new">
        <span className="home-plus" aria-hidden="true"><Plus size={18} /></span>
        <b>Nieuwe partner?</b><small>#partnertoevoegen</small>
      </Link>
    </div>
  </section>;
}

export function HomePage() {
  const { data: dbPartners = [] } = useListPartners();
  return <><HomeHero />
    <div className="home-strip"><Link href="/overzicht" data-testid="home-strip-overview">Naar je overzicht <ArrowRight size={14} /></Link></div>
    <HomePartners partners={dbPartners} />
  </>;
}

(() => {
  'use strict';
  const wurzel = document.documentElement;

  /* ---------- Farbwahl (nur Entwurf) ---------- */
  const knoepfe = [...document.querySelectorAll('[data-farbe-waehlen]')];
  const farbe = f => {
    if (!knoepfe.some(k => k.dataset.farbeWaehlen === f)) return;
    wurzel.dataset.farbe = f;
    knoepfe.forEach(k => k.setAttribute('aria-pressed', k.dataset.farbeWaehlen === f));
    document.querySelector('meta[name=theme-color]').content = getComputedStyle(wurzel).getPropertyValue('--wand').trim();
  };
  knoepfe.forEach(k => k.addEventListener('click', () => farbe(k.dataset.farbeWaehlen)));
  farbe(new URLSearchParams(location.search).get('farbe'));

  /* ---------- Öffnungszeiten: hier ändern ---------- */
  const ZEITEN = { 0: [10, 16], 1: [10, 17], 2: null, 3: null, 4: [10, 17], 5: [10, 17], 6: [10, 17] }; // 0 = Sonntag
  const AUSNAHMEN = { '2027-01-01': [11, 17] };                                                        // Tag: [auf, zu] oder null
  const TAGE = ['Sonntag', 'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag'];

  // Immer Ortszeit St. Peter-Ording. Zum Testen: ?zeit=2026-12-29T12:00
  const jetzt = () => {
    const test = new URLSearchParams(location.search).get('zeit');
    if (/^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(test || '')) return new Date(test + ':00Z');
    const t = {};
    new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Berlin', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
      .formatToParts(new Date()).forEach(p => { t[p.type] = p.value; });
    return new Date(`${t.year}-${t.month}-${t.day}T${t.hour}:${t.minute}:00Z`);
  };
  const tagText = d => d.toISOString().slice(0, 10);
  const zeitenAm = d => tagText(d) in AUSNAHMEN ? AUSNAHMEN[tagText(d)] : ZEITEN[d.getUTCDay()];

  function status() {
    const d = jetzt(), stunde = d.getUTCHours() + d.getUTCMinutes() / 60, heute = zeitenAm(d);
    const offen = !!heute && stunde >= heute[0] && stunde < heute[1];
    let text;
    if (offen) text = `Jetzt geöffnet, heute bis ${heute[1]} Uhr`;
    else if (heute && stunde < heute[0]) text = `Heute ab ${heute[0]} Uhr geöffnet`;
    else for (let i = 1; i < 9; i++) {
      const n = new Date(d.getTime() + i * 864e5), z = zeitenAm(n);
      if (z) { text = `Gerade geschlossen. ${i === 1 ? 'Morgen' : TAGE[n.getUTCDay()]} ab ${z[0]} Uhr geht es weiter.`; break; }
    }
    document.querySelectorAll('[data-status]').forEach(e => { if (e.textContent !== text) e.textContent = text; e.hidden = false; });
    document.querySelector('[data-else=wach]').hidden = !offen;
    document.querySelector('[data-else=schlaf]').hidden = offen;
    document.querySelectorAll('.woche li').forEach(e => {
      const ist = +e.dataset.tag === d.getUTCDay();
      e.classList.toggle('heute', ist);
      ist ? e.setAttribute('aria-current', 'date') : e.removeAttribute('aria-current');
    });
    document.querySelectorAll('[data-bis]').forEach(e => { e.hidden = tagText(d) > e.dataset.bis; });
  }
  status();
  setInterval(status, 30000);
  addEventListener('pageshow', status);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) status(); });

  /* ---------- Schild und Stempel: einmal, sobald sichtbar ---------- */
  const ruhig = matchMedia('(prefers-reduced-motion: reduce)');
  const sieht = (el, klasse, anteil) => {
    const w = new IntersectionObserver(e => { if (e[0].isIntersecting) { el.classList.add(klasse); w.disconnect(); } }, { threshold: anteil });
    w.observe(el);
  };
  const reihe = document.querySelector('.reihe');
  [...reihe.children].forEach((i, n) => i.style.setProperty('--n', n));
  if (!ruhig.matches) { wurzel.classList.add('stempelt'); sieht(reihe, 'da', .6); sieht(document.querySelector('.schild'), 'schwingt', .5); }

  // Hinweis zu den Bewertungen im Fuß gleich aufgeklappt zeigen
  const hinweis = document.getElementById('bewertungen');
  document.querySelector('a[href="#bewertungen"]').addEventListener('click', () => { hinweis.open = true; });

  /* ---------- Else läuft ---------- */
  const lauf = document.querySelector('.lauf'), spur = lauf.querySelector('.spur');
  const hund = lauf.querySelector('.laeuferin'), wippe = lauf.querySelector('.wippe'), streifen = wippe.firstElementChild, buehne = lauf.querySelector('.buehne');
  const BILDER = 6, HUB = [0, 1.6, 1, 0, 1.6, 1];   // Laufbilder und Auf und Ab in Prozent
  const passt = matchMedia('(min-height: 560px)');
  let an = false, fenster = 0, weg = 0, breite = 0, ist = null, blick = 1, umkehr = 0, schritt = 0, zuletzt = 0, laeuft = 0;

  function messen() {
    // Die Adressleiste am Handy ändert nur die Höhe: dann nicht das Layout umschalten
    if (!an || innerWidth !== fenster || ruhig.matches) an = passt.matches && !ruhig.matches;
    fenster = innerWidth;
    wurzel.classList.toggle('rollt', an);
    if (!an) { spur.style.transform = hund.style.transform = wippe.style.transform = ''; return; }
    weg = Math.max(0, spur.scrollWidth - innerWidth);
    breite = hund.offsetWidth;
    anstossen();
  }
  const ziel = () => Math.min(1, Math.max(0, -lauf.getBoundingClientRect().top / (lauf.offsetHeight - buehne.offsetHeight)));
  function anstossen() { if (an && !laeuft) laeuft = requestAnimationFrame(bild); }
  function bild(t) {
    laeuft = 0;
    if (!an) return;
    const z = ziel();
    if (ist === null) ist = z;
    const vorher = ist;
    ist += (z - ist) * .14;
    const fertig = Math.abs(z - ist) < .0003;
    if (fertig) ist = z;
    const strecke = weg + innerWidth * .6, delta = (ist - vorher) * strecke;
    // erst nach einem kleinen Stück Gegenrichtung umdrehen
    if (delta * blick < 0) { umkehr += Math.abs(delta); if (umkehr > 24) { blick = -blick; umkehr = 0; } } else umkehr = 0;
    schritt += Math.abs(delta);
    spur.style.transform = `translate3d(${-weg * ist}px,0,0)`;
    const start = innerWidth * .04, ende = innerWidth - breite - innerWidth * .04;
    hund.style.transform = `translate3d(${start + (ende - start) * ist}px,0,0) scaleX(${blick})`;
    // immer nur ein Laufbild weiter, auch bei schnellem Scrollen
    if (schritt > breite * .13 && !fertig && t - zuletzt > 75) {
      const n = bild.n = ((bild.n || 0) + 1) % BILDER; zuletzt = t; schritt = 0;
      streifen.style.transform = `translate3d(${-n * 100 / BILDER}%,0,0)`;
      wippe.style.transform = `translateY(${-HUB[n]}%)`;
    }
    if (!fertig) anstossen();
  }
  addEventListener('scroll', anstossen, { passive: true });
  addEventListener('resize', messen);
  ruhig.addEventListener('change', messen);
  messen();
  addEventListener('load', messen);
})();

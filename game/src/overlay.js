// The DOM overlay: HUD (score, combo, leg progress, hearts, relics, stamina,
// hints), centre banners (SPOTTED!, boss warnings, leg cards), and the five
// screens (title / pause / relic choice / caught / escaped). All text is DOM,
// so the 3D farmer can never cover it.

import { LEGS, RELICS } from './config.js';
import { fmt } from './random.js';

export function createOverlay(cb) {
  const $ = (id) => document.getElementById(id);
  const el = {
    hud: $('hud'), score: $('score'), combo: $('combo'),
    legName: $('leg-name'), legSub: $('leg-sub'), progressFill: $('progress-fill'),
    progressTicks: $('progress-ticks'), distance: $('distance'),
    hearts: $('hearts'), relicRow: $('relics'),
    staminaFill: $('stamina-fill'), staminaWrap: $('stamina-wrap'),
    hint: $('hint'), modeLabel: $('mode-label'),
    banner: $('banner'), subbanner: $('subbanner'),
    title: $('screen-title'), pause: $('screen-pause'), relic: $('screen-relic'),
    caught: $('screen-caught'), escaped: $('screen-escaped'),
    best: $('best-line'), muteBtn: $('mute-btn'),
  };
  let bannerTimer = null;
  let legCardTimer = null;

  // Progress ticks: one tick per leg boundary.
  el.progressTicks.innerHTML = '';
  for (let i = 1; i < 6; i++) {
    const tick = document.createElement('div');
    tick.className = 'tick';
    tick.style.left = `${(i / 6) * 100}%`;
    el.progressTicks.appendChild(tick);
  }

  function showScreen(name) {
    for (const s of [el.title, el.pause, el.relic, el.caught, el.escaped]) s.classList.remove('show');
    el.hud.classList.toggle('dim', name === 'title');
    if (name === 'title') el.title.classList.add('show');
    else if (name === 'pause') el.pause.classList.add('show');
    else if (name === 'relic') el.relic.classList.add('show');
    else if (name === 'caught') el.caught.classList.add('show');
    else if (name === 'escaped') el.escaped.classList.add('show');
  }

  function banner(text, sub, ms) {
    el.banner.textContent = text;
    el.subbanner.textContent = sub || '';
    el.banner.classList.add('show');
    el.subbanner.classList.toggle('show', !!sub);
    if (bannerTimer) clearTimeout(bannerTimer);
    bannerTimer = setTimeout(() => {
      el.banner.classList.remove('show');
      el.subbanner.classList.remove('show');
    }, ms || 1800);
  }

  function legCard(legIdx) {
    const leg = LEGS[legIdx];
    el.banner.textContent = `LEG ${legIdx + 1} — ${leg.name}`;
    el.subbanner.textContent = leg.sub;
    el.banner.classList.add('show');
    el.subbanner.classList.add('show');
    if (legCardTimer) clearTimeout(legCardTimer);
    legCardTimer = setTimeout(() => {
      el.banner.classList.remove('show');
      el.subbanner.classList.remove('show');
    }, 2200);
  }

  function updateHUD(s) {
    el.score.textContent = fmt(s.score);
    el.combo.textContent = `×${s.combo.toFixed(2)}`;
    el.combo.classList.toggle('hot', s.combo >= 1.5);
    const leg = LEGS[s.legIndex];
    el.legName.textContent = leg.name;
    el.legSub.textContent = leg.sub;
    el.progressFill.style.width = `${Math.min(100, (s.distance / 1500) * 100)}%`;
    el.distance.textContent = `${Math.floor(s.distance)}m / 1500m`;
    // Hearts.
    let hearts = '';
    for (let i = 0; i < s.maxLives; i++) hearts += i < s.lives ? '♥' : '♡';
    el.hearts.textContent = hearts;
    // Relic icons.
    el.relicRow.innerHTML = '';
    for (const id of s.relics) {
      const r = RELICS.find((x) => x.id === id);
      if (!r) continue;
      const b = document.createElement('span');
      b.className = 'relic-badge';
      b.style.background = r.color;
      b.textContent = r.icon;
      b.title = `${r.name} — ${r.desc}`;
      el.relicRow.appendChild(b);
    }
    // Stamina.
    el.staminaFill.style.width = `${Math.round(s.stamina)}%`;
    el.staminaWrap.classList.toggle('low', s.stamina < 25);
    // Farmer pressure: show a small "FARMER" meter when he is close.
    el.hint.textContent = s.hint || '';
    el.modeLabel.textContent = `${s.modeName} · ${s.muted ? '🔇' : '🔊'} M`;
  }

  function showRelicChoice(offered) {
    const wrap = $('relic-cards');
    wrap.innerHTML = '';
    offered.forEach((r, i) => {
      const card = document.createElement('button');
      card.className = 'relic-card';
      card.innerHTML = `<div class="relic-icon" style="background:${r.color}">${r.icon}</div>
        <div class="relic-name">${r.name}</div>
        <div class="relic-desc">${r.desc}</div>
        <div class="relic-key">Tekan ${i + 1}</div>`;
      card.addEventListener('click', () => cb.onRelic(i));
      wrap.appendChild(card);
    });
    showScreen('relic');
  }

  function showCaught(s) {
    $('caught-score').textContent = fmt(s.score);
    $('caught-dist').textContent = `${Math.floor(s.distance)}m dari 1500m · Leg ${s.legIndex + 1} ${LEGS[s.legIndex].name}`;
    showScreen('caught');
  }

  function showEscaped(s) {
    $('escaped-score').textContent = fmt(s.score);
    $('escaped-stars').textContent = `★ ${s.stars} / 18`;
    $('escaped-stats').textContent =
      `Jarak 1500m · Nyawa tersisa ${s.lives} · Relik ${s.relics.length} · Waktu ${s.timeText}`;
    $('escaped-relics').textContent = s.relics.length
      ? s.relics.map((id) => (RELICS.find((r) => r.id === id) || {}).name).join(' · ')
      : 'Tanpa relik — coba lagi untuk koleksi!';
    $('escaped-best').textContent = s.best > 0 ? `Skor terbaik: ${fmt(s.best)}` : '';
    showScreen('escaped');
  }

  // Title screen wiring.
  const modePills = [...document.querySelectorAll('.mode-pill')];
  function setModePill(modeKey) {
    for (const p of modePills) p.classList.toggle('active', p.dataset.mode === modeKey);
  }
  for (const p of modePills) {
    p.addEventListener('click', () => cb.onMode(p.dataset.mode));
  }
  $('start-btn').addEventListener('click', () => cb.onStart());
  $('resume-btn').addEventListener('click', () => cb.onResume());
  $('restart-btn').addEventListener('click', () => cb.onRestart());
  $('retry-btn').addEventListener('click', () => cb.onRestart());
  $('again-btn').addEventListener('click', () => cb.onRestart());
  el.muteBtn.addEventListener('click', () => cb.onMute());

  return {
    showScreen, updateHUD, banner, legCard,
    showRelicChoice, showCaught, showEscaped, setModePill,
    setBest(v) { el.best.textContent = v > 0 ? `Skor terbaik: ${fmt(v)}` : ''; },
  };
}

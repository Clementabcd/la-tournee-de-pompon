import type { Sound } from '../audio/sound';
import { COLORS, SHAPES, type ShapeId } from '../config/colors';
import { LEVELS, SUGAR_COUNT, SUGAR_GOAL } from '../config/levels';
import { OUTFITS } from '../config/outfits';
import { countStars, endlessUnlocked, isUnlocked, nextLevel, totalStars } from '../core/rules';
import type { Quality, SaveStore } from '../core/save';
import type { Game, GameView, HudInfo, TourResult } from '../game/game';
import type { Stage } from '../render/stage';

const PANELS = ['title', 'levels', 'wardrobe', 'options', 'pause', 'win', 'over'] as const;
type Panel = (typeof PANELS)[number];
const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const icon = (s: ShapeId) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${SHAPES[s]}"/></svg>`;
const plural = (n: number, word: string) => `${n} ${word}${n > 1 ? 's' : ''}`;
const wordX = (n: number) => `${n} cadeau${n > 1 ? 'x' : ''}`;

/** Menus et affichage tête haute. Tout le DOM du jeu passe par ici. */
export class UI implements GameView {
  private game!: Game;
  private panel: Panel | null = null;
  private beforeOptions: Panel = 'title';
  private hudKey = '';
  private hintText: string | null = null;
  private sayTimer = 0;

  constructor(
    private store: SaveStore,
    private sound: Sound,
    private stage: Stage,
  ) {
    for (const el of document.querySelectorAll<HTMLElement>('[data-icon]'))
      el.outerHTML = icon(el.dataset.icon as ShapeId);
  }
  bind(game: Game) {
    this.game = game;
    const click = (id: string, run: () => void) =>
      $(id).addEventListener('click', () => {
        this.sound.unlock();
        this.sound.fx('click');
        run();
      });
    const { data } = this.store;
    click('play', () => this.play(nextLevel(data)));
    click('toLevels', () => this.levels());
    click('winLevels', () => this.levels());
    click('toWardrobe', () => {
      game.showMenu(true);
      this.drawOutfits();
      this.show('wardrobe');
    });
    click('endless', () => this.play(Math.floor(Math.random() * LEVELS.length), true));
    click('resume', () => this.togglePause());
    click('pauseBtn', () => this.togglePause());
    click('mute', () => this.toggleMute());
    for (const id of ['restart', 'again', 'retry'])
      click(id, () => {
        game.restart();
        this.enterGame();
      });
    click('retryCalm', () => {
      data.settings.calm = true;
      this.store.write();
      game.restart();
      this.enterGame();
    });
    click('next', () => this.nextPlanet());
    click('gear', () => this.options());
    click('toOptions', () => this.options());
    click('optionsBack', () => {
      this.show(this.beforeOptions);
    });
    for (const b of document.querySelectorAll('[data-home]'))
      b.addEventListener('click', () => {
        this.sound.unlock();
        this.sound.fx('click');
        this.home();
      });
    $('planets').addEventListener('click', (e) => {
      const b = (e.target as Element).closest('button');
      if (b && !b.disabled) {
        this.sound.unlock();
        this.play(Number(b.dataset.level));
      }
    });
    $('outfits').addEventListener('click', (e) => {
      const b = (e.target as Element).closest('button');
      if (!b || b.disabled) return;
      this.sound.unlock();
      this.sound.fx('pick');
      data.outfit = b.dataset.outfit!;
      this.store.write();
      game.dress();
      this.drawOutfits();
      $('outfits').querySelector<HTMLElement>('[aria-pressed=true]')?.focus({ preventScroll: true });
    });
    this.bindOptions();
    this.drawMute();
  }
  private bindOptions() {
    const s = this.store.data.settings,
      calm = $<HTMLInputElement>('calm'),
      quality = $<HTMLSelectElement>('quality');
    calm.checked = s.calm;
    calm.addEventListener('change', () => {
      s.calm = calm.checked;
      this.store.write();
    });
    for (const id of ['music', 'effects'] as const) {
      const el = $<HTMLInputElement>(id);
      el.value = String(s[id]);
      el.addEventListener('input', () => {
        this.sound.unlock();
        s[id] = Number(el.value);
        this.sound.setLevels(s);
      });
      el.addEventListener('change', () => {
        this.store.write();
        if (id === 'effects') this.sound.fx('pick');
      });
    }
    quality.value = s.quality;
    quality.addEventListener('change', () => {
      s.quality = quality.value as Quality;
      this.stage.setQuality(s.quality);
      this.store.write();
    });
  }

  // ---------- navigation ----------
  show(panel: Panel | null) {
    this.panel = panel;
    for (const p of PANELS) $(p).hidden = p !== panel;
    const inGame = this.game.state === 'play' || this.game.state === 'pause';
    $('hud').hidden = !inGame;
    $('pauseBtn').hidden = this.game.state !== 'play';
    $('gear').hidden = panel === null || panel === 'options' || panel === 'pause';
    if (panel) $(panel).querySelector<HTMLElement>('[data-main]')?.focus({ preventScroll: true });
    else (document.activeElement as HTMLElement | null)?.blur();
  }
  home() {
    this.game.showMenu();
    const { data } = this.store,
      open = endlessUnlocked(data),
      endless = $<HTMLButtonElement>('endless');
    $('play').textContent = data.levels[0].stars[0] ? 'Continuer' : 'Jouer';
    endless.disabled = !open;
    endless.title = open ? '' : `Termine ${LEVELS[0].name} d’abord`;
    $('total').innerHTML = `${icon('star')}<span>${totalStars(data)} sur ${LEVELS.length * 3}</span>`;
    this.show('title');
  }
  private levels() {
    this.game.showMenu();
    const { data } = this.store;
    $('planets').innerHTML = LEVELS.map((l, i) => {
      const open = isUnlocked(data, i),
        n = countStars(data.levels[i].stars),
        best = data.levels[i].best;
      const secret = l.needStars !== undefined && !open;
      const note = open
        ? `${wordX(l.gifts)}${best ? `, record ${best}` : ''}`
        : secret
          ? `Réunis ${plural(l.needStars!, 'étoile')} (${totalStars(data)})`
          : `Termine ${LEVELS[i - 1].name} d’abord`;
      const stars = [0, 1, 2].map((k) => `<u class="${k < n ? 'on' : ''}">${icon('star')}</u>`).join('');
      return `<li><button data-level="${i}" ${open ? '' : 'disabled'}><i style="--a:${l.ball}"></i><span><strong>${secret ? 'Planète secrète' : l.name}</strong><small>${note}</small></span><em role="img" aria-label="${n} étoiles sur 3">${stars}</em></button></li>`;
    }).join('');
    this.show('levels');
    $('planets').querySelector('button')?.focus({ preventScroll: true });
  }
  private drawOutfits() {
    const { data } = this.store,
      total = totalStars(data);
    $('outfits').innerHTML = OUTFITS.map((o) => {
      const open = total >= o.need,
        worn = o.id === data.outfit;
      return `<li><button data-outfit="${o.id}" style="--c:${o.scarf}" aria-pressed="${worn}" ${open ? '' : 'disabled'}>${o.name}<small>${open ? (worn ? 'Porté' : 'Disponible') : `${icon('star')}${total} sur ${o.need}`}</small></button></li>`;
    }).join('');
  }
  private options() {
    if (this.panel && this.panel !== 'options') this.beforeOptions = this.panel;
    $<HTMLInputElement>('calm').checked = this.store.data.settings.calm;
    this.show('options');
  }
  private play(level: number, endless = false) {
    this.game.start(level, endless ? 'endless' : 'tour');
    this.enterGame();
  }
  private enterGame() {
    this.hudKey = '';
    this.hintText = null;
    $('say').classList.remove('go');
    this.show(null);
    window.focus();
  }
  private nextPlanet() {
    const i = this.game.level + 1;
    if (i < LEVELS.length && isUnlocked(this.store.data, i)) this.play(i);
    else this.levels();
  }
  togglePause() {
    if (this.game.pause()) {
      $('controls').textContent = this.game.input?.touch
        ? 'Glisse le pouce à gauche pour courir. Touche Saut une fois, ou deux fois pour un double saut. Retombe sur une boule grognonne pour la faire disparaître.'
        : 'Flèches ou ZQSD pour courir, Espace pour sauter, deux fois pour un double saut. Retombe sur une boule grognonne pour la faire disparaître. Une manette marche aussi.';
      this.show('pause');
    } else if (this.panel === 'pause') {
      this.game.resume();
      this.show(null);
    } else if (this.panel === 'options') this.show(this.beforeOptions);
  }
  toggleMute() {
    const s = this.store.data.settings;
    s.muted = !s.muted;
    this.sound.setLevels(s);
    this.store.write();
    this.drawMute();
  }
  private drawMute() {
    const { muted } = this.store.data.settings,
      b = $('mute');
    b.setAttribute('aria-pressed', String(muted));
    b.setAttribute('aria-label', muted ? 'Activer le son' : 'Couper le son');
  }
  /** Navigation à la manette dans le menu ouvert. */
  moveFocus(step: number) {
    if (!this.panel) return;
    const list = [
        ...$(this.panel).querySelectorAll<HTMLElement>('button:not(:disabled), input, select'),
      ].filter((e) => e.offsetParent),
      i = list.indexOf(document.activeElement as HTMLElement);
    list[(i + step + list.length) % list.length]?.focus();
  }
  confirm() {
    const e = document.activeElement;
    if (this.panel && e instanceof HTMLElement && $(this.panel).contains(e)) e.click();
  }

  // ---------- demandes du jeu ----------
  hud(h: HudInfo) {
    const key = JSON.stringify([
      h.time,
      h.done,
      h.sweets,
      h.score,
      h.bag,
      h.mode,
      Math.ceil(h.cocoa * 40),
      Math.ceil(h.bell * 40),
    ]);
    if (key === this.hudKey) return;
    this.hudKey = key;
    const time = $('time');
    time.textContent =
      h.time === null ? 'Tranquille' : `${Math.floor(h.time / 60)}:${String(h.time % 60).padStart(2, '0')}`;
    time.classList.toggle('low', h.time !== null && h.time <= 10);
    $('done').textContent = h.mode === 'endless' ? String(h.done) : `${h.done}/${h.total}`;
    $('bar').style.width = `${h.progress * 100}%`;
    $('sweets').textContent = h.mode === 'endless' ? String(h.sweets) : `${h.sweets}/${SUGAR_COUNT}`;
    $('score').textContent = String(h.score);
    $('bag').innerHTML = [0, 1, 2]
      .map((i) => {
        const c = COLORS[h.bag[i]];
        return c ? `<b style="background:${c.hex}">${icon(c.shape)}</b>` : '<b></b>';
      })
      .join('');
    $('bag').setAttribute(
      'aria-label',
      h.bag.length ? `Porte : ${h.bag.map((c) => COLORS[c].name).join(', ')}` : 'Aucun cadeau porté',
    );
    const boost = (name: string, left: number) =>
      left > 0 ? `<div class="boost">${name}<i style="transform:scaleX(${left.toFixed(3)})"></i></div>` : '';
    $('boosts').innerHTML = boost('Chocolat', h.cocoa) + boost('Clochette', h.bell);
  }
  say(text: string) {
    const e = $('say');
    e.textContent = text;
    e.classList.remove('go');
    void e.offsetWidth; // relance l'animation
    e.classList.add('go');
    clearTimeout(this.sayTimer);
    this.sayTimer = window.setTimeout(() => e.classList.remove('go'), 1700);
  }
  hint(text: string) {
    if (text === this.hintText) return;
    this.hintText = text;
    $('hint').textContent = text;
    $('hint').hidden = !text;
  }
  won(r: TourResult) {
    const { data } = this.store,
      last = r.level + 1 >= LEVELS.length || !isUnlocked(data, r.level + 1),
      finale = r.level >= LEVELS.length - 2;
    $('winTitle').textContent = finale ? 'Joyeux Noël !' : `${LEVELS[r.level].name} s’illumine !`;
    $('winText').textContent = finale
      ? 'Les grands sapins brillent. Pompon peut enfin aller dormir.'
      : 'Tous les cadeaux sont livrés et le grand sapin s’est rallumé.';
    const goals = [
      'Tournée terminée',
      `Étoiles en sucre : ${r.sweets} sur ${SUGAR_GOAL}`,
      r.drops ? `Cadeaux tombés : ${r.drops}` : 'Aucun cadeau tombé',
    ];
    $('goals').innerHTML = goals
      .map((g, k) => `<li class="${r.stars[k] ? 'on' : ''}">${icon('star')}<span>${g}</span></li>`)
      .join('');
    $('winScore').textContent = `${r.score} points${r.record ? ', nouveau record' : ` (record ${r.best})`}`;
    const news = [
      ...(r.secretOpened ? ['La planète secrète est ouverte !'] : []),
      ...(r.newOutfits.length ? [`Nouveau dans la garde-robe : ${r.newOutfits.join(', ')}`] : []),
    ];
    $('winUnlock').hidden = !news.length;
    $('winUnlock').textContent = news.join(' ');
    $('next').textContent = last
      ? 'Voir les planètes'
      : r.level === LEVELS.length - 2
        ? 'Planète secrète'
        : 'Planète suivante';
    $('winLevels').hidden = last;
    this.show('win');
  }
  lost(left: number) {
    this.over(
      'L’aube est arrivée',
      `Le jour se lève et il restait ${wordX(left)} à livrer. Le mode tranquille enlève le chrono.`,
      true,
    );
  }
  endlessOver(r: { gifts: number; score: number; record: boolean; bestGifts: number }) {
    this.over(
      r.record ? 'Nouveau record !' : 'Fin de la nuit',
      `${wordX(r.gifts)} livré${r.gifts > 1 ? 's' : ''}, ${r.score} points. Ton record : ${wordX(r.bestGifts)}, ${this.store.data.endless.score} points.`,
      false,
    );
  }
  private over(title: string, text: string, offerCalm: boolean) {
    $('overTitle').textContent = title;
    $('overText').textContent = text;
    $('retryCalm').hidden = !offerCalm;
    this.show('over');
  }
}

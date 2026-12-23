import '@fontsource/grandstander/latin-500.css';
import '@fontsource/grandstander/latin-700.css';
import '@fontsource/grandstander/latin-900.css';
import './ui/style.css';
import { Sound } from './audio/sound';
import { Input } from './core/input';
import { SaveStore } from './core/save';
import { Game } from './game/game';
import { Stage } from './render/stage';
import { UI } from './ui/ui';

const canvas = document.getElementById('view') as HTMLCanvasElement;
const wait = document.getElementById('wait') as HTMLElement;

function fail(message: string) {
  wait.textContent = message;
  wait.className = 'error';
  wait.hidden = false;
}

function boot() {
  const store = new SaveStore(),
    sound = new Sound();
  sound.setLevels(store.data.settings);
  const stage = new Stage(canvas),
    ui = new UI(store, sound, stage),
    game = new Game(stage, sound, store, ui);
  ui.bind(game);
  game.input = new Input(canvas, document.getElementById('stick')!, document.getElementById('jump')!, {
    playing: () => game.state === 'play',
    pauseToggle: () => ui.togglePause(),
    mute: () => ui.toggleMute(),
    menuMove: (step) => ui.moveFocus(step),
    menuConfirm: () => ui.confirm(),
  });
  stage.setQuality(store.data.settings.quality);
  ui.home();
  wait.hidden = true;

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && game.state === 'play') ui.togglePause();
    sound.suspend(document.hidden);
  });
  let lost = false;
  canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    lost = true;
    fail('L’affichage 3D s’est interrompu. Recharge la page pour reprendre, ta progression est gardée.');
  });

  let last = performance.now();
  stage.renderer.setAnimationLoop((now: number) => {
    if (lost) return;
    const elapsed = Math.max(0, (now - last) / 1000);
    last = now;
    if (game.state === 'pause') game.input?.update(0); // la manette doit pouvoir quitter la pause
    game.update(Math.min(0.05, elapsed));
    stage.measure(elapsed);
    stage.render();
  });
  if (import.meta.env.DEV) Object.assign(window, { pompon: { game, stage, ui, store } });
}

try {
  boot();
} catch (e) {
  console.error(e);
  fail(
    'Impossible d’afficher la 3D sur cet appareil. Essaie avec un navigateur à jour, ou active l’accélération matérielle.',
  );
}

// Hors ligne : la nouvelle version s'installe à la prochaine ouverture, jamais en pleine partie.
if (import.meta.env.PROD && 'serviceWorker' in navigator)
  import('virtual:pwa-register')
    .then(({ registerSW }) => registerSW({ onRegisterError: () => {} }))
    .catch(() => {});

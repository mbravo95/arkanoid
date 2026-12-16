// audio.js — sonidos y silencio (solo navegador).
// Se carga como script clásico, después de sprites.js y antes de game.js.
//
// Nunca lanza errores: si el navegador bloquea el audio (sin gesto del usuario) o
// el archivo no existe, el juego sigue sin sonido.

const SOUND_FILES = {
  bounce: 'assets/sounds/ball-bounce.mp3',
  break: 'assets/sounds/break-sound.mp3',
};

// --- Silencio ---
// Vive en memoria (muted) y se persiste en localStorage cuando se puede,
// igual que el récord: con el almacenamiento bloqueado vale solo mientras la página esté abierta.

const MUTED_KEY = 'brickbounce:muted:v1';

function loadMuted() {
  try {
    return window.localStorage.getItem(MUTED_KEY) === '1';
  } catch (error) {
    return false;
  }
}

function saveMuted(value) {
  try {
    window.localStorage.setItem(MUTED_KEY, value ? '1' : '0');
  } catch (error) {
    // Sin persistencia: el valor en memoria sigue funcionando.
  }
}

let muted = loadMuted();

function isMuted() {
  return muted;
}

// Alterna el silencio, lo guarda y devuelve el valor nuevo.
function toggleMute() {
  muted = !muted;
  if (muted) stopCurrent();
  saveMuted(muted);
  return muted;
}

// --- Reproducción ---
// Un Audio por sonido, cargado de antemano. Los sonidos son mutuamente excluyentes:
// solo suena uno a la vez. Un sonido nuevo corta el que esté sonando (sea el mismo
// u otro) y arranca desde el principio.

const sounds = {};
try {
  for (const [name, src] of Object.entries(SOUND_FILES)) {
    const audio = new Audio(src);
    audio.preload = 'auto';
    sounds[name] = audio;
  }
} catch (error) {
  // Sin Audio disponible: playSound no hace nada.
}

let current = null; // el Audio que suena ahora

function stopCurrent() {
  if (!current) return;
  try {
    current.pause();
    current.currentTime = 0;
  } catch (error) {
    // Se ignora: el siguiente sonido arranca igual.
  }
  current = null;
}

function playSound(name) {
  if (muted || !sounds[name]) return;
  try {
    stopCurrent();
    current = sounds[name];
    const result = current.play();
    if (result && typeof result.catch === 'function') result.catch(() => {});
  } catch (error) {
    // Audio bloqueado o roto: se ignora.
  }
}

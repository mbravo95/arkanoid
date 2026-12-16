// game.js — canvas, eventos de teclado y mouse, bucle de animación y localStorage.
// Usa CONFIG, createState, etc. de logic.js (se carga antes como script clásico).

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
// Pixel art: sin suavizado al escalar los sprites. Si el canvas cambia de tamaño
// el contexto se reinicia, pero acá su tamaño es fijo (800×600).
ctx.imageSmoothingEnabled = false;

const COLORS = {
  background: '#1b1f2b',
  paddle: '#e8eaf0',
  ball: '#ffd166',
  // Una por fila, de arriba (fila 0) a abajo (fila 4).
  rows: ['#ef476f', '#f78c6b', '#ffd166', '#06d6a0', '#118ab2'],
  text: '#e8eaf0',
  textDim: '#aab0c4',
  overlay: 'rgba(18, 20, 28, 0.78)',
};

const FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';

// --- Estado ---

let state = createState();

// --- Récord ---
// Vive en memoria (highScore) y se persiste en localStorage cuando se puede.
// En modo privado o con el almacenamiento bloqueado, acceder a localStorage
// lanza un error: se ignora y el récord vale solo mientras la página esté abierta.

const HIGHSCORE_KEY = 'brickbounce:highscore:v1';

function loadHighScore() {
  try {
    return parseHighScore(window.localStorage.getItem(HIGHSCORE_KEY));
  } catch (error) {
    return 0;
  }
}

function saveHighScore(value) {
  try {
    window.localStorage.setItem(HIGHSCORE_KEY, String(value));
  } catch (error) {
    // Sin persistencia: el valor en memoria sigue funcionando.
  }
}

let highScore = loadHighScore();

// Al entrar en 'won' o 'lost', si el puntaje supera al récord, se actualiza y se guarda.
function registerFinalScore(finalScore) {
  const updated = updateHighScore(highScore, finalScore);
  if (updated > highScore) {
    highScore = updated;
    saveHighScore(highScore);
  }
}

// --- Dibujo ---

function drawBackground() {
  ctx.fillStyle = COLORS.background;
  ctx.fillRect(0, 0, CONFIG.width, CONFIG.height);
}

// Los sprites se dibujan en coordenadas enteras para que los píxeles queden nítidos.
// Si la hoja no cargó, drawSprite devuelve false y se dibuja el respaldo del MVP
// (rectángulos y círculo de color).
function drawBricks(s) {
  const { w: sw, h: sh } = SPRITES.brick;
  for (const b of s.bricks) {
    if (!b.alive) continue;
    if (drawSprite(ctx, SPRITES.brickX, SPRITES.rowY[b.row], sw, sh, b.x, b.y, b.w, b.h)) continue;
    ctx.fillStyle = COLORS.rows[b.row];
    ctx.fillRect(b.x, b.y, b.w, b.h);
  }
}

// Animación de destrucción: cada efecto dibuja, en el lugar del ladrillo roto, el
// cuadro que le toca según su edad (effectFrame, en logic.js) y el color de su fila.
// Sin la hoja de sprites no hay animación: el ladrillo roto simplemente desaparece.
function drawEffects(s) {
  const { w, h } = CONFIG.bricks;
  const { w: sw, h: sh } = SPRITES.brick;
  for (const e of s.effects) {
    const sx = SPRITES.explosionX[effectFrame(e)];
    drawSprite(ctx, sx, SPRITES.rowY[e.row], sw, sh, e.x, e.y, w, h);
  }
}

function drawPaddle(s) {
  const { w, h, y } = CONFIG.paddle;
  const { sx, sy, sw, sh } = SPRITES.paddle;
  const x = Math.round(s.paddle.x);
  if (drawSprite(ctx, sx, sy, sw, sh, x, y, w, h)) return;
  ctx.fillStyle = COLORS.paddle;
  ctx.fillRect(x, y, w, h);
}

function drawBall(s) {
  const r = CONFIG.ball.r;
  const { sx, sy, sw, sh } = SPRITES.ball;
  const x = Math.round(s.ball.x);
  const y = Math.round(s.ball.y);
  if (drawSprite(ctx, sx, sy, sw, sh, x - r, y - r, 2 * r, 2 * r)) return;
  ctx.fillStyle = COLORS.ball;
  ctx.beginPath();
  ctx.arc(s.ball.x, s.ball.y, r, 0, Math.PI * 2);
  ctx.fill();
}

function drawText(text, x, y, { size = 20, weight = 400, color = COLORS.text, align = 'center' } = {}) {
  ctx.font = `${weight} ${size}px ${FONT}`;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x, y);
}

// Etiqueta "Vidas" seguida de una pelotita por vida, todo centrado en el canvas.
function drawLives(s) {
  const label = 'Vidas';
  const r = CONFIG.ball.r;
  const gap = 8;
  const labelGap = 12;
  ctx.font = `400 20px ${FONT}`;
  const labelW = ctx.measureText(label).width;
  const ballsW = s.lives > 0 ? s.lives * 2 * r + (s.lives - 1) * gap + labelGap : 0;
  const startX = (CONFIG.width - (labelW + ballsW)) / 2;
  drawText(label, startX, 30, { align: 'left' });
  ctx.fillStyle = COLORS.ball;
  for (let i = 0; i < s.lives; i++) {
    const cx = startX + labelW + labelGap + r + i * (2 * r + gap);
    ctx.beginPath();
    ctx.arc(cx, 30, r, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawHud(s) {
  drawText(`Puntaje: ${s.score}`, 20, 30, { align: 'left' });
  drawLives(s);
  drawText(`Récord: ${highScore}`, CONFIG.width - 20, 30, { align: 'right' });
}

// Capa oscura con un título y líneas de ayuda debajo.
function drawOverlay(title, lines) {
  ctx.fillStyle = COLORS.overlay;
  ctx.fillRect(0, 0, CONFIG.width, CONFIG.height);
  const cy = CONFIG.height / 2;
  drawText(title, CONFIG.width / 2, cy - 40, { size: 56, weight: 700 });
  lines.forEach((line, i) => {
    drawText(line, CONFIG.width / 2, cy + 20 + i * 32, { color: COLORS.textDim });
  });
}

function drawPhaseScreen(s) {
  switch (s.phase) {
    case 'start':
      drawOverlay('Brick Bounce', [
        'Espacio o clic para empezar',
        'Mover: ← → / A D / mouse   ·   P: pausa',
      ]);
      break;
    case 'ready':
      drawText('Espacio o clic para lanzar', CONFIG.width / 2, 430, { color: COLORS.textDim });
      break;
    case 'paused':
      drawOverlay('Pausa', ['P para continuar']);
      break;
    case 'won':
      drawOverlay('¡Ganaste!', [`Puntaje: ${s.score}`, 'Espacio o Enter para jugar de nuevo']);
      break;
    case 'lost':
      drawOverlay('Fin del juego', [`Puntaje: ${s.score}`, 'Espacio o Enter para jugar de nuevo']);
      break;
    default:
      break;
  }
}

function render(s) {
  drawBackground();
  drawBricks(s);
  drawEffects(s);
  drawPaddle(s);
  drawBall(s);
  drawHud(s);
  drawPhaseScreen(s);
}

// --- Entrada ---

// Teclas de movimiento que están apretadas ahora mismo (por event.code,
// así funciona igual con cualquier distribución de teclado).
const LEFT_KEYS = ['ArrowLeft', 'KeyA'];
const RIGHT_KEYS = ['ArrowRight', 'KeyD'];
const heldKeys = new Set();

// En pausa y en las pantallas finales la paleta no se mueve.
function paddleCanMove() {
  return state.phase === 'start' || state.phase === 'ready' || state.phase === 'playing';
}

function isFinished() {
  return state.phase === 'won' || state.phase === 'lost';
}

function togglePause() {
  if (state.phase === 'playing') state.phase = 'paused';
  else if (state.phase === 'paused') state.phase = 'playing';
}

window.addEventListener('keydown', (event) => {
  if (LEFT_KEYS.includes(event.code) || RIGHT_KEYS.includes(event.code)) {
    heldKeys.add(event.code);
    event.preventDefault();
    return;
  }
  if (event.repeat) return; // un keydown repetido no dispara acciones de fase
  if (event.code === 'Space') {
    event.preventDefault(); // evita que la página haga scroll
    if (isFinished()) state = restart();
    else launch(state);
  } else if (event.code === 'Enter') {
    if (isFinished()) state = restart();
  } else if (event.code === 'KeyP') {
    togglePause();
  }
});

window.addEventListener('keyup', (event) => {
  heldKeys.delete(event.code);
});

// Si la ventana pierde el foco con una tecla apretada, no llega el keyup.
window.addEventListener('blur', () => heldKeys.clear());

// El centro de la paleta sigue la X del cursor. El canvas puede estar escalado
// por CSS, así que se convierte de píxeles de pantalla a píxeles del canvas.
canvas.addEventListener('mousemove', (event) => {
  if (!paddleCanMove()) return;
  const rect = canvas.getBoundingClientRect();
  const mouseX = (event.clientX - rect.left) * (CONFIG.width / rect.width);
  movePaddle(state, mouseX - CONFIG.paddle.w / 2 - state.paddle.x);
});

canvas.addEventListener('click', () => launch(state));

// --- Bucle ---

function keyboardDirection() {
  const left = LEFT_KEYS.some((code) => heldKeys.has(code));
  const right = RIGHT_KEYS.some((code) => heldKeys.has(code));
  return (right ? 1 : 0) - (left ? 1 : 0);
}

let lastTime = null;

function frame(now) {
  // Primer cuadro: sin tiempo previo. Cuadros muy largos (pestaña oculta) se recortan.
  const dt = lastTime === null ? 0 : Math.min((now - lastTime) / 1000, CONFIG.maxDt);
  lastTime = now;

  if (paddleCanMove()) {
    movePaddle(state, keyboardDirection() * CONFIG.paddle.speed * dt);
  }
  const phaseBefore = state.phase;
  step(state, dt);
  if (phaseBefore !== state.phase && isFinished()) registerFinalScore(state.score);
  render(state);

  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);

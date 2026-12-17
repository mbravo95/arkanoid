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
  // Interfaz: colores tomados de la hoja de sprites (blanco y gris de la paleta,
  // rojo de sus tapas y negro del contorno).
  text: '#f6f2f2',
  textDim: '#babac5',
  accent: '#ff4545',
  accentDark: '#af2a44',
  outline: '#000000',
  overlay: 'rgba(18, 20, 28, 0.78)',
};

// Monoespaciada del sistema: el proyecto no admite fuentes web ni dependencias.
const FONT = '"Courier New", Courier, monospace';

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
  const { h, y } = CONFIG.paddle;
  const w = paddleWidth(s);
  const { sx, sy, sw, sh } = SPRITES.paddle;
  const x = Math.round(s.paddle.x);
  if (w === CONFIG.paddle.w) {
    if (drawSprite(ctx, sx, sy, sw, sh, x, y, w, h)) return;
  } else {
    // Paleta ancha: tapa izquierda, centro estirado y tapa derecha (tapas a 2×, sin deformar).
    const capSrc = SPRITES.paddleCap;
    const cap = capSrc * 2;
    const { sx: mx, sw: mw } = SPRITES.paddleMid;
    if (spritesLoaded) {
      drawSprite(ctx, sx, sy, capSrc, sh, x, y, cap, h);
      drawSprite(ctx, mx, sy, mw, sh, x + cap, y, w - 2 * cap, h);
      drawSprite(ctx, sx + sw - capSrc, sy, capSrc, sh, x + w - cap, y, cap, h);
      return;
    }
  }
  ctx.fillStyle = COLORS.paddle;
  ctx.fillRect(x, y, w, h);
}

// Cápsula de power-up: rectángulo redondeado de color con borde negro y su letra.
// Se dibuja con canvas, sin depender de la hoja de sprites.
function drawCapsules(s) {
  const { w, h, types } = CONFIG.powerups;
  for (const p of s.powerups) {
    const def = types.find((t) => t.type === p.type);
    const x = Math.round(p.x);
    const y = Math.round(p.y);
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 8);
    ctx.fillStyle = def.color;
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#000';
    ctx.stroke();
    ctx.font = `700 16px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#000';
    ctx.fillText(def.letter, x + w / 2, y + h / 2 + 1);
  }
}

function drawBall(s) {
  for (const ball of s.balls) drawOneBall(ball);
}

function drawOneBall(ball) {
  const r = CONFIG.ball.r;
  const { sx, sy, sw, sh } = SPRITES.ball;
  const x = Math.round(ball.x);
  const y = Math.round(ball.y);
  if (drawSprite(ctx, sx, sy, sw, sh, x - r, y - r, 2 * r, 2 * r)) return;
  ctx.fillStyle = COLORS.ball;
  ctx.beginPath();
  ctx.arc(ball.x, ball.y, r, 0, Math.PI * 2);
  ctx.fill();
}

// Texto en negrita y mayúsculas (estilo de la hoja). `shadow` > 0 dibuja antes una
// sombra negra desplazada esos píxeles; `upper: false` respeta las mayúsculas del texto.
function drawText(text, x, y, { size = 20, weight = 700, color = COLORS.text, align = 'center', shadow = 0, upper = true } = {}) {
  const t = upper ? text.toUpperCase() : text;
  ctx.font = `${weight} ${size}px ${FONT}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  if (shadow > 0) {
    ctx.fillStyle = COLORS.outline;
    ctx.fillText(t, x + shadow, y + shadow);
  }
  ctx.fillStyle = color;
  ctx.fillText(t, x, y);
}

// Etiqueta "Vidas" seguida de una pelotita por vida (sprite `life` de 12×12 a 2×,
// o un círculo si la hoja no cargó), todo centrado en el canvas.
function drawLives(s) {
  const label = 'Vidas';
  const { sx, sy, sw, sh } = SPRITES.life;
  const size = sw * 2; // escala 2×, igual que ladrillos y paleta
  const gap = 8;
  const labelGap = 12;
  ctx.font = `700 20px ${FONT}`;
  const labelW = ctx.measureText(label.toUpperCase()).width;
  const iconsW = s.lives > 0 ? s.lives * size + (s.lives - 1) * gap + labelGap : 0;
  const startX = Math.round((CONFIG.width - (labelW + iconsW)) / 2);
  drawText(label, startX, 30, { align: 'left' });
  for (let i = 0; i < s.lives; i++) {
    const x = Math.round(startX + labelW + labelGap + i * (size + gap));
    if (drawSprite(ctx, sx, sy, sw, sh, x, 30 - size / 2, size, size)) continue;
    ctx.fillStyle = COLORS.ball;
    ctx.beginPath();
    ctx.arc(x + size / 2, 30, CONFIG.ball.r, 0, Math.PI * 2);
    ctx.fill();
  }
}

// Multiplicador con coma decimal: 1 -> "1", 1.5 -> "1,5".
function formatMultiplier(m) {
  return String(m).replace('.', ',');
}

// Franja fina arriba del HUD: pantalla, nivel de dificultad y efectos activos a la
// izquierda, y estado del sonido a la derecha. Queda por encima de la fila principal (y = 30) y de los ladrillos.
function drawStatusBar(s) {
  const opts = { size: 13, color: COLORS.textDim };
  // Pantalla y nivel, uno a la derecha del otro; los efectos siguen a la derecha del nivel.
  let x = 20;
  for (const text of [`Pantalla ${s.screen}/${CONFIG.maps.length}`, `Nivel ${s.level} ×${formatMultiplier(levelMultiplier(s))}`]) {
    drawText(text, x, 9, { ...opts, align: 'left' });
    ctx.font = `700 13px ${FONT}`;
    x += ctx.measureText(text.toUpperCase()).width + 24;
  }
  // Efectos activos, con los segundos restantes (hacia arriba).
  for (const [key, label] of [['wide', 'Ancha'], ['slow', 'Lenta']]) {
    if (s.timers[key] <= 0) continue;
    const text = `${label} ${Math.ceil(s.timers[key])}s`;
    drawText(text, x, 9, { ...opts, align: 'left', color: COLORS.accent });
    ctx.font = `700 13px ${FONT}`;
    x += ctx.measureText(text.toUpperCase()).width + 16;
  }
  drawText(`Sonido: ${isMuted() ? 'no' : 'si'} (M)`, CONFIG.width - 20, 9, { ...opts, align: 'right' });
}

function drawHud(s) {
  drawStatusBar(s);
  drawText(`Puntaje: ${s.score}`, 20, 30, { align: 'left' });
  drawLives(s);
  drawText(`Récord: ${highScore}`, CONFIG.width - 20, 30, { align: 'right' });
}

// Capa oscura con un título y líneas de ayuda debajo.
function drawOverlay(title, lines) {
  ctx.fillStyle = COLORS.overlay;
  ctx.fillRect(0, 0, CONFIG.width, CONFIG.height);
  const cy = CONFIG.height / 2;
  drawText(title, CONFIG.width / 2, cy - 40, { size: 56, color: COLORS.accent, shadow: 3 });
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
        'M: activar o silenciar el sonido',
      ]);
      // Crédito del arte (la hoja pide "Credits Appreciated").
      drawText('Arte: Petraheim', CONFIG.width / 2, CONFIG.height - 100, { size: 16, color: COLORS.textDim, upper: false });
      break;
    case 'ready':
      drawText('Espacio o clic para lanzar', CONFIG.width / 2, 430, { color: COLORS.textDim });
      break;
    case 'paused':
      drawOverlay('Pausa', ['P para continuar']);
      break;
    case 'cleared':
      drawOverlay(`Pantalla ${s.screen} completa`, ['Espacio, Enter o clic para continuar']);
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
  drawCapsules(s);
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

function isCleared() {
  return state.phase === 'cleared';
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
    else if (isCleared()) nextScreen(state);
    else launch(state);
  } else if (event.code === 'Enter') {
    if (isFinished()) state = restart();
    else if (isCleared()) nextScreen(state);
  } else if (event.code === 'KeyP') {
    togglePause();
  } else if (event.code === 'KeyM') {
    toggleMute(); // en cualquier fase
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
  movePaddle(state, mouseX - paddleWidth(state) / 2 - state.paddle.x);
});

canvas.addEventListener('click', () => {
  if (isCleared()) nextScreen(state);
  else launch(state);
});

// --- Bucle ---

function keyboardDirection() {
  const left = LEFT_KEYS.some((code) => heldKeys.has(code));
  const right = RIGHT_KEYS.some((code) => heldKeys.has(code));
  return (right ? 1 : 0) - (left ? 1 : 0);
}

// Suena lo que pasó en el último paso. 'levelup' no tiene sonido.
function playEvents(s) {
  for (const e of s.events) {
    if (e.type === 'bounce' || e.type === 'break') playSound(e.type);
  }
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
  playEvents(state);
  if (phaseBefore !== state.phase && isFinished()) registerFinalScore(state.score);
  render(state);

  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);

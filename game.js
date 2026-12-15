// game.js — canvas, eventos de teclado y mouse, bucle de animación y localStorage.
// Usa CONFIG, createState, etc. de logic.js (se carga antes como script clásico).

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

const COLORS = {
  background: '#1b1f2b',
  paddle: '#e8eaf0',
  ball: '#ffd166',
  // Una por fila, de arriba (fila 0) a abajo (fila 4).
  rows: ['#ef476f', '#f78c6b', '#ffd166', '#06d6a0', '#118ab2'],
};

// --- Dibujo ---

function drawBackground() {
  ctx.fillStyle = COLORS.background;
  ctx.fillRect(0, 0, CONFIG.width, CONFIG.height);
}

function drawBricks(state) {
  for (const b of state.bricks) {
    if (!b.alive) continue;
    ctx.fillStyle = COLORS.rows[b.row];
    ctx.fillRect(b.x, b.y, b.w, b.h);
  }
}

function drawPaddle(state) {
  const { w, h, y } = CONFIG.paddle;
  ctx.fillStyle = COLORS.paddle;
  ctx.fillRect(state.paddle.x, y, w, h);
}

function drawBall(state) {
  ctx.fillStyle = COLORS.ball;
  ctx.beginPath();
  ctx.arc(state.ball.x, state.ball.y, CONFIG.ball.r, 0, Math.PI * 2);
  ctx.fill();
}

function render(state) {
  drawBackground();
  drawBricks(state);
  drawPaddle(state);
  drawBall(state);
}

// --- Estado y entrada ---

const state = createState();

// Teclas de movimiento que están apretadas ahora mismo (por event.code,
// así funciona igual con cualquier distribución de teclado).
const LEFT_KEYS = ['ArrowLeft', 'KeyA'];
const RIGHT_KEYS = ['ArrowRight', 'KeyD'];
const heldKeys = new Set();

window.addEventListener('keydown', (event) => {
  if (LEFT_KEYS.includes(event.code) || RIGHT_KEYS.includes(event.code)) {
    heldKeys.add(event.code);
    event.preventDefault();
  } else if (event.code === 'Space') {
    event.preventDefault(); // evita que la página haga scroll
    if (!event.repeat) launch(state);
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

  movePaddle(state, keyboardDirection() * CONFIG.paddle.speed * dt);
  step(state, dt);
  render(state);

  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);

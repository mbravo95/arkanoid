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

// Paso 7: solo se dibuja el estado inicial (sin bucle ni entrada todavía).
const state = createState();
render(state);

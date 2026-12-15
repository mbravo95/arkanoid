// logic.js — constantes, estado y reglas puras (sin DOM).
// Se carga como script clásico en el navegador y con require() en Node.
//
// Convenciones: origen arriba a la izquierda, Y crece hacia abajo,
// unidades en píxeles del canvas (800x600) y segundos, velocidades en px/s.

const CONFIG = {
  width: 800, height: 600,
  paddle: { w: 100, h: 14, y: 560, speed: 600 },
  ball: { r: 8, speed: 420, launchAngleDeg: 15, maxBounceDeg: 60 },
  bricks: { cols: 10, rows: 5, w: 70, h: 22, gap: 6, offsetX: 23, offsetTop: 60 },
  rowPoints: [50, 40, 30, 20, 10], // fila 0 (arriba) a fila 4
  lives: 3,
  maxDt: 1 / 30, // tope del paso de tiempo para evitar que la pelota atraviese ladrillos
};

function createBricks() {
  const { cols, rows, w, h, gap, offsetX, offsetTop } = CONFIG.bricks;
  const bricks = [];
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      bricks.push({
        col,
        row,
        x: offsetX + col * (w + gap),
        y: offsetTop + row * (h + gap),
        w,
        h,
        alive: true,
        points: CONFIG.rowPoints[row],
      });
    }
  }
  return bricks;
}

function createState() {
  const paddleX = (CONFIG.width - CONFIG.paddle.w) / 2;
  return {
    phase: 'start', // 'start' | 'ready' | 'playing' | 'paused' | 'won' | 'lost'
    score: 0,
    lives: CONFIG.lives,
    paddle: { x: paddleX },
    ball: {
      x: paddleX + CONFIG.paddle.w / 2,
      y: CONFIG.paddle.y - CONFIG.ball.r,
      vx: 0,
      vy: 0,
    },
    bricks: createBricks(),
  };
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

// Desplaza la paleta dx píxeles (positivo = derecha) y la deja dentro del canvas.
function movePaddle(state, dx) {
  state.paddle.x = clamp(state.paddle.x + dx, 0, CONFIG.width - CONFIG.paddle.w);
}

// Velocidad de salida de la pelota tras rebotar en la paleta.
// El ángulo se mide desde la vertical (0 = recto hacia arriba, positivo = derecha)
// y crece con la distancia al centro de la paleta, hasta maxBounceDeg.
// La velocidad total se mantiene en `speed`.
function bounceVelocity(ballX, paddleCenter, paddleW, speed) {
  const offset = clamp((ballX - paddleCenter) / (paddleW / 2), -1, 1);
  const angle = (offset * CONFIG.ball.maxBounceDeg * Math.PI) / 180;
  return { vx: speed * Math.sin(angle), vy: -speed * Math.cos(angle) };
}

// Rebote contra pared izquierda, pared derecha y techo.
// Invierte la componente correspondiente y reubica la pelota dentro del canvas.
// Se usa el signo esperado (no un simple "-vx") para no invertir dos veces
// si la pelota todavía está del lado de afuera en el paso siguiente.
function bounceWalls(state) {
  const ball = state.ball;
  const r = CONFIG.ball.r;
  if (ball.x - r < 0) {
    ball.x = r;
    ball.vx = Math.abs(ball.vx);
  } else if (ball.x + r > CONFIG.width) {
    ball.x = CONFIG.width - r;
    ball.vx = -Math.abs(ball.vx);
  }
  if (ball.y - r < 0) {
    ball.y = r;
    ball.vy = Math.abs(ball.vy);
  }
}

// La pelota se pierde cuando pasó por completo el borde inferior del canvas.
function isBallLost(state) {
  return state.ball.y - CONFIG.ball.r > CONFIG.height;
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { CONFIG, createState, movePaddle, bounceVelocity, bounceWalls, isBallLost };
}

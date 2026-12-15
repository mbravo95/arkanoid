// Pruebas de logic.js con node:assert, sin librerías.
// Ejecutar con: node tests/logic.test.js

const assert = require('node:assert');
const {
  CONFIG, createState, movePaddle, bounceVelocity, bounceWalls, isBallLost,
} = require('../logic.js');

let passed = 0;
function test(name, fn) {
  fn();
  passed++;
  console.log(`ok - ${name}`);
}

// --- Paso 2: estado inicial y grilla de ladrillos ---

test('createState arma 50 ladrillos en 10 columnas y 5 filas', () => {
  const s = createState();
  assert.strictEqual(s.bricks.length, 50);
  assert.strictEqual(new Set(s.bricks.map((b) => b.col)).size, 10);
  assert.strictEqual(new Set(s.bricks.map((b) => b.row)).size, 5);
  assert.ok(s.bricks.every((b) => b.alive));
});

test('los puntos de cada ladrillo dependen de su fila', () => {
  const s = createState();
  for (const b of s.bricks) {
    assert.strictEqual(b.points, CONFIG.rowPoints[b.row]);
  }
  assert.strictEqual(s.bricks.find((b) => b.row === 0).points, 50);
  assert.strictEqual(s.bricks.find((b) => b.row === 4).points, 10);
});

test('posición del primer y del último ladrillo', () => {
  const s = createState();
  const first = s.bricks[0];
  const last = s.bricks[s.bricks.length - 1];
  assert.deepStrictEqual(
    { col: first.col, row: first.row, x: first.x, y: first.y, w: first.w, h: first.h },
    { col: 0, row: 0, x: 23, y: 60, w: 70, h: 22 }
  );
  assert.deepStrictEqual(
    { col: last.col, row: last.row, x: last.x, y: last.y },
    { col: 9, row: 4, x: 707, y: 172 }
  );
});

test('estado inicial: fase, puntaje, vidas, paleta y pelota', () => {
  const s = createState();
  assert.strictEqual(s.phase, 'start');
  assert.strictEqual(s.score, 0);
  assert.strictEqual(s.lives, 3);
  assert.strictEqual(s.paddle.x, 350);
  assert.deepStrictEqual(s.ball, { x: 400, y: 552, vx: 0, vy: 0 });
});

test('cada llamada a createState devuelve un estado independiente', () => {
  const a = createState();
  const b = createState();
  a.bricks[0].alive = false;
  assert.strictEqual(b.bricks[0].alive, true);
});

// --- Paso 3: paleta y rebote por punto de impacto ---

const near = (actual, expected, eps = 1e-9) =>
  assert.ok(Math.abs(actual - expected) < eps, `esperado ${expected}, obtenido ${actual}`);

test('movePaddle desplaza la paleta a izquierda y derecha', () => {
  const s = createState();
  movePaddle(s, 50);
  assert.strictEqual(s.paddle.x, 400);
  movePaddle(s, -120);
  assert.strictEqual(s.paddle.x, 280);
});

test('movePaddle no deja salir la paleta del canvas', () => {
  const s = createState();
  movePaddle(s, -10000);
  assert.strictEqual(s.paddle.x, 0);
  movePaddle(s, 10000);
  assert.strictEqual(s.paddle.x, CONFIG.width - CONFIG.paddle.w);
});

test('bounceVelocity: impacto en el centro sale recto hacia arriba', () => {
  const v = bounceVelocity(400, 400, 100, 420);
  near(v.vx, 0);
  near(v.vy, -420);
});

test('bounceVelocity: impacto en el borde sale a 60° de la vertical', () => {
  const right = bounceVelocity(450, 400, 100, 420);
  near(right.vx, 420 * Math.sin(Math.PI / 3));
  near(right.vy, -420 * Math.cos(Math.PI / 3));
  const left = bounceVelocity(350, 400, 100, 420);
  near(left.vx, -right.vx);
  near(left.vy, right.vy);
});

test('bounceVelocity: el ángulo se limita a ±60° fuera de la paleta', () => {
  const v = bounceVelocity(1000, 400, 100, 420);
  near(v.vx, 420 * Math.sin(Math.PI / 3));
  const w = bounceVelocity(-1000, 400, 100, 420);
  near(w.vx, -420 * Math.sin(Math.PI / 3));
});

test('bounceVelocity: mantiene la velocidad total y siempre sube', () => {
  for (let x = 340; x <= 460; x += 5) {
    const v = bounceVelocity(x, 400, 100, 420);
    near(Math.hypot(v.vx, v.vy), 420, 1e-6);
    assert.ok(v.vy < 0, `vy debe ser negativa en x=${x}`);
  }
});

// --- Paso 4: paredes, techo y pelota perdida ---

function stateWithBall(x, y, vx, vy) {
  const s = createState();
  s.ball = { x, y, vx, vy };
  return s;
}

test('bounceWalls: pared izquierda invierte vx y reubica la pelota', () => {
  const s = stateWithBall(5, 300, -200, -300);
  bounceWalls(s);
  assert.strictEqual(s.ball.x, CONFIG.ball.r);
  assert.strictEqual(s.ball.vx, 200);
  assert.strictEqual(s.ball.vy, -300);
});

test('bounceWalls: pared derecha invierte vx y reubica la pelota', () => {
  const s = stateWithBall(795, 300, 200, -300);
  bounceWalls(s);
  assert.strictEqual(s.ball.x, CONFIG.width - CONFIG.ball.r);
  assert.strictEqual(s.ball.vx, -200);
  assert.strictEqual(s.ball.vy, -300);
});

test('bounceWalls: techo invierte vy y reubica la pelota', () => {
  const s = stateWithBall(400, 3, 100, -300);
  bounceWalls(s);
  assert.strictEqual(s.ball.y, CONFIG.ball.r);
  assert.strictEqual(s.ball.vy, 300);
  assert.strictEqual(s.ball.vx, 100);
});

test('bounceWalls: en una esquina invierte ambas componentes', () => {
  const s = stateWithBall(2, 2, -150, -250);
  bounceWalls(s);
  assert.deepStrictEqual(s.ball, { x: 8, y: 8, vx: 150, vy: 250 });
});

test('bounceWalls: no toca la pelota si está dentro del canvas', () => {
  const s = stateWithBall(400, 300, 120, -310);
  bounceWalls(s);
  assert.deepStrictEqual(s.ball, { x: 400, y: 300, vx: 120, vy: -310 });
});

test('bounceWalls: no invierte dos veces si ya se alejaba de la pared', () => {
  const s = stateWithBall(5, 300, 200, -300); // fuera por la izquierda pero ya va a la derecha
  bounceWalls(s);
  assert.strictEqual(s.ball.vx, 200);
});

test('isBallLost: solo cuando pasó por completo el borde inferior', () => {
  assert.strictEqual(isBallLost(stateWithBall(400, 300, 0, 420)), false);
  assert.strictEqual(isBallLost(stateWithBall(400, 600, 0, 420)), false); // aún se ve
  assert.strictEqual(isBallLost(stateWithBall(400, 608, 0, 420)), false); // justo en el borde
  assert.strictEqual(isBallLost(stateWithBall(400, 609, 0, 420)), true);
});

console.log(`\n${passed} pruebas pasaron`);

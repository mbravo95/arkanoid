// Pruebas de logic.js con node:assert, sin librerías.
// Ejecutar con: node tests/logic.test.js

const assert = require('node:assert');
const { CONFIG, createState } = require('../logic.js');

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

console.log(`\n${passed} pruebas pasaron`);

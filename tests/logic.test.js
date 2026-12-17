// Pruebas de logic.js con node:assert, sin librerías.
// Ejecutar con: node tests/logic.test.js

const assert = require('node:assert');
const {
  CONFIG, createState, createBricks, movePaddle, bounceVelocity, bounceWalls, isBallLost,
  ballTouchesBrick, collideBricks, hasClearedScreen, nextScreen, resetPowerups, launch, restart, step,
  parseHighScore, updateHighScore,
  createBrickEffect, updateEffects, effectFrame,
  levelForBroken, levelSpeed, levelMultiplier, paddleWidth, ballSpeed,
  pickType, rollDrop, updatePowerups, applyPowerup, updateTimers, splitBalls,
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
    { col: 0, row: 0, x: 53, y: 60, w: 64, h: 32 }
  );
  assert.deepStrictEqual(
    { col: last.col, row: last.row, x: last.x, y: last.y },
    { col: 9, row: 4, x: 683, y: 212 }
  );
});

test('estado inicial: fase, puntaje, vidas, paleta y pelota', () => {
  const s = createState();
  assert.strictEqual(s.phase, 'start');
  assert.strictEqual(s.score, 0);
  assert.strictEqual(s.lives, 3);
  assert.strictEqual(s.paddle.x, 346);
  assert.deepStrictEqual(s.balls[0], { x: 400, y: 552, vx: 0, vy: 0 });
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
  assert.strictEqual(s.paddle.x, 396);
  movePaddle(s, -120);
  assert.strictEqual(s.paddle.x, 276);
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
  s.balls = [{ x, y, vx, vy }];
  return s;
}

test('bounceWalls: pared izquierda invierte vx y reubica la pelota', () => {
  const s = stateWithBall(5, 300, -200, -300);
  bounceWalls(s, s.balls[0]);
  assert.strictEqual(s.balls[0].x, CONFIG.ball.r);
  assert.strictEqual(s.balls[0].vx, 200);
  assert.strictEqual(s.balls[0].vy, -300);
});

test('bounceWalls: pared derecha invierte vx y reubica la pelota', () => {
  const s = stateWithBall(795, 300, 200, -300);
  bounceWalls(s, s.balls[0]);
  assert.strictEqual(s.balls[0].x, CONFIG.width - CONFIG.ball.r);
  assert.strictEqual(s.balls[0].vx, -200);
  assert.strictEqual(s.balls[0].vy, -300);
});

test('bounceWalls: techo invierte vy y reubica la pelota', () => {
  const s = stateWithBall(400, 3, 100, -300);
  bounceWalls(s, s.balls[0]);
  assert.strictEqual(s.balls[0].y, CONFIG.ball.r);
  assert.strictEqual(s.balls[0].vy, 300);
  assert.strictEqual(s.balls[0].vx, 100);
});

test('bounceWalls: en una esquina invierte ambas componentes', () => {
  const s = stateWithBall(2, 2, -150, -250);
  bounceWalls(s, s.balls[0]);
  assert.deepStrictEqual(s.balls[0], { x: 8, y: 8, vx: 150, vy: 250 });
});

test('bounceWalls: no toca la pelota si está dentro del canvas', () => {
  const s = stateWithBall(400, 300, 120, -310);
  bounceWalls(s, s.balls[0]);
  assert.deepStrictEqual(s.balls[0], { x: 400, y: 300, vx: 120, vy: -310 });
});

test('bounceWalls: no invierte dos veces si ya se alejaba de la pared', () => {
  const s = stateWithBall(5, 300, 200, -300); // fuera por la izquierda pero ya va a la derecha
  bounceWalls(s, s.balls[0]);
  assert.strictEqual(s.balls[0].vx, 200);
});

test('isBallLost: solo cuando pasó por completo el borde inferior', () => {
  assert.strictEqual(isBallLost(stateWithBall(400, 300, 0, 420).balls[0]), false);
  assert.strictEqual(isBallLost(stateWithBall(400, 600, 0, 420).balls[0]), false); // aún se ve
  assert.strictEqual(isBallLost(stateWithBall(400, 608, 0, 420).balls[0]), false); // justo en el borde
  assert.strictEqual(isBallLost(stateWithBall(400, 609, 0, 420).balls[0]), true);
});

// --- Paso 5: ladrillos, puntaje y victoria ---
// Ladrillo [col 0, fila 0]: x 53..117, y 60..92. Ladrillo [col 0, fila 4]: y 212..244.
// Ojo: el hueco entre ladrillos (6 px) es menor que la pelota (16 px), así que las
// posiciones de prueba se eligen para tocar un solo ladrillo (arriba de la fila 0,
// a la izquierda de la columna 0 y debajo de la fila 4).

const brickAt = (s, col, row) => s.bricks.find((b) => b.col === col && b.row === row);

test('collideBricks: sin contacto no rompe nada ni suma puntos', () => {
  const s = stateWithBall(400, 400, 0, -420);
  assert.strictEqual(collideBricks(s, s.balls[0]), null);
  assert.strictEqual(s.score, 0);
  assert.ok(s.bricks.every((b) => b.alive));
});

test('collideBricks: golpe desde abajo rompe el ladrillo e invierte vy', () => {
  const s = stateWithBall(85, 250, 50, -400); // bajo el ladrillo [0,4] (y 212..244), solapa 2 px
  const hit = collideBricks(s, s.balls[0]);
  assert.strictEqual(hit, brickAt(s, 0, 4));
  assert.strictEqual(hit.alive, false);
  assert.strictEqual(s.balls[0].vy, 400);
  assert.strictEqual(s.balls[0].vx, 50);
  assert.strictEqual(s.balls[0].y, 244 + CONFIG.ball.r); // expulsada fuera del ladrillo
});

test('collideBricks: golpe lateral invierte vx (menor penetración en X)', () => {
  const s = stateWithBall(48, 76, 300, -100); // a la izquierda del ladrillo [0,0], solapa 3 px en X
  collideBricks(s, s.balls[0]);
  assert.strictEqual(brickAt(s, 0, 0).alive, false);
  assert.strictEqual(s.balls[0].vx, -300);
  assert.strictEqual(s.balls[0].vy, -100);
  assert.strictEqual(s.balls[0].x, 53 - CONFIG.ball.r);
});

test('collideBricks: golpe desde arriba invierte vy hacia arriba', () => {
  const s = stateWithBall(85, 54, 0, 400); // sobre el ladrillo [0,0]
  collideBricks(s, s.balls[0]);
  assert.strictEqual(brickAt(s, 0, 0).alive, false);
  assert.strictEqual(s.balls[0].vy, -400);
  assert.strictEqual(s.balls[0].y, 60 - CONFIG.ball.r);
});

test('collideBricks: la fila superior suma 50 y la inferior suma 10', () => {
  const top = stateWithBall(85, 54, 0, 400); // sobre [0,0]
  collideBricks(top, top.balls[0]);
  assert.strictEqual(top.score, 50);
  const bottom = stateWithBall(85, 250, 0, -400); // bajo [0,4]
  collideBricks(bottom, bottom.balls[0]);
  assert.strictEqual(bottom.score, 10);
});

test('collideBricks: un ladrillo roto no vuelve a colisionar', () => {
  const s = stateWithBall(85, 54, 0, 400);
  collideBricks(s, s.balls[0]);
  s.balls = [{ x: 85, y: 54, vx: 0, vy: 400 }]; // mismo lugar, ladrillo ya roto
  assert.strictEqual(collideBricks(s, s.balls[0]), null);
  assert.strictEqual(s.score, 50);
  assert.strictEqual(s.balls[0].vy, 400);
});

test('collideBricks: resuelve un solo ladrillo por paso aunque toque dos', () => {
  const s = stateWithBall(120, 76, -300, 0); // en el hueco entre [0,0] y [1,0]
  assert.ok(ballTouchesBrick(s.balls[0], brickAt(s, 0, 0)));
  assert.ok(ballTouchesBrick(s.balls[0], brickAt(s, 1, 0)));
  collideBricks(s, s.balls[0]);
  const broken = s.bricks.filter((b) => !b.alive);
  assert.strictEqual(broken.length, 1);
  assert.strictEqual(s.score, 50);
});

test('hasClearedScreen: falso con ladrillos vivos, verdadero al romper los 50', () => {
  const s = createState();
  assert.strictEqual(hasClearedScreen(s), false);
  s.bricks.forEach((b) => { b.alive = false; });
  assert.strictEqual(hasClearedScreen(s), true);
  s.bricks[17].alive = true;
  assert.strictEqual(hasClearedScreen(s), false);
});

// --- Paso 6: step, launch, restart y transiciones de fase ---

function playingState(x, y, vx, vy) {
  const s = stateWithBall(x, y, vx, vy);
  s.phase = 'playing';
  return s;
}

test('launch: start pasa a ready sin mover la pelota', () => {
  const s = createState();
  launch(s);
  assert.strictEqual(s.phase, 'ready');
  assert.deepStrictEqual(s.balls[0], { x: 400, y: 552, vx: 0, vy: 0 });
});

test('launch: ready pasa a playing, hacia arriba y 15° a la derecha a 420 px/s', () => {
  const s = restart();
  launch(s);
  assert.strictEqual(s.phase, 'playing');
  assert.ok(s.balls[0].vx > 0 && s.balls[0].vy < 0);
  near(Math.hypot(s.balls[0].vx, s.balls[0].vy), 420, 1e-6);
  near(Math.atan2(s.balls[0].vx, -s.balls[0].vy), (15 * Math.PI) / 180);
});

test('launch: no hace nada en playing, paused, won ni lost', () => {
  for (const phase of ['playing', 'paused', 'won', 'lost']) {
    const s = createState();
    s.phase = phase;
    launch(s);
    assert.strictEqual(s.phase, phase);
    assert.deepStrictEqual(s.balls[0], { x: 400, y: 552, vx: 0, vy: 0 });
  }
});

test('step en ready: la pelota acompaña a la paleta', () => {
  const s = restart();
  movePaddle(s, -100);
  step(s, 1 / 60);
  assert.strictEqual(s.phase, 'ready');
  assert.deepStrictEqual(s.balls[0], { x: 300, y: 552, vx: 0, vy: 0 });
});

test('step: en start, paused, won y lost nada se mueve', () => {
  for (const phase of ['start', 'paused', 'won', 'lost']) {
    const s = playingState(300, 300, 100, -300);
    s.phase = phase;
    if (phase === 'paused' || phase === 'won' || phase === 'lost') {
      step(s, 1 / 60);
      assert.deepStrictEqual(s.balls[0], { x: 300, y: 300, vx: 100, vy: -300 }, phase);
    }
    assert.strictEqual(s.phase, phase);
  }
});

test('step en playing: la pelota avanza velocidad × dt', () => {
  const s = playingState(300, 300, 120, -300);
  step(s, 0.01);
  near(s.balls[0].x, 301.2);
  near(s.balls[0].y, 297);
  assert.strictEqual(s.phase, 'playing');
});

test('step: el paso de tiempo se limita a maxDt', () => {
  const s = playingState(300, 300, 0, -300);
  step(s, 1); // un cuadro de 1 s se trata como 1/30 s
  near(s.balls[0].y, 300 - 300 * CONFIG.maxDt);
});

test('step: rebota en la paleta según el punto de impacto', () => {
  const center = playingState(400, 548, 0, 420);
  step(center, 1 / 60);
  assert.strictEqual(center.balls[0].y, 552);
  near(center.balls[0].vx, 0);
  near(center.balls[0].vy, -420);

  const edge = playingState(449, 548, 0, 420); // cerca del borde derecho de la paleta
  step(edge, 1 / 60);
  assert.ok(edge.balls[0].vx > 0 && edge.balls[0].vy < 0);
  near(Math.hypot(edge.balls[0].vx, edge.balls[0].vy), 420, 1e-6);
});

test('step: la pelota que ya pasó de largo la paleta no rebota', () => {
  const s = playingState(100, 548, 0, 420); // lejos de la paleta (346..454)
  step(s, 1 / 60);
  assert.strictEqual(s.balls[0].vy, 420);
});

test('step: rebota en paredes y techo', () => {
  const s = playingState(10, 12, -300, -300);
  step(s, 1 / 60);
  assert.ok(s.balls[0].vx > 0 && s.balls[0].vy > 0);
  assert.ok(s.balls[0].x >= CONFIG.ball.r && s.balls[0].y >= CONFIG.ball.r);
});

test('step: romper un ladrillo suma puntos y sigue en playing', () => {
  const s = playingState(85, 54, 0, 400); // sobre el ladrillo [0,0]
  step(s, 1 / 60);
  assert.strictEqual(s.score, 50);
  assert.strictEqual(s.phase, 'playing');
});

test('step: perder la pelota resta una vida y vuelve a ready', () => {
  const s = playingState(100, 610, 0, 420);
  step(s, 1 / 60);
  assert.strictEqual(s.lives, 2);
  assert.strictEqual(s.phase, 'ready');
  assert.deepStrictEqual(s.balls[0], { x: 400, y: 552, vx: 0, vy: 0 });
});

test('step: la tercera pérdida pasa a lost', () => {
  const s = playingState(100, 610, 0, 420);
  for (let i = 0; i < 3; i++) {
    s.phase = 'playing';
    s.balls = [{ x: 100, y: 610, vx: 0, vy: 420 }];
    step(s, 1 / 60);
  }
  assert.strictEqual(s.lives, 0);
  assert.strictEqual(s.phase, 'lost');
});

test('step: romper el último ladrillo de la última pantalla pasa a won', () => {
  const s = playingState(85, 250, 0, -400); // bajo el ladrillo [0,4]
  s.screen = CONFIG.maps.length;
  s.bricks.forEach((b) => { if (!(b.col === 0 && b.row === 4)) b.alive = false; });
  step(s, 1 / 60);
  assert.strictEqual(s.phase, 'won');
  assert.strictEqual(s.score, 10);
});

test('restart: estado nuevo en ready con puntaje 0, 3 vidas y 50 ladrillos', () => {
  const s = restart();
  assert.strictEqual(s.phase, 'ready');
  assert.strictEqual(s.score, 0);
  assert.strictEqual(s.lives, 3);
  assert.strictEqual(s.bricks.length, 50);
  assert.ok(s.bricks.every((b) => b.alive));
  assert.deepStrictEqual(s.balls[0], { x: 400, y: 552, vx: 0, vy: 0 });
});

test('partida completa simulada: la pelota lanzada rebota sin romper reglas', () => {
  const s = restart();
  s.rng = () => 0.99; // sin cápsulas: la velocidad debe ser siempre la del nivel
  launch(s);
  for (let i = 0; i < 600 && s.phase === 'playing'; i++) {
    // la paleta sigue a la pelota para que no se pierda
    movePaddle(s, s.balls[0].x - (s.paddle.x + CONFIG.paddle.w / 2));
    step(s, 1 / 60);
    assert.ok(s.balls[0].x >= 0 && s.balls[0].x <= CONFIG.width, 'x dentro del canvas');
    near(Math.hypot(s.balls[0].vx, s.balls[0].vy), 420, 1e-6);
  }
  assert.ok(s.score > 0, 'rompió al menos un ladrillo en 10 s');
  assert.strictEqual(s.phase, 'playing');
});

// --- Paso 10: récord ---

test('parseHighScore: lee enteros guardados como texto', () => {
  assert.strictEqual(parseHighScore('120'), 120);
  assert.strictEqual(parseHighScore('0'), 0);
  assert.strictEqual(parseHighScore('007'), 7);
});

test('parseHighScore: valores faltantes o inválidos dan 0', () => {
  for (const raw of [null, undefined, '', ' ', 'abc', '-5', '12.5', '1e3', ' 40', '40 ', 120, {}, NaN]) {
    assert.strictEqual(parseHighScore(raw), 0, `raw=${String(raw)}`);
  }
  assert.strictEqual(parseHighScore('99999999999999999999'), 0); // no es entero seguro
});

test('updateHighScore: solo sube cuando el puntaje supera al récord', () => {
  assert.strictEqual(updateHighScore(100, 150), 150);
  assert.strictEqual(updateHighScore(100, 100), 100);
  assert.strictEqual(updateHighScore(100, 50), 100);
  assert.strictEqual(updateHighScore(0, 0), 0);
  assert.strictEqual(updateHighScore(0, 10), 10);
});


// --- SPEC 02, paso 2: efectos de destrucción ---

test('efectos: el estado inicial y restart() empiezan sin efectos', () => {
  assert.deepStrictEqual(createState().effects, []);
  assert.deepStrictEqual(restart().effects, []);
});

test('efectos: cada estado tiene su propia lista', () => {
  const a = createState();
  const b = createState();
  a.effects.push({ row: 0, x: 0, y: 0, age: 0 });
  assert.strictEqual(b.effects.length, 0);
});

test('createBrickEffect: copia fila y posición del ladrillo y empieza con edad 0', () => {
  const brick = createState().bricks.find((b) => b.col === 3 && b.row === 2);
  assert.deepStrictEqual(createBrickEffect(brick), { row: 2, x: brick.x, y: brick.y, age: 0 });
});

test('updateEffects: suma dt a la edad de cada efecto', () => {
  const s = createState();
  s.effects.push({ row: 0, x: 53, y: 60, age: 0 }, { row: 1, x: 123, y: 98, age: 0.1 });
  updateEffects(s, 0.05);
  near(s.effects[0].age, 0.05);
  near(s.effects[1].age, 0.15);
});

test('updateEffects: elimina el efecto al llegar a la duración y conserva los demás', () => {
  const s = createState();
  s.effects.push({ row: 0, x: 53, y: 60, age: 0.39 }, { row: 1, x: 123, y: 98, age: 0.1 });
  updateEffects(s, 0.005);
  assert.strictEqual(s.effects.length, 2); // 0.395 < 0.4
  updateEffects(s, 0.005);
  assert.strictEqual(s.effects.length, 1); // 0.4 se elimina
  assert.strictEqual(s.effects[0].row, 1);
});

test('updateEffects: sin efectos no hace nada', () => {
  const s = createState();
  updateEffects(s, 0.1);
  assert.deepStrictEqual(s.effects, []);
});

test('effectFrame: recorre los 6 cuadros en orden y nunca pasa de 5', () => {
  const frameAt = (age) => effectFrame({ row: 0, x: 0, y: 0, age });
  assert.strictEqual(frameAt(0), 0);
  assert.strictEqual(frameAt(0.39), 5);
  assert.strictEqual(frameAt(5), 5);
  // Cada cuadro dura 0,4 / 6 s: tomamos la mitad de cada tramo.
  const step6 = CONFIG.effects.duration / CONFIG.effects.frames;
  const seen = [0, 1, 2, 3, 4, 5].map((i) => frameAt((i + 0.5) * step6));
  assert.deepStrictEqual(seen, [0, 1, 2, 3, 4, 5]);
});

// --- SPEC 02, paso 3: efectos conectados a step ---

test('step: romper un ladrillo crea su efecto con edad 0 en su posición', () => {
  const s = playingState(85, 54, 0, 400); // sobre el ladrillo [0,0]
  step(s, 1 / 60);
  assert.deepStrictEqual(s.effects, [{ row: 0, x: 53, y: 60, age: 0 }]);
});

test('step: sin romper ladrillos no se crean efectos', () => {
  const s = playingState(400, 300, 0, -300);
  step(s, 1 / 60);
  assert.deepStrictEqual(s.effects, []);
});

test('step: romper un ladrillo no cambia puntaje ni fase respecto de SPEC 01', () => {
  const s = playingState(85, 54, 0, 400);
  step(s, 1 / 60);
  assert.strictEqual(s.score, 50);
  assert.strictEqual(s.phase, 'playing');
  assert.strictEqual(s.bricks.filter((b) => !b.alive).length, 1);
});

test('step en playing: los efectos existentes envejecen dt', () => {
  const s = playingState(400, 300, 0, -300);
  s.effects.push({ row: 2, x: 193, y: 136, age: 0.1 });
  step(s, 0.02);
  near(s.effects[0].age, 0.12);
});

test('step: el efecto envejece con el dt limitado a maxDt', () => {
  const s = playingState(400, 300, 0, -300);
  s.effects.push({ row: 2, x: 193, y: 136, age: 0 });
  step(s, 1);
  near(s.effects[0].age, CONFIG.maxDt);
});

test('step: en paused los efectos quedan congelados', () => {
  const s = playingState(400, 300, 0, -300);
  s.effects.push({ row: 0, x: 53, y: 60, age: 0.1 });
  s.phase = 'paused';
  step(s, 1 / 60);
  step(s, 1 / 60);
  assert.deepStrictEqual(s.effects, [{ row: 0, x: 53, y: 60, age: 0.1 }]);
});

test('step: al reanudar tras la pausa los efectos continúan', () => {
  const s = playingState(400, 300, 0, -300);
  s.effects.push({ row: 0, x: 53, y: 60, age: 0.1 });
  s.phase = 'paused';
  step(s, 1 / 60);
  s.phase = 'playing';
  step(s, 0.02);
  near(s.effects[0].age, 0.12);
});

test('step: en ready los efectos siguen y se eliminan a los 0,4 s', () => {
  const s = restart();
  s.effects.push({ row: 0, x: 53, y: 60, age: 0.3 });
  step(s, 0.02);
  assert.strictEqual(s.phase, 'ready');
  near(s.effects[0].age, 0.32);
  for (let i = 0; i < 10; i++) step(s, 0.02);
  assert.deepStrictEqual(s.effects, []);
});

test('step: perder la pelota justo tras romper un ladrillo deja terminar el efecto en ready', () => {
  const s = playingState(85, 54, 0, 400);
  step(s, 1 / 60); // rompe [0,0]
  assert.strictEqual(s.effects.length, 1);
  s.balls = [{ x: 600, y: 610, vx: 0, vy: 420 }];
  step(s, 1 / 60); // pierde la pelota
  assert.strictEqual(s.phase, 'ready');
  assert.strictEqual(s.effects.length, 1);
  const before = s.effects[0].age;
  step(s, 1 / 60);
  assert.ok(s.effects[0].age > before);
});

test('step: romper el último ladrillo deja won con el efecto en curso, que sigue envejeciendo', () => {
  const s = playingState(85, 250, 0, -400); // bajo el ladrillo [0,4]
  s.screen = CONFIG.maps.length;
  s.bricks.forEach((b) => { if (!(b.col === 0 && b.row === 4)) b.alive = false; });
  step(s, 1 / 60);
  assert.strictEqual(s.phase, 'won');
  assert.deepStrictEqual(s.effects, [{ row: 4, x: 53, y: 212, age: 0 }]);
  step(s, 1 / 60);
  assert.strictEqual(s.phase, 'won');
  assert.ok(s.effects[0].age > 0);
});

test('step: en lost los efectos siguen envejeciendo', () => {
  const s = createState();
  s.phase = 'lost';
  s.effects.push({ row: 1, x: 123, y: 98, age: 0.1 });
  step(s, 0.02);
  near(s.effects[0].age, 0.12);
});

test('step: en start no hay efectos y no se crean', () => {
  const s = createState();
  step(s, 1 / 60);
  assert.deepStrictEqual(s.effects, []);
});

test('restart: borra los efectos de la partida anterior', () => {
  const s = playingState(85, 54, 0, 400);
  step(s, 1 / 60);
  assert.strictEqual(s.effects.length, 1);
  assert.deepStrictEqual(restart().effects, []);
});

// --- SPEC 03, paso 1: niveles de dificultad ---

test('levelForBroken: límites de cada nivel', () => {
  const casos = [[0, 1], [9, 1], [10, 2], [19, 2], [20, 3], [34, 3], [35, 4], [50, 4]];
  for (const [broken, level] of casos) assert.strictEqual(levelForBroken(broken, 50), level, `broken=${broken}`);
});

test('levelSpeed y levelMultiplier devuelven los valores de la tabla', () => {
  const s = createState();
  const esperado = [[420, 1], [460, 1.5], [500, 2], [540, 3]];
  esperado.forEach(([speed, mult], i) => {
    s.level = i + 1;
    assert.strictEqual(levelSpeed(s), speed);
    assert.strictEqual(levelMultiplier(s), mult);
  });
});

test('estado inicial y restart: level 1 y events vacío', () => {
  for (const s of [createState(), restart()]) {
    assert.strictEqual(s.level, 1);
    assert.deepStrictEqual(s.events, []);
  }
});

// --- SPEC 03, paso 2: velocidad y puntaje según el nivel ---

test('nivel 1: puntaje y velocidad de lanzamiento no cambian', () => {
  const b = stateWithBall(85, 54, 0, 400);
  collideBricks(b, b.balls[0]);
  assert.strictEqual(b.score, 50);
  const l = restart();
  launch(l);
  near(Math.hypot(l.balls[0].vx, l.balls[0].vy), 420, 1e-6);
});

test('collideBricks: el puntaje usa el multiplicador del nivel (fila 0: 50, 75, 100, 150)', () => {
  [50, 75, 100, 150].forEach((esperado, i) => {
    const s = stateWithBall(85, 54, 0, 400); // sobre [0,0]
    s.level = i + 1;
    collideBricks(s, s.balls[0]);
    assert.strictEqual(s.score, esperado);
  });
});

test('el puntaje es entero en todas las filas y niveles', () => {
  for (let level = 1; level <= 4; level++) {
    for (const row of [0, 4]) {
      const s = stateWithBall(85, row === 0 ? 54 : 250, 0, row === 0 ? 400 : -400);
      s.level = level;
      collideBricks(s, s.balls[0]);
      assert.ok(Number.isInteger(s.score), `nivel ${level}, fila ${row}: ${s.score}`);
    }
  }
});

test('launch: la pelota sale con la velocidad del nivel', () => {
  [420, 460, 500, 540].forEach((v, i) => {
    const s = restart();
    s.level = i + 1;
    launch(s);
    near(Math.hypot(s.balls[0].vx, s.balls[0].vy), v, 1e-6);
  });
});

test('rebote en la paleta: la pelota sale con la velocidad del nivel', () => {
  const s = playingState(449, 548, 0, 420);
  s.level = 3;
  step(s, 1 / 60);
  near(Math.hypot(s.balls[0].vx, s.balls[0].vy), 500, 1e-6);
});

// --- SPEC 03, paso 3: el nivel sube al romper ladrillos ---

// Estado con `broken` ladrillos ya rotos (los primeros de la grilla, salvo el [4,9])
// y la pelota a punto de romper el ladrillo col 9, fila 4, con velocidad `speed` hacia arriba-derecha.
function stateBreaking(broken, speed) {
  const s = createState();
  s.phase = 'playing';
  const target = brickAt(s, 9, 4);
  s.bricks.filter((b) => b !== target).slice(0, broken).forEach((b) => { b.alive = false; });
  s.level = levelForBroken(broken, 50);
  const a = (30 * Math.PI) / 180;
  s.balls = [{ x: target.x + target.w / 2, y: target.y + target.h + 6, vx: speed * Math.sin(a), vy: -speed * Math.cos(a) }];
  return s;
}

test('romper el ladrillo número 10 sube a nivel 2: 460 px/s, misma dirección y evento levelup', () => {
  const s = stateBreaking(9, 420);
  const antes = Math.atan2(Math.abs(s.balls[0].vx), Math.abs(s.balls[0].vy)); // el rebote solo cambia signos
  collideBricks(s, s.balls[0]);
  assert.strictEqual(s.level, 2);
  near(Math.hypot(s.balls[0].vx, s.balls[0].vy), 460, 1e-6);
  near(Math.atan2(Math.abs(s.balls[0].vx), Math.abs(s.balls[0].vy)), antes);
  assert.ok(s.events.some((e) => e.type === 'levelup'));
});

test('el ladrillo que provoca la subida puntúa con el multiplicador anterior', () => {
  const s = stateBreaking(9, 420);
  collideBricks(s, s.balls[0]);
  assert.strictEqual(s.score, 10); // fila 4 a ×1, no ×1,5
});

test('el nivel sube a 3 con 20 y a 4 con 35 ladrillos rotos', () => {
  [[19, 3, 500], [34, 4, 540]].forEach(([broken, level, speed]) => {
    const s = stateBreaking(broken, 460);
    s.level = levelForBroken(broken, 50);
    collideBricks(s, s.balls[0]);
    assert.strictEqual(s.level, level);
    near(Math.hypot(s.balls[0].vx, s.balls[0].vy), speed, 1e-6);
  });
});

test('romper un ladrillo sin cruzar umbral no cambia nivel, velocidad ni eventos', () => {
  const s = stateBreaking(5, 420);
  collideBricks(s, s.balls[0]);
  assert.strictEqual(s.level, 1);
  near(Math.hypot(s.balls[0].vx, s.balls[0].vy), 420, 1e-6);
  assert.ok(!s.events.some((e) => e.type === 'levelup'));
});

test('perder una vida no baja el nivel y el relanzamiento usa su velocidad', () => {
  const s = stateBreaking(10, 460);
  s.level = 2;
  s.balls = [{ x: 100, y: 610, vx: 0, vy: 420 }];
  step(s, 1 / 60);
  assert.strictEqual(s.lives, 2);
  assert.strictEqual(s.phase, 'ready');
  assert.strictEqual(s.level, 2);
  launch(s);
  near(Math.hypot(s.balls[0].vx, s.balls[0].vy), 460, 1e-6);
});

test('restart vuelve a nivel 1 y lanza a 420 px/s', () => {
  const r = restart();
  assert.strictEqual(r.level, 1);
  launch(r);
  near(Math.hypot(r.balls[0].vx, r.balls[0].vy), 420, 1e-6);
});

test('a 540 px/s y maxDt un paso no atraviesa un ladrillo', () => {
  const s = createState();
  s.phase = 'playing';
  s.level = 4;
  const target = brickAt(s, 4, 4);
  s.balls = [{ x: target.x + target.w / 2, y: target.y + target.h + 20, vx: 0, vy: -540 }];
  for (let i = 0; i < 3 && target.alive; i++) step(s, 1);
  assert.strictEqual(target.alive, false);
});

// --- SPEC 03, paso 4: eventos de sonido ---

const tipos = (s) => s.events.map((e) => e.type);

test('bounceWalls: pared izquierda, derecha y techo agregan un evento bounce', () => {
  for (const [x, y, vx, vy] of [[5, 300, -200, -300], [795, 300, 200, -300], [400, 5, 100, -300]]) {
    const s = stateWithBall(x, y, vx, vy);
    bounceWalls(s, s.balls[0]);
    assert.deepStrictEqual(tipos(s), ['bounce']);
  }
});

test('bounceWalls: una esquina agrega un solo bounce y sin choque no agrega nada', () => {
  const corner = stateWithBall(3, 3, -200, -300);
  bounceWalls(corner, corner.balls[0]);
  assert.deepStrictEqual(tipos(corner), ['bounce']);
  const free = stateWithBall(400, 300, 100, -100);
  bounceWalls(free, free.balls[0]);
  assert.deepStrictEqual(free.events, []);
});

test('bounceWalls: si la pelota ya se alejaba de la pared no hay evento', () => {
  const s = stateWithBall(5, 300, 200, -300);
  bounceWalls(s, s.balls[0]);
  assert.deepStrictEqual(s.events, []);
});

test('step: el rebote en la paleta agrega un evento bounce', () => {
  const s = playingState(400, 548, 0, 420);
  step(s, 1 / 60);
  assert.deepStrictEqual(tipos(s), ['bounce']);
});

test('step: romper un ladrillo agrega break y ningún bounce por ese choque', () => {
  const s = playingState(85, 54, 0, 400);
  step(s, 1 / 60);
  assert.deepStrictEqual(tipos(s), ['break']);
});

test('step: romper el ladrillo 10 agrega break y luego levelup', () => {
  const s = stateBreaking(9, 420);
  step(s, 1 / 60);
  assert.deepStrictEqual(tipos(s), ['break', 'levelup']);
});

test('step: un paso sin choques deja events vacío y vacía los del paso anterior', () => {
  const s = playingState(400, 300, 0, -100);
  s.events = [{ type: 'bounce' }];
  step(s, 1 / 60);
  assert.deepStrictEqual(s.events, []);
});

test('step: en paused y en start no hay eventos', () => {
  for (const phase of ['paused', 'start']) {
    const s = playingState(5, 300, -200, -300);
    s.phase = phase;
    s.events = [{ type: 'bounce' }];
    step(s, 1 / 60);
    assert.deepStrictEqual(s.events, [], phase);
  }
});


// --- SPEC 04, paso 2: paddleWidth y ballSpeed ---

test('paddleWidth: 108 sin efecto y 162 con timers.wide > 0', () => {
  const s = createState();
  assert.strictEqual(paddleWidth(s), 108);
  s.timers.wide = 5;
  assert.strictEqual(paddleWidth(s), 162);
});

test('ballSpeed: velocidad del nivel y, con timers.slow, por 0,7', () => {
  const s = createState();
  [420, 460, 500, 540].forEach((v, i) => {
    s.level = i + 1;
    near(ballSpeed(s), v, 1e-9);
  });
  s.level = 1;
  s.timers.slow = 5;
  near(ballSpeed(s), 294, 1e-9);
});

test('createState trae powerups, timers y rng', () => {
  const s = createState();
  assert.deepStrictEqual(s.powerups, []);
  assert.deepStrictEqual(s.timers, { wide: 0, slow: 0 });
  assert.strictEqual(typeof s.rng, 'function');
});

// --- SPEC 04, paso 3: cápsulas y vida extra ---

// Pone la pelota justo abajo de un ladrillo, subiendo, para romperlo en el siguiente paso.
function breakBrickNextStep(s, brick) {
  s.phase = 'playing';
  s.balls = [{ x: brick.x + brick.w / 2, y: brick.y + brick.h + 6, vx: 0, vy: -300 }];
}

test('pickType: bordes de cada rango', () => {
  assert.strictEqual(pickType(0), 'wide');
  assert.strictEqual(pickType(0.29), 'wide');
  assert.strictEqual(pickType(0.3), 'multi');
  assert.strictEqual(pickType(0.59), 'multi');
  assert.strictEqual(pickType(0.6), 'slow');
  assert.strictEqual(pickType(0.89), 'slow');
  assert.strictEqual(pickType(0.9), 'life');
  assert.strictEqual(pickType(0.99), 'life');
});

test('rollDrop: con rng = 0 cae una cápsula wide centrada en el ladrillo', () => {
  const s = createState();
  s.rng = () => 0;
  const b = s.bricks[0];
  rollDrop(s, b);
  assert.strictEqual(s.powerups.length, 1);
  assert.deepStrictEqual(s.powerups[0], { type: 'wide', x: b.x + b.w / 2 - 24, y: b.y + b.h / 2 - 11 });
});

test('rollDrop: con rng = 0.99 no cae nada y solo llama una vez a rng', () => {
  const s = createState();
  let calls = 0;
  s.rng = () => { calls++; return 0.99; };
  rollDrop(s, s.bricks[0]);
  assert.deepStrictEqual(s.powerups, []);
  assert.strictEqual(calls, 1);
});

test('rollDrop: la segunda llamada a rng elige el tipo', () => {
  const s = createState();
  const seq = [0.1, 0.95];
  s.rng = () => seq.shift();
  rollDrop(s, s.bricks[0]);
  assert.strictEqual(s.powerups[0].type, 'life');
});

test('step: romper un ladrillo con rng = 0 suelta una cápsula; con 0.99 no', () => {
  const s = createState();
  s.rng = () => 0;
  const b = s.bricks[44];
  breakBrickNextStep(s, b);
  step(s, 1 / 60);
  assert.strictEqual(b.alive, false);
  assert.strictEqual(s.powerups.length, 1);
  assert.strictEqual(s.powerups[0].type, 'wide');

  const n = createState();
  n.rng = () => 0.99;
  breakBrickNextStep(n, n.bricks[44]);
  step(n, 1 / 60);
  assert.deepStrictEqual(n.powerups, []);
});

test('updatePowerups: cae a 150 px/s', () => {
  const s = createState();
  s.powerups = [{ type: 'wide', x: 100, y: 200 }];
  updatePowerups(s, 0.1);
  near(s.powerups[0].y, 215);
});

test('updatePowerups: se atrapa al tocar la paleta, se elimina y emite powerup', () => {
  const s = createState();
  s.lives = 2;
  s.paddle.x = 100;
  s.powerups = [{ type: 'life', x: 120, y: 550 }]; // 550 + 22 > 560: ya se superpone
  updatePowerups(s, 1 / 60);
  assert.deepStrictEqual(s.powerups, []);
  assert.strictEqual(s.lives, 3);
  assert.deepStrictEqual(s.events, [{ type: 'powerup' }]);
});

test('updatePowerups: una cápsula al lado de la paleta no se atrapa y desaparece al pasar el borde', () => {
  const s = createState();
  s.paddle.x = 100; // la paleta cubre 100..208
  s.powerups = [{ type: 'life', x: 300, y: 550 }];
  for (let i = 0; i < 120; i++) updatePowerups(s, 1 / 60);
  assert.deepStrictEqual(s.powerups, []);
  assert.strictEqual(s.lives, 3);
  assert.deepStrictEqual(s.events, []);
});

test('step: en paused las cápsulas no se mueven', () => {
  const s = createState();
  s.phase = 'paused';
  s.powerups = [{ type: 'wide', x: 100, y: 200 }];
  step(s, 1 / 60);
  assert.strictEqual(s.powerups[0].y, 200);
});

test('applyPowerup life: suma 1 vida y no pasa de 5', () => {
  const s = createState();
  applyPowerup(s, 'life');
  assert.strictEqual(s.lives, 4);
  applyPowerup(s, 'life');
  applyPowerup(s, 'life');
  assert.strictEqual(s.lives, 5);
});

test('step: perder una vida borra las cápsulas; ganar y perder también', () => {
  const s = createState();
  s.phase = 'playing';
  s.balls = [{ x: 100, y: 700, vx: 0, vy: 420 }];
  s.powerups = [{ type: 'wide', x: 700, y: 100 }];
  step(s, 1 / 60);
  assert.strictEqual(s.phase, 'ready');
  assert.deepStrictEqual(s.powerups, []);

  const l = createState();
  l.phase = 'playing';
  l.lives = 1;
  l.balls = [{ x: 100, y: 700, vx: 0, vy: 420 }];
  l.powerups = [{ type: 'wide', x: 700, y: 100 }];
  step(l, 1 / 60);
  assert.strictEqual(l.phase, 'lost');
  assert.deepStrictEqual(l.powerups, []);

  const w = createState();
  w.phase = 'won';
  w.powerups = [{ type: 'wide', x: 700, y: 100 }];
  step(w, 1 / 60);
  assert.deepStrictEqual(w.powerups, []);
});

// --- SPEC 04, paso 4: paleta ancha y pelota lenta ---

const flying = (vx, vy) => ({ x: 400, y: 300, vx, vy });

test('wide: la paleta pasa a 162 px con el mismo centro y a los 10 s vuelve a 108', () => {
  const s = createState();
  s.paddle.x = 300; // centro 354
  applyPowerup(s, 'wide');
  assert.strictEqual(paddleWidth(s), 162);
  near(s.paddle.x + 81, 354);
  updateTimers(s, 9.9);
  assert.strictEqual(paddleWidth(s), 162);
  updateTimers(s, 0.2);
  assert.strictEqual(s.timers.wide, 0);
  assert.strictEqual(paddleWidth(s), 108);
  near(s.paddle.x + 54, 354);
});

test('wide: pegada al borde queda dentro del canvas al cambiar de ancho', () => {
  const s = createState();
  s.paddle.x = 0;
  applyPowerup(s, 'wide');
  assert.strictEqual(s.paddle.x, 0);
  s.paddle.x = 800 - 162;
  updateTimers(s, 11);
  near(s.paddle.x, 665); // centro 719 - 54
  const r = createState();
  r.paddle.x = 800 - 108;
  applyPowerup(r, 'wide');
  near(r.paddle.x, 800 - 162);
  movePaddle(r, 500);
  near(r.paddle.x, 800 - 162);
});

test('slow: baja a 294 px/s en nivel 1, conserva la dirección y vuelve a 420 al expirar', () => {
  const s = createState();
  s.balls = [flying(100, -300)];
  const ang = Math.atan2(100, 300);
  applyPowerup(s, 'slow');
  near(Math.hypot(s.balls[0].vx, s.balls[0].vy), 294, 1e-6);
  near(Math.atan2(s.balls[0].vx, -s.balls[0].vy), ang);
  updateTimers(s, 10.5);
  near(Math.hypot(s.balls[0].vx, s.balls[0].vy), 420, 1e-6);
  near(Math.atan2(s.balls[0].vx, -s.balls[0].vy), ang);
});

test('slow: ignora las pelotas pegadas a la paleta', () => {
  const s = createState();
  applyPowerup(s, 'slow');
  assert.deepStrictEqual([s.balls[0].vx, s.balls[0].vy], [0, 0]);
});

test('tomar dos cápsulas del mismo efecto deja el temporizador en 10, no en 20', () => {
  const s = createState();
  applyPowerup(s, 'wide');
  applyPowerup(s, 'slow');
  updateTimers(s, 4);
  applyPowerup(s, 'wide');
  applyPowerup(s, 'slow');
  assert.strictEqual(s.timers.wide, 10);
  assert.strictEqual(s.timers.slow, 10);
});

test('wide y slow pueden estar activas a la vez, cada una con su tiempo', () => {
  const s = createState();
  applyPowerup(s, 'wide');
  updateTimers(s, 4);
  applyPowerup(s, 'slow');
  updateTimers(s, 7); // wide expira a los 10; slow lleva 7
  assert.strictEqual(s.timers.wide, 0);
  near(s.timers.slow, 3);
  assert.strictEqual(paddleWidth(s), 108);
});

test('slow activa: subir de nivel deja 460 × 0,7 y rebotar en la paleta también', () => {
  const s = createState();
  s.phase = 'playing';
  s.timers.slow = 5;
  s.balls = [flying(0, -294)];
  for (let i = 0; i < 9; i++) s.bricks[i].alive = false;
  const b = s.bricks[9];
  s.balls = [{ x: b.x + b.w / 2, y: b.y + b.h + 6, vx: 0, vy: -294 }];
  step(s, 1 / 60);
  assert.strictEqual(s.level, 2);
  near(Math.hypot(s.balls[0].vx, s.balls[0].vy), 322, 1e-6);

  const p = createState();
  p.phase = 'playing';
  p.level = 2;
  p.timers.slow = 5;
  p.balls = [{ x: p.paddle.x + 54, y: 550, vx: 0, vy: 300 }];
  step(p, 1 / 60);
  assert.ok(p.balls[0].vy < 0);
  near(Math.hypot(p.balls[0].vx, p.balls[0].vy), 322, 1e-6);
});

test('step: los temporizadores bajan en playing y no en paused', () => {
  const s = createState();
  s.phase = 'playing';
  s.balls = [flying(0, -100)];
  s.timers = { wide: 5, slow: 5 };
  step(s, 1 / 60);
  assert.ok(s.timers.wide < 5 && s.timers.slow < 5);
  const p = createState();
  p.phase = 'paused';
  p.timers = { wide: 5, slow: 5 };
  step(p, 1 / 60);
  assert.deepStrictEqual(p.timers, { wide: 5, slow: 5 });
});

test('perder una vida pone los temporizadores en 0 y la paleta vuelve a 108 con su centro', () => {
  const s = createState();
  s.phase = 'playing';
  s.paddle.x = 300;
  applyPowerup(s, 'wide');
  applyPowerup(s, 'slow');
  const center = s.paddle.x + 81;
  s.balls = [{ x: 100, y: 700, vx: 0, vy: 420 }];
  step(s, 1 / 60);
  assert.strictEqual(s.phase, 'ready');
  assert.deepStrictEqual(s.timers, { wide: 0, slow: 0 });
  assert.strictEqual(paddleWidth(s), 108);
  near(s.paddle.x + 54, center);
});

// --- SPEC 04, paso 5: multibola ---

const angleOf = (b) => Math.atan2(b.vx, -b.vy);
const rad = (deg) => (deg * Math.PI) / 180;

test('multi: con una pelota en vuelo quedan 3, las nuevas a ±20° y con la misma velocidad', () => {
  const s = createState();
  s.balls = [{ x: 300, y: 200, vx: 100, vy: -300 }];
  const a0 = angleOf(s.balls[0]);
  const speed = Math.hypot(100, 300);
  applyPowerup(s, 'multi');
  assert.strictEqual(s.balls.length, 3);
  near(angleOf(s.balls[1]), a0 + rad(20), 1e-9);
  near(angleOf(s.balls[2]), a0 - rad(20), 1e-9);
  for (const b of s.balls) {
    near(Math.hypot(b.vx, b.vy), speed, 1e-9);
    assert.strictEqual(b.x, 300);
    assert.strictEqual(b.y, 200);
  }
  assert.deepStrictEqual(s.balls[0], { x: 300, y: 200, vx: 100, vy: -300 }); // la original no cambia
});

test('multi: con 3 pelotas quedan 6 y con 6 no agrega ninguna', () => {
  const s = createState();
  s.balls = [flying(0, -300), flying(50, -300), flying(-50, -300)];
  splitBalls(s);
  assert.strictEqual(s.balls.length, 6);
  splitBalls(s);
  assert.strictEqual(s.balls.length, 6);
});

test('multi: con 5 pelotas agrega solo 1 (la rotada +20°)', () => {
  const s = createState();
  s.balls = [flying(0, -300), flying(0, -300), flying(0, -300), flying(0, -300), flying(0, -300)];
  splitBalls(s);
  assert.strictEqual(s.balls.length, 6);
  near(angleOf(s.balls[5]), rad(20), 1e-9);
});

test('multi: las pelotas pegadas a la paleta no se dividen', () => {
  const s = createState();
  splitBalls(s);
  assert.strictEqual(s.balls.length, 1);
  s.balls = [flying(0, -300), { x: 400, y: 552, vx: 0, vy: 0 }];
  splitBalls(s);
  assert.strictEqual(s.balls.length, 4); // solo se divide la que vuela
});

test('multi: emite el evento powerup', () => {
  const s = createState();
  s.balls = [flying(0, -300)];
  applyPowerup(s, 'multi');
  assert.deepStrictEqual(s.events, [{ type: 'powerup' }]);
});

test('perder una pelota con otras en juego no quita vida; perder la última sí', () => {
  const s = createState();
  s.phase = 'playing';
  s.balls = [{ x: 100, y: 700, vx: 0, vy: 420 }, flying(0, -100)];
  step(s, 1 / 60);
  assert.strictEqual(s.balls.length, 1);
  assert.strictEqual(s.lives, 3);
  assert.strictEqual(s.phase, 'playing');
  s.balls = [{ x: 100, y: 700, vx: 0, vy: 420 }];
  step(s, 1 / 60);
  assert.strictEqual(s.lives, 2);
  assert.strictEqual(s.phase, 'ready');
  assert.strictEqual(s.balls.length, 1);
  assert.deepStrictEqual([s.balls[0].vx, s.balls[0].vy], [0, 0]);
});

test('dos pelotas sobre el mismo ladrillo en el mismo paso lo rompen una vez y el puntaje suma una vez', () => {
  const s = createState();
  s.phase = 'playing';
  const b = s.bricks[44]; // fila 4: 10 puntos
  const ball = () => ({ x: b.x + b.w / 2, y: b.y + b.h + 6, vx: 0, vy: -300 });
  s.balls = [ball(), ball()];
  s.rng = () => 0.99;
  step(s, 1 / 60);
  assert.strictEqual(b.alive, false);
  assert.strictEqual(s.score, 10);
  assert.strictEqual(s.events.filter((e) => e.type === 'break').length, 1);
  assert.strictEqual(s.effects.length, 1);
});

test('subir de nivel reescala todas las pelotas en vuelo', () => {
  const s = createState();
  s.phase = 'playing';
  s.rng = () => 0.99;
  for (let i = 0; i < 9; i++) s.bricks[i].alive = false;
  const b = s.bricks[9];
  s.balls = [
    { x: b.x + b.w / 2, y: b.y + b.h + 6, vx: 0, vy: -420 },
    { x: 100, y: 400, vx: 100, vy: 200 },
  ];
  step(s, 1 / 60);
  assert.strictEqual(s.level, 2);
  for (const ball of s.balls) near(Math.hypot(ball.vx, ball.vy), 460, 1e-6);
});

// --- Spec 05, paso 1: mapas de ladrillos ---

test('el mapa 1 da 50 ladrillos con la grilla de siempre', () => {
  const b = createBricks(0);
  assert.strictEqual(b.length, 50);
  b.forEach((br, i) => {
    const col = i % 10;
    const row = Math.floor(i / 10);
    const { w, h, gap, offsetX, offsetTop } = CONFIG.bricks;
    assert.deepStrictEqual(br, {
      col, row, x: offsetX + col * (w + gap), y: offsetTop + row * (h + gap),
      w, h, alive: true, points: CONFIG.rowPoints[row],
    });
  });
});

test('los mapas 2, 3 y 4 dan 30, 25 y 34 ladrillos', () => {
  assert.deepStrictEqual([1, 2, 3].map((i) => createBricks(i).length), [30, 25, 34]);
});

test('todos los mapas tienen 5 filas de 10 caracteres con solo # y .', () => {
  assert.ok(CONFIG.maps.length >= 4);
  for (const map of CONFIG.maps) {
    assert.strictEqual(map.length, 5);
    for (const row of map) assert.match(row, /^[#.]{10}$/);
  }
});

test('en la pantalla 2 la fila 0 tiene ladrillos solo en las columnas 4 y 5', () => {
  const cols = createBricks(1).filter((b) => b.row === 0).map((b) => b.col);
  assert.deepStrictEqual(cols, [4, 5]);
});

test('los huecos no generan ladrillo y cada ladrillo conserva fila y puntos', () => {
  CONFIG.maps.forEach((map, i) => {
    const bricks = createBricks(i);
    map.forEach((line, row) => {
      [...line].forEach((ch, col) => {
        const b = bricks.find((x) => x.col === col && x.row === row);
        assert.strictEqual(Boolean(b), ch === '#');
        if (b) assert.strictEqual(b.points, CONFIG.rowPoints[row]);
      });
    });
  });
});

// --- Spec 05, paso 2: umbrales de dificultad por porcentaje ---

test('levelForBroken con 30, 25 y 34 ladrillos', () => {
  const tabla = { 30: [6, 12, 21], 25: [5, 10, 18], 34: [7, 14, 24] };
  for (const [total, [n2, n3, n4]] of Object.entries(tabla)) {
    const t = Number(total);
    const casos = [[0, 1], [n2 - 1, 1], [n2, 2], [n3 - 1, 2], [n3, 3], [n4 - 1, 3], [n4, 4], [t, 4]];
    for (const [broken, level] of casos) {
      assert.strictEqual(levelForBroken(broken, t), level, `total=${t} broken=${broken}`);
    }
  }
});

test('en cada mapa los umbrales 2, 3 y 4 son crecientes y menores que el total', () => {
  CONFIG.maps.forEach((_, i) => {
    const total = createBricks(i).length;
    const umbrales = CONFIG.difficulty.slice(1).map((d) => Math.ceil((total * d.minPercent) / 100));
    assert.ok(umbrales[0] > 0 && umbrales[0] < umbrales[1] && umbrales[1] < umbrales[2] && umbrales[2] < total, `mapa ${i + 1}`);
  });
});

test('updateLevel usa el total de ladrillos del mapa actual', () => {
  const s = createState();
  s.phase = 'playing';
  s.bricks = createBricks(2); // ajedrez, 25 ladrillos: nivel 2 con 5 rotos
  s.bricks.slice(0, 4).forEach((b) => { b.alive = false; });
  const b = s.bricks[4];
  s.balls = [{ x: b.x + b.w / 2, y: b.y + b.h + 6, vx: 0, vy: -420 }];
  s.rng = () => 0.99;
  step(s, 1 / 60);
  assert.strictEqual(s.level, 2);
});

// --- Spec 05, paso 3: fase cleared y nextScreen ---

// Estado en 'playing' a un paso de romper el último ladrillo (el [0,4]) de la pantalla 1.
function lastBrickState() {
  const s = playingState(85, 250, 0, -400);
  s.rng = () => 0; // siempre suelta cápsula (tipo 'wide'), para probar que se borran
  s.bricks.forEach((b) => { if (!(b.col === 0 && b.row === 4)) b.alive = false; });
  return s;
}

function clearedState() {
  const s = lastBrickState();
  s.rng = () => 0.99;
  step(s, 1 / 60);
  assert.strictEqual(s.phase, 'cleared');
  return s;
}

test('romper el último ladrillo de la pantalla 1 deja cleared y screen 1', () => {
  const s = clearedState();
  assert.strictEqual(s.screen, 1);
  assert.strictEqual(s.score, 10);
});

test('createState empieza en la pantalla 1', () => {
  assert.strictEqual(createState().screen, 1);
});

test('romper el último ladrillo de la pantalla 4 deja won', () => {
  const s = lastBrickState();
  s.screen = 4;
  step(s, 1 / 60);
  assert.strictEqual(s.phase, 'won');
});

test('nextScreen carga la pantalla 2 en ready y conserva puntaje, vidas y paleta', () => {
  const s = clearedState();
  s.lives = 2;
  s.level = 3;
  const { score } = s;
  const paddleX = s.paddle.x;
  nextScreen(s);
  assert.strictEqual(s.screen, 2);
  assert.strictEqual(s.phase, 'ready');
  assert.strictEqual(s.bricks.length, 30);
  assert.ok(s.bricks.every((b) => b.alive));
  assert.strictEqual(s.level, 1);
  assert.deepStrictEqual(s.effects, []);
  assert.strictEqual(s.score, score);
  assert.strictEqual(s.lives, 2);
  assert.strictEqual(s.paddle.x, paddleX);
  assert.deepStrictEqual(s.balls, [{ x: paddleX + 54, y: 552, vx: 0, vy: 0 }]);
});

test('nextScreen avanza por las 4 pantallas con 30, 25 y 34 ladrillos', () => {
  const s = clearedState();
  const totales = [];
  for (let i = 0; i < 3; i++) {
    nextScreen(s);
    totales.push(s.bricks.length);
    s.phase = 'cleared';
  }
  assert.deepStrictEqual(totales, [30, 25, 34]);
  assert.strictEqual(s.screen, 4);
});

test('nextScreen no hace nada fuera de cleared', () => {
  for (const phase of ['start', 'ready', 'playing', 'paused', 'won', 'lost']) {
    const s = createState();
    s.phase = phase;
    nextScreen(s);
    assert.strictEqual(s.phase, phase);
    assert.strictEqual(s.screen, 1);
    assert.strictEqual(s.bricks.length, 50);
  }
});

test('launch no actúa en cleared', () => {
  const s = clearedState();
  launch(s);
  assert.strictEqual(s.phase, 'cleared');
});

test('en cleared los efectos envejecen y no hay eventos', () => {
  const s = clearedState();
  assert.strictEqual(s.effects.length, 1);
  const before = s.effects[0].age;
  step(s, 1 / 60);
  assert.ok(s.effects[0].age > before);
  assert.deepStrictEqual(s.events, []);
});

test('restart vuelve a la pantalla 1 con 50 ladrillos', () => {
  const s = clearedState();
  nextScreen(s);
  const r = restart();
  assert.strictEqual(r.screen, 1);
  assert.strictEqual(r.bricks.length, 50);
});

test('nextScreen con 3 pelotas deja una sola pegada a la paleta', () => {
  const s = clearedState();
  s.balls = [
    { x: 100, y: 100, vx: 10, vy: -10 },
    { x: 200, y: 100, vx: 10, vy: -10 },
    { x: 300, y: 100, vx: 10, vy: -10 },
  ];
  nextScreen(s);
  assert.strictEqual(s.balls.length, 1);
  assert.deepStrictEqual(s.balls[0], { x: s.paddle.x + 54, y: 552, vx: 0, vy: 0 });
});

test('nextScreen apaga los temporizadores y devuelve la paleta a 108 px con su centro', () => {
  const s = clearedState();
  s.timers = { wide: 5, slow: 3 };
  s.paddle.x = 300; // centro con paleta ancha: 300 + 81 = 381
  nextScreen(s);
  assert.deepStrictEqual(s.timers, { wide: 0, slow: 0 });
  assert.strictEqual(paddleWidth(s), 108);
  assert.strictEqual(s.paddle.x + 54, 381);
});

test('nextScreen borra las cápsulas', () => {
  const s = clearedState();
  s.powerups = [{ type: 'wide', x: 100, y: 100 }]; // por ejemplo, agregada a mano
  nextScreen(s);
  assert.deepStrictEqual(s.powerups, []);
});

test('al entrar en cleared se borran las cápsulas, aunque el último ladrillo soltara una', () => {
  const s = lastBrickState(); // rng = () => 0: el ladrillo suelta cápsula
  s.powerups = [{ type: 'slow', x: 10, y: 10 }];
  step(s, 1 / 60);
  assert.strictEqual(s.phase, 'cleared');
  assert.deepStrictEqual(s.powerups, []);
});

test('en cleared los temporizadores no bajan y las cápsulas siguen borradas', () => {
  const s = clearedState();
  s.timers = { wide: 5, slow: 3 };
  s.powerups = [{ type: 'wide', x: 10, y: 10 }];
  step(s, 1 / 60);
  assert.deepStrictEqual(s.timers, { wide: 5, slow: 3 });
  assert.deepStrictEqual(s.powerups, []);
});

test('una vida extra atrapada en el mismo paso que el último ladrillo cuenta', () => {
  const s = lastBrickState();
  s.rng = () => 0.99;
  s.lives = 2;
  // cápsula de vida justo sobre la paleta
  s.powerups = [{ type: 'life', x: s.paddle.x + 10, y: CONFIG.paddle.y - 5 }];
  step(s, 1 / 60);
  assert.strictEqual(s.phase, 'cleared');
  assert.strictEqual(s.lives, 3);
});

test('resetPowerups deja el estado de power-ups limpio', () => {
  const s = createState();
  s.timers = { wide: 4, slow: 4 };
  s.powerups = [{ type: 'slow', x: 1, y: 1 }];
  s.balls.push({ x: 1, y: 1, vx: 1, vy: 1 });
  resetPowerups(s);
  assert.strictEqual(s.balls.length, 1);
  assert.deepStrictEqual(s.powerups, []);
  assert.deepStrictEqual(s.timers, { wide: 0, slow: 0 });
});

console.log(`\n${passed} pruebas pasaron`);

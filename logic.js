// logic.js — constantes, estado y reglas puras (sin DOM).
// Se carga como script clásico en el navegador y con require() en Node.
//
// Convenciones: origen arriba a la izquierda, Y crece hacia abajo,
// unidades en píxeles del canvas (800x600) y segundos, velocidades en px/s.

const CONFIG = {
  width: 800, height: 600,
  paddle: { w: 108, h: 28, y: 560, speed: 600 }, // sprite de 54×14 a escala 2×
  ball: { r: 8, speed: 420, launchAngleDeg: 15, maxBounceDeg: 60 },
  // Ladrillo de 64×32 (sprite de 32×16 a escala 2×). 10×64 + 9×6 = 694 px, centrados: (800 − 694) / 2 = 53.
  bricks: { cols: 10, rows: 5, w: 64, h: 32, gap: 6, offsetX: 53, offsetTop: 60 },
  rowPoints: [50, 40, 30, 20, 10], // fila 0 (arriba) a fila 4
  // Mapas de ladrillos: 5 filas de 10 caracteres. `#` es un ladrillo y `.` un hueco.
  maps: [
    [ // pantalla 1: rectángulo, 50 ladrillos
      '##########',
      '##########',
      '##########',
      '##########',
      '##########',
    ],
    [ // pantalla 2: pirámide, 30 ladrillos
      '....##....',
      '...####...',
      '..######..',
      '.########.',
      '##########',
    ],
    [ // pantalla 3: tablero de ajedrez, 25 ladrillos
      '#.#.#.#.#.',
      '.#.#.#.#.#',
      '#.#.#.#.#.',
      '.#.#.#.#.#',
      '#.#.#.#.#.',
    ],
    [ // pantalla 4: columnas con canales abiertos abajo, 34 ladrillos
      '##########',
      '#.##..##.#',
      '#.##..##.#',
      '#.##..##.#',
      '#.##..##.#',
    ],
  ],
  // Efecto de destrucción de un ladrillo: recorre `frames` cuadros de la hoja en `duration` s.
  effects: { duration: 0.4, frames: 6 },
  // Niveles de dificultad. `minPercent` es el porcentaje de ladrillos rotos del mapa desde el cual rige el nivel.
  difficulty: [
    { minPercent: 0, speed: 420, multiplier: 1 }, // nivel 1 (igual que SPEC 01)
    { minPercent: 20, speed: 460, multiplier: 1.5 }, // nivel 2
    { minPercent: 40, speed: 500, multiplier: 2 }, // nivel 3
    { minPercent: 70, speed: 540, multiplier: 3 }, // nivel 4
  ],
  // Power-ups: cápsulas que caen de los ladrillos rotos.
  powerups: {
    dropChance: 0.15, // probabilidad de soltar una cápsula al romper un ladrillo
    fallSpeed: 150, // px/s
    w: 48, h: 22, // tamaño de la cápsula en px
    duration: 10, // s que dura un efecto temporal (ancha, lenta)
    wideWidth: 162, // ancho de la paleta con el efecto ancha (px); sin efecto rige CONFIG.paddle.w
    slowFactor: 0.7, // multiplicador de la velocidad de la pelota con el efecto lenta
    maxLives: 5, // tope de vidas con vida extra
    maxBalls: 6, // tope de pelotas con multibola
    splitAngleDeg: 20, // ángulo que se separan las pelotas nuevas de la original
    // Orden y pesos del sorteo de tipo (suman 100).
    types: [
      { type: 'wide', weight: 30, letter: 'A', color: '#4aa8ff' },
      { type: 'multi', weight: 30, letter: 'M', color: '#ffd23f' },
      { type: 'slow', weight: 30, letter: 'L', color: '#4ade80' },
      { type: 'life', weight: 10, letter: 'V', color: '#ff4545' },
    ],
  },
  lives: 3,
  maxDt: 1 / 30, // tope del paso de tiempo para evitar que la pelota atraviese ladrillos
};

function createBricks(mapIndex = 0) {
  const { cols, rows, w, h, gap, offsetX, offsetTop } = CONFIG.bricks;
  const map = CONFIG.maps[mapIndex];
  const bricks = [];
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      if (map[row][col] !== '#') continue;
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
    phase: 'start', // 'start' | 'ready' | 'playing' | 'paused' | 'cleared' | 'won' | 'lost'
    screen: 1, // pantalla (mapa) actual, 1 a CONFIG.maps.length; sube con nextScreen
    score: 0,
    lives: CONFIG.lives,
    paddle: { x: paddleX },
    balls: [ // siempre hay al menos una
      {
        x: paddleX + CONFIG.paddle.w / 2,
        y: CONFIG.paddle.y - CONFIG.ball.r,
        vx: 0,
        vy: 0,
      },
    ],
    bricks: createBricks(0),
    effects: [], // efectos de destrucción en curso: { row, x, y, age }
    level: 1, // nivel de dificultad (1 a 4), derivado de los ladrillos rotos; nunca baja
    events: [], // eventos del último paso: { type: 'bounce' | 'break' | 'levelup' }
    powerups: [], // cápsulas en caída: { type, x, y } (x, y: esquina superior izquierda)
    timers: { wide: 0, slow: 0 }, // s restantes de cada efecto temporal; 0 = inactivo
    rng: Math.random, // fuente de azar; las pruebas la reemplazan por una secuencia fija
  };
}

// Nivel de dificultad (1 a 4) para una cantidad de ladrillos rotos de un mapa de `total`.
// El umbral es ceil(total × minPercent / 100), con aritmética entera.
function levelForBroken(broken, total) {
  let level = 1;
  CONFIG.difficulty.forEach((d, i) => {
    if (broken >= Math.ceil((total * d.minPercent) / 100)) level = i + 1;
  });
  return level;
}

// Velocidad total de la pelota (px/s) en el nivel actual.
function levelSpeed(state) {
  return CONFIG.difficulty[state.level - 1].speed;
}

// Ancho actual de la paleta: ancho con el efecto 'wide', normal si no.
function paddleWidth(state) {
  return state.timers.wide > 0 ? CONFIG.powerups.wideWidth : CONFIG.paddle.w;
}

// Velocidad total de la pelota: la del nivel, por slowFactor con el efecto 'slow'.
function ballSpeed(state) {
  const speed = levelSpeed(state);
  return state.timers.slow > 0 ? speed * CONFIG.powerups.slowFactor : speed;
}

// Multiplicador de puntaje en el nivel actual.
function levelMultiplier(state) {
  return CONFIG.difficulty[state.level - 1].multiplier;
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

// Desplaza la paleta dx píxeles (positivo = derecha) y la deja dentro del canvas.
function movePaddle(state, dx) {
  state.paddle.x = clamp(state.paddle.x + dx, 0, CONFIG.width - paddleWidth(state));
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
function bounceWalls(state, ball) {
  const r = CONFIG.ball.r;
  let bounced = false;
  if (ball.x - r < 0) {
    ball.x = r;
    if (ball.vx < 0) bounced = true;
    ball.vx = Math.abs(ball.vx);
  } else if (ball.x + r > CONFIG.width) {
    ball.x = CONFIG.width - r;
    if (ball.vx > 0) bounced = true;
    ball.vx = -Math.abs(ball.vx);
  }
  if (ball.y - r < 0) {
    ball.y = r;
    if (ball.vy < 0) bounced = true;
    ball.vy = Math.abs(ball.vy);
  }
  // Un solo evento por llamada, aunque toque dos paredes (esquina).
  // Solo cuenta si la pelota iba hacia la pared: si ya se alejaba, no suena.
  if (bounced) state.events.push({ type: 'bounce' });
}

// La pelota se pierde cuando pasó por completo el borde inferior del canvas.
function isBallLost(ball) {
  return ball.y - CONFIG.ball.r > CONFIG.height;
}

// ¿La pelota (círculo) toca el ladrillo (rectángulo)?
function ballTouchesBrick(ball, brick) {
  const cx = clamp(ball.x, brick.x, brick.x + brick.w);
  const cy = clamp(ball.y, brick.y, brick.y + brick.h);
  const dx = ball.x - cx;
  const dy = ball.y - cy;
  return dx * dx + dy * dy < CONFIG.ball.r * CONFIG.ball.r;
}

// Colisión pelota-ladrillo. Resuelve UN solo ladrillo por paso (el primero que
// toque, en orden de la grilla). El ladrillo desaparece, suma los puntos de su
// fila (por el multiplicador del nivel vigente) y la pelota rebota invirtiendo
// la componente de menor penetración. Si el nivel sube, ver updateLevel.
// Devuelve el ladrillo roto, o null si no hubo choque.
function collideBricks(state, ball) {
  const r = CONFIG.ball.r;
  const brick = state.bricks.find((b) => b.alive && ballTouchesBrick(ball, b));
  if (!brick) return null;

  brick.alive = false;
  state.score += brick.points * levelMultiplier(state);

  // Penetración en cada eje: cuánto se metió la pelota (como caja) en el ladrillo.
  const fromLeft = ball.x + r - brick.x;
  const fromRight = brick.x + brick.w - (ball.x - r);
  const fromTop = ball.y + r - brick.y;
  const fromBottom = brick.y + brick.h - (ball.y - r);
  const overlapX = Math.min(fromLeft, fromRight);
  const overlapY = Math.min(fromTop, fromBottom);

  if (overlapX < overlapY) {
    // Choque lateral: la pelota sale por el lado en el que estaba su centro.
    if (fromLeft < fromRight) {
      ball.x = brick.x - r;
      ball.vx = -Math.abs(ball.vx);
    } else {
      ball.x = brick.x + brick.w + r;
      ball.vx = Math.abs(ball.vx);
    }
  } else if (fromTop < fromBottom) {
    ball.y = brick.y - r;
    ball.vy = -Math.abs(ball.vy);
  } else {
    ball.y = brick.y + brick.h + r;
    ball.vy = Math.abs(ball.vy);
  }
  state.events.push({ type: 'break' }); // suena la rotura, no el rebote
  updateLevel(state);
  return brick;
}

// Recalcula el nivel según los ladrillos rotos. Si sube, reescala la velocidad
// de la pelota en vuelo a la del nuevo nivel (misma dirección) y emite 'levelup'.
// El nivel nunca baja.
function updateLevel(state) {
  const broken = state.bricks.filter((b) => !b.alive).length;
  const level = levelForBroken(broken, state.bricks.length);
  if (level <= state.level) return;
  state.level = level;
  for (const ball of state.balls) {
    const current = Math.hypot(ball.vx, ball.vy);
    if (current > 0) {
      const k = ballSpeed(state) / current;
      ball.vx *= k;
      ball.vy *= k;
    }
  }
  state.events.push({ type: 'levelup' });
}

// Tipo de cápsula para r en [0, 1), según los pesos acumulados en el orden de
// CONFIG.powerups.types (30/30/30/10: ancha, multibola, lenta, vida extra).
function pickType(r) {
  const types = CONFIG.powerups.types;
  const total = types.reduce((sum, t) => sum + t.weight, 0);
  let acc = 0;
  for (const t of types) {
    acc += t.weight;
    if (r * total < acc) return t.type;
  }
  return types[types.length - 1].type;
}

// Sorteo al romper un ladrillo. Orden fijo de llamadas a state.rng(): primero
// si cae (< dropChance) y, solo si cae, otra para el tipo. La cápsula nace
// centrada en el ladrillo. Devuelve la cápsula o null.
function rollDrop(state, brick) {
  const { dropChance, w, h } = CONFIG.powerups;
  if (!(state.rng() < dropChance)) return null;
  const capsule = {
    type: pickType(state.rng()),
    x: brick.x + brick.w / 2 - w / 2,
    y: brick.y + brick.h / 2 - h / 2,
  };
  state.powerups.push(capsule);
  return capsule;
}

// Cambia el ancho de la paleta (por un cambio de timers.wide) conservando su centro
// y dejándola dentro del canvas. `oldW` es el ancho antes del cambio.
function resizePaddle(state, oldW) {
  const w = paddleWidth(state);
  const center = state.paddle.x + oldW / 2;
  state.paddle.x = clamp(center - w / 2, 0, CONFIG.width - w);
}

// Reescala las pelotas en vuelo a ballSpeed(state), con su misma dirección.
// Las pegadas a la paleta (velocidad 0) se ignoran.
function rescaleBalls(state) {
  for (const ball of state.balls) {
    const current = Math.hypot(ball.vx, ball.vy);
    if (current > 0) {
      const k = ballSpeed(state) / current;
      ball.vx *= k;
      ball.vy *= k;
    }
  }
}

// Multibola: por cada pelota en vuelo (la lista tal como estaba) agrega dos copias
// con la dirección girada +splitAngleDeg y −splitAngleDeg, misma posición y misma
// velocidad total. Se detiene al llegar a maxBalls. Las pegadas a la paleta no se dividen.
function splitBalls(state) {
  const { splitAngleDeg, maxBalls } = CONFIG.powerups;
  const delta = (splitAngleDeg * Math.PI) / 180;
  for (const ball of [...state.balls]) {
    const speed = Math.hypot(ball.vx, ball.vy);
    if (speed === 0) continue;
    const angle = Math.atan2(ball.vx, -ball.vy); // desde la vertical, positivo a la derecha
    for (const a of [angle + delta, angle - delta]) {
      if (state.balls.length >= maxBalls) return;
      state.balls.push({ x: ball.x, y: ball.y, vx: speed * Math.sin(a), vy: -speed * Math.cos(a) });
    }
  }
}

// Aplica el efecto de una cápsula atrapada y emite el evento 'powerup'.
function applyPowerup(state, type) {
  if (type === 'wide') {
    const oldW = paddleWidth(state);
    state.timers.wide = CONFIG.powerups.duration; // repetir reinicia, no suma
    resizePaddle(state, oldW);
  } else if (type === 'slow') {
    state.timers.slow = CONFIG.powerups.duration;
    rescaleBalls(state);
  } else if (type === 'multi') {
    splitBalls(state);
  } else if (type === 'life') {
    state.lives = Math.min(CONFIG.powerups.maxLives, state.lives + 1);
  }
  state.events.push({ type: 'powerup' });
}

// Resta dt a cada temporizador activo (mínimo 0). Al expirar 'wide' la paleta
// vuelve a su ancho normal (con su centro) y al expirar 'slow' las pelotas
// vuelven a la velocidad del nivel.
function updateTimers(state, dt) {
  const t = state.timers;
  if (t.wide > 0) {
    t.wide = Math.max(0, t.wide - dt);
    if (t.wide === 0) resizePaddle(state, CONFIG.powerups.wideWidth);
  }
  if (t.slow > 0) {
    t.slow = Math.max(0, t.slow - dt);
    if (t.slow === 0) rescaleBalls(state);
  }
}

// Mueve las cápsulas, atrapa las que tocan la paleta y elimina las que pasaron
// el borde inferior.
function updatePowerups(state, dt) {
  const { fallSpeed, w, h } = CONFIG.powerups;
  const pad = { x: state.paddle.x, y: CONFIG.paddle.y, w: paddleWidth(state), h: CONFIG.paddle.h };
  state.powerups = state.powerups.filter((p) => {
    p.y += fallSpeed * dt;
    const caught = p.x < pad.x + pad.w && p.x + w > pad.x && p.y < pad.y + pad.h && p.y + h > pad.y;
    if (caught) {
      applyPowerup(state, p.type);
      return false;
    }
    return p.y <= CONFIG.height;
  });
}

// Pantalla completa: no queda ningún ladrillo vivo.
function hasClearedScreen(state) {
  return state.bricks.every((b) => !b.alive);
}

// Efecto de destrucción de un ladrillo roto: queda en su posición, con edad 0.
// No guarda tamaño: se dibuja del mismo tamaño que el ladrillo.
function createBrickEffect(brick) {
  return { row: brick.row, x: brick.x, y: brick.y, age: 0 };
}

// Envejece los efectos dt segundos y elimina los terminados (age >= duration).
function updateEffects(state, dt) {
  for (const effect of state.effects) effect.age += dt;
  state.effects = state.effects.filter((e) => e.age < CONFIG.effects.duration);
}

// Cuadro de la animación (0 a frames - 1) según la edad del efecto.
function effectFrame(effect) {
  const { duration, frames } = CONFIG.effects;
  return Math.min(frames - 1, Math.floor((effect.age / duration) * frames));
}

// Pega la pelota al centro de la paleta, quieta (fases start y ready).
function attachBall(state) {
  const ball = state.balls[0];
  ball.x = state.paddle.x + paddleWidth(state) / 2;
  ball.y = CONFIG.paddle.y - CONFIG.ball.r;
  ball.vx = 0;
  ball.vy = 0;
}

// Rebote de la pelota en la paleta. Solo cuenta si la pelota baja y su centro
// sigue por encima de la mitad de la paleta (si no, ya pasó de largo).
function collidePaddle(state, ball) {
  const { h, y } = CONFIG.paddle;
  const w = paddleWidth(state);
  const rect = { x: state.paddle.x, y, w, h };
  if (ball.vy <= 0 || ball.y > y + h / 2 || !ballTouchesBrick(ball, rect)) return false;
  ball.y = y - CONFIG.ball.r;
  const v = bounceVelocity(ball.x, state.paddle.x + w / 2, w, ballSpeed(state));
  ball.vx = v.vx;
  ball.vy = v.vy;
  state.events.push({ type: 'bounce' });
  return true;
}

// Limpia los power-ups: borra cápsulas y temporizadores, devuelve la paleta a su
// ancho normal (conservando su centro) y deja una sola pelota pegada a la paleta.
// La usan la pérdida de una vida y el cambio de pantalla.
function resetPowerups(state) {
  const oldW = paddleWidth(state);
  state.powerups = [];
  state.timers = { wide: 0, slow: 0 };
  resizePaddle(state, oldW);
  state.balls = [{ x: 0, y: 0, vx: 0, vy: 0 }];
  attachBall(state);
}

// Carga la pantalla siguiente (solo en fase 'cleared'): mapa nuevo, nivel 1, sin
// efectos ni power-ups y la pelota pegada a la paleta. Conserva puntaje, vidas y
// el centro de la paleta.
function nextScreen(state) {
  if (state.phase !== 'cleared') return;
  state.screen += 1;
  state.bricks = createBricks(state.screen - 1);
  state.effects = [];
  state.level = 1;
  resetPowerups(state);
  state.phase = 'ready';
}

// Acción de Espacio o clic: start -> ready, y ready -> playing (lanza la pelota
// hacia arriba, launchAngleDeg a la derecha de la vertical). Otras fases: nada.
function launch(state) {
  if (state.phase === 'start') {
    state.phase = 'ready';
  } else if (state.phase === 'ready') {
    const angle = (CONFIG.ball.launchAngleDeg * Math.PI) / 180;
    const speed = ballSpeed(state);
    for (const ball of state.balls) {
      ball.vx = speed * Math.sin(angle);
      ball.vy = -speed * Math.cos(angle);
    }
    state.phase = 'playing';
  }
}

// Partida nueva (pantalla 1, puntaje 0, 3 vidas, 50 ladrillos) lista para lanzar.
function restart() {
  const state = createState();
  state.phase = 'ready';
  return state;
}

// Avanza la simulación dt segundos. Solo se mueve la pelota en 'playing';
// en 'start' y 'ready' la pelota acompaña a la paleta; en el resto no pasa nada.
// Los efectos de destrucción envejecen en 'ready', 'playing', 'cleared', 'won' y 'lost',
// y quedan congelados en 'paused'.
function step(state, dt) {
  state.events = []; // game.js lee los eventos de este paso después de llamar a step
  const t = Math.min(dt, CONFIG.maxDt);
  if (state.phase === 'start') {
    attachBall(state);
    return;
  }
  if (state.phase === 'paused') return;

  // Primero se envejecen los efectos existentes: uno nuevo nace con edad 0 y
  // se ve su primer cuadro completo.
  updateEffects(state, t);
  if (state.phase === 'ready') {
    attachBall(state);
    return;
  }
  if (state.phase === 'cleared' || state.phase === 'won' || state.phase === 'lost') state.powerups = [];
  if (state.phase !== 'playing') return;

  updateTimers(state, t);
  for (const ball of state.balls) {
    ball.x += ball.vx * t;
    ball.y += ball.vy * t;

    bounceWalls(state, ball);
    collidePaddle(state, ball);
    const broken = collideBricks(state, ball);
    if (broken) {
      state.effects.push(createBrickEffect(broken));
      rollDrop(state, broken);
    }
  }
  updatePowerups(state, t);
  state.balls = state.balls.filter((b) => !isBallLost(b));

  if (hasClearedScreen(state)) {
    state.phase = state.screen < CONFIG.maps.length ? 'cleared' : 'won';
    state.powerups = [];
  } else if (state.balls.length === 0) {
    state.lives -= 1;
    if (state.lives > 0) {
      state.phase = 'ready';
      resetPowerups(state);
    } else {
      state.phase = 'lost';
      state.powerups = [];
    }
  }
}

// Récord guardado: el valor crudo de localStorage es un entero en texto.
// Si falta, no es texto o no es un entero válido, el récord es 0.
function parseHighScore(raw) {
  if (typeof raw !== 'string' || !/^\d+$/.test(raw)) return 0;
  const value = Number(raw);
  return Number.isSafeInteger(value) ? value : 0;
}

// El récord solo sube: devuelve el mayor entre el récord actual y el puntaje.
function updateHighScore(current, score) {
  return score > current ? score : current;
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    CONFIG, createState, movePaddle, bounceVelocity, bounceWalls, isBallLost,
    ballTouchesBrick, collideBricks, createBricks, hasClearedScreen, nextScreen, resetPowerups, attachBall, collidePaddle,
    launch, restart, step, parseHighScore, updateHighScore,
    createBrickEffect, updateEffects, effectFrame,
    levelForBroken, levelSpeed, levelMultiplier, paddleWidth, ballSpeed,
    pickType, rollDrop, updatePowerups, applyPowerup, updateTimers, splitBalls,
  };
}

# SPEC 01 — MVP jugable de Brick Bounce

> **Status:** Implementado
> **Depends on:** Ninguna
> **Date:** 2026-12-14
> **Objective:** Construir "Brick Bounce", un juego original de romper ladrillos con un nivel, 3 vidas, puntaje y récord, jugable en el navegador con HTML, CSS y JavaScript sin dependencias.

---

## Por qué existe esta spec

El repo no tiene código. Esta spec define el primer juego completo y jugable, y fija las convenciones (estructura de archivos, estados, unidades) que van a usar las specs siguientes.

El género es el de romper ladrillos. Por la restricción del `CLAUDE.md`, el juego es original: no usa el nombre, los niveles, el arte ni la estética de Arkanoid.

## Alcance

**Dentro:**

- Un único nivel con una grilla fija de 10 columnas × 5 filas (50 ladrillos de 1 golpe, 5 colores).
- Paleta controlada con teclado (flechas o A/D) y con mouse.
- Una pelota con velocidad constante y rebote en la paleta según el punto de impacto.
- 3 vidas, puntaje por ladrillo según la fila, y detección de victoria y derrota.
- Pantalla de inicio, pausa con la tecla `P`, pantallas de victoria y de derrota, y reinicio.
- Récord de puntaje guardado en `localStorage`, con respaldo en memoria si no está disponible.
- Lógica pura separada en `logic.js` y probada con un script de Node sin librerías.

**Fuera de alcance (para otras specs):**

- Power-ups (paleta larga, multibola, láser).
- Varios niveles y ladrillos de 2 o más golpes.
- Sonido y música.
- Control táctil y diseño para celular.
- Tabla de récords con varios puntajes o nombres de jugador.
- Cualquier dependencia, bundler o servidor (el juego se abre con doble clic en `index.html`).

## Modelo de datos

Convenciones:

- Origen de coordenadas arriba a la izquierda. El eje Y crece hacia abajo.
- Unidades en píxeles del canvas (800×600) y segundos. Las velocidades están en px/s.
- El ángulo se mide desde la vertical. `0` es recto hacia arriba y el signo positivo es hacia la derecha.

```js
// logic.js — constantes
const CONFIG = {
  width: 800, height: 600,
  paddle: { w: 100, h: 14, y: 560, speed: 600 },
  ball: { r: 8, speed: 420, launchAngleDeg: 15, maxBounceDeg: 60 },
  bricks: { cols: 10, rows: 5, w: 70, h: 22, gap: 6, offsetX: 23, offsetTop: 60 },
  rowPoints: [50, 40, 30, 20, 10], // fila 0 (arriba) a fila 4
  lives: 3,
  maxDt: 1 / 30, // tope del paso de tiempo para evitar que la pelota atraviese ladrillos
};

// logic.js — estado de una partida
const state = {
  phase: 'start',    // 'start' | 'ready' | 'playing' | 'paused' | 'won' | 'lost'
  score: 0,
  lives: 3,
  paddle: { x: 350 },                   // x del borde izquierdo
  ball: { x: 400, y: 552, vx: 0, vy: 0 },
  bricks: [/* { col, row, x, y, w, h, alive, points } */],
};
```

Persistencia:

- Clave de `localStorage`: `brickbounce:highscore:v1`.
- Valor: el puntaje máximo como entero en texto. Si falta o es inválido, el récord es `0`.

Archivos que aparecen:

| Archivo                | Contenido                                                                                      |
| ---------------------- | ---------------------------------------------------------------------------------------------- |
| `index.html`           | Página con el `<canvas id="game">`. Carga `logic.js` y luego `game.js` como scripts clásicos.  |
| `style.css`            | Fondo, centrado del canvas y tipografía del HUD.                                               |
| `logic.js`             | Constantes, estado y reglas puras, sin DOM. Exporta con `module.exports` si existe (para Node). |
| `game.js`              | Canvas, eventos de teclado y mouse, bucle de animación y `localStorage`.                        |
| `tests/logic.test.js`  | Pruebas con `node:assert`. Se ejecuta con `node tests/logic.test.js`.                           |

## Reglas del juego

- **Fases:** `start` → (Espacio o clic) → `ready` → (Espacio o clic) → `playing`. `P` alterna `playing` y `paused`.
- **Ready:** la pelota está pegada al centro de la paleta y la acompaña. Al lanzar sale hacia arriba, `15°` a la derecha, a `420 px/s`.
- **Rebote en paredes:** izquierda, derecha y techo invierten la componente correspondiente.
- **Rebote en paleta:** el ángulo es `((x_pelota − centro_paleta) / (w_paleta / 2)) × 60°`, limitado a ±60°. La velocidad total se mantiene en `420 px/s`.
- **Ladrillo:** al chocar, desaparece, suma los puntos de su fila e invierte la componente de la pelota con menor penetración. Se resuelve un solo ladrillo por paso.
- **Pelota perdida:** si pasa el borde inferior, se resta una vida. Con vidas restantes vuelve a `ready`. Sin vidas, pasa a `lost`.
- **Victoria:** cuando no queda ningún ladrillo vivo, pasa a `won`.
- **Récord:** al entrar en `won` o `lost`, si `score` supera el récord guardado, se actualiza.
- **Reinicio:** en `won` o `lost`, Espacio o Enter vuelve a `ready` con un estado nuevo (puntaje 0, 3 vidas, 50 ladrillos).
- **Paleta:** con teclado se mueve a `600 px/s`. Con mouse, su centro sigue la posición X del cursor (corregida por la escala del canvas). Siempre queda dentro del canvas.

## Plan de implementación

1. Crear `index.html`, `style.css`, `logic.js` y `game.js` vacíos con el esqueleto: canvas de 800×600 centrado y título "Brick Bounce". Prueba manual: abrir `index.html`, ver el canvas y ninguna línea roja en la consola.
2. En `logic.js`, definir `CONFIG` y `createState()` que arma los 50 ladrillos con sus puntos. Crear `tests/logic.test.js` con la primera prueba (cantidad de ladrillos, puntos por fila, posición del primero y del último). Ejecutar `node tests/logic.test.js`.
3. En `logic.js`, agregar `movePaddle(state, dx)` con límites y `bounceVelocity(ballX, paddleCenter, paddleW, speed)` para el rebote por punto de impacto. Agregar sus pruebas.
4. En `logic.js`, agregar el rebote contra paredes y techo, y la detección de pelota perdida. Agregar sus pruebas.
5. En `logic.js`, agregar la colisión pelota-ladrillo (menor penetración, un ladrillo por paso), el puntaje y la detección de victoria. Agregar sus pruebas.
6. En `logic.js`, agregar `step(state, dt)` que une paleta, pelota, paredes y ladrillos, aplica `maxDt` y gestiona vidas y fases (`playing`, `ready`, `won`, `lost`), más `launch(state)` y `restart()`. Agregar pruebas de transiciones de fase.
7. En `game.js`, dibujar el estado estático en el canvas (fondo, 5 filas de colores, paleta y pelota). Prueba manual: se ve el nivel completo.
8. En `game.js`, agregar el bucle con `requestAnimationFrame`, el teclado (flechas, A/D, Espacio) y el mouse (movimiento y clic). Prueba manual: se puede lanzar, rebotar y romper ladrillos.
9. En `game.js`, agregar el HUD (puntaje, vidas, récord), la pantalla de inicio, la pausa con `P` y las pantallas de victoria y derrota con reinicio. Prueba manual: recorrer todas las fases.
10. En `logic.js`, agregar `parseHighScore(raw)` y `updateHighScore(current, score)` con pruebas. En `game.js`, conectarlas a `localStorage` con respaldo en memoria si el acceso lanza error. Prueba manual: recargar y ver el récord.

## Criterios de aceptación

- [ ] Abrir `index.html` con doble clic muestra el juego sin errores en la consola.
- [ ] El repo no contiene `package.json`, `node_modules` ni referencias a librerías externas o CDN.
- [ ] `node tests/logic.test.js` termina con código de salida 0.
- [ ] La grilla inicial tiene exactamente 50 ladrillos en 10 columnas y 5 filas.
- [ ] Antes de jugar se ve la pantalla de inicio. Espacio o clic pasa a "listo para lanzar".
- [ ] En `ready`, la pelota acompaña a la paleta. Espacio o clic la lanza hacia arriba y a la derecha.
- [ ] Las flechas, `A`/`D` y el mouse mueven la paleta, y esta nunca sale del canvas.
- [ ] La pelota rebota en paredes, techo y paleta, y su velocidad total se mantiene en 420 px/s.
- [ ] Un rebote en el centro de la paleta sale casi vertical. Uno en el borde sale a 60° de la vertical.
- [ ] Romper un ladrillo de la fila superior suma 50 puntos y uno de la fila inferior suma 10.
- [ ] Un ladrillo roto desaparece y no vuelve a colisionar.
- [ ] Perder la pelota resta una vida y vuelve a `ready`. La tercera pérdida muestra la pantalla de derrota.
- [ ] Romper los 50 ladrillos muestra la pantalla de victoria.
- [ ] `P` pausa y reanuda. En pausa nada se mueve y se ve un indicador.
- [ ] En victoria o derrota, Espacio o Enter reinicia con puntaje 0, 3 vidas y 50 ladrillos.
- [ ] Un puntaje mayor al récord se guarda en `brickbounce:highscore:v1` y se ve tras recargar.
- [ ] Con `localStorage` bloqueado, el juego funciona y el récord vive solo en memoria.

## Decisiones tomadas y descartadas

- **Sí:** juego original llamado "Brick Bounce". Respeta la restricción del `CLAUDE.md` sobre no copiar Arkanoid.
- **No:** cambiar el `CLAUDE.md` para permitir una recreación de Arkanoid.
- **Sí:** `<canvas>` con scripts clásicos (`index.html`, `style.css`, `logic.js`, `game.js`). Abre con doble clic y se anima con facilidad.
- **No:** módulos ES. `file://` los bloquea y obligaría a levantar un servidor.
- **No:** DOM sin canvas. Es peor para animación y colisiones.
- **Sí:** `logic.js` dual (navegador y Node) y pruebas con `node:assert`. Permite verificar física y reglas sin librerías.
- **No:** framework de tests. Rompería la regla de cero dependencias.
- **Sí:** teclado y mouse. Cubre escritorio sin trabajo extra.
- **No:** control táctil. Queda para otra spec.
- **Sí:** rebote en la paleta según el punto de impacto, hasta 60°. Da control al jugador.
- **No:** rebote espejo simple. Vuelve las partidas repetitivas.
- **Sí:** lanzamiento fijo a 15° a la derecha. Es determinista y fácil de probar.
- **Sí:** movimiento por tiempo (px/s) con `maxDt`. La velocidad no depende de los fps del monitor.
- **Sí:** récord en `localStorage` con clave versionada (`:v1`). Permite migrar el formato más adelante.
- **No:** guardar solo en memoria. El récord se perdería al recargar.
- **Sí:** pausa con `P` y pantalla de inicio.
- **No:** sonido, power-ups ni varios niveles en el MVP.

## Riesgos identificados

| Riesgo                                                        | Mitigación                                                                                  |
| ------------------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| La pelota atraviesa un ladrillo si un cuadro tarda demasiado. | `maxDt` de 1/30 s: a 420 px/s avanza como máximo 14 px por paso, menos que su diámetro (16). |
| `localStorage` bloqueado o lanza error (modo privado).        | Envolver lectura y escritura en `try/catch` y usar un valor en memoria.                      |
| El canvas se escala por CSS y el mouse queda desfasado.       | Convertir la X del cursor con `getBoundingClientRect()` y la relación 800 / ancho visible.   |
| Un `keydown` repetido dispara varias veces acciones de fase.  | Ignorar eventos con `event.repeat` para Espacio, Enter y `P`.                                |
| La pelota queda en un bucle horizontal sin bajar.             | El rebote en paleta siempre produce componente vertical (el ángulo máximo es 60°).           |

## Qué **no** está en esta spec

- Power-ups, varios niveles y ladrillos resistentes.
- Sonido y música.
- Control táctil y versión para celular.
- Tabla de récords con varios puntajes o nombres.
- Dependencias, bundlers, servidor o proceso de build.

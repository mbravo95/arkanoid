# SPEC 02 — Animación de destrucción de ladrillos con los sprites de la hoja

> **Status:** Implementado
> **Depends on:** SPEC 01
> **Date:** 2026-12-15
> **Objective:** Al romperse, cada ladrillo reproduce en 0,4 s los 6 cuadros de destrucción de `assets/spritesheet-breakout.png`, y ladrillos, paleta, pelota y HUD se dibujan con ese mismo pixel art a escala 2×.

---

## Por qué existe esta spec

En el MVP un ladrillo roto desaparece de un cuadro al otro y todo se dibuja con rectángulos lisos. La hoja `assets/spritesheet-breakout.png` ya trae los ladrillos de 6 colores con su animación de destrucción, una paleta, una pelota y una pelotita para las vidas.

Usar la hoja obliga a ajustar el resto de la interfaz para que sea coherente: los sprites son pixel art de 2:1 (ladrillo de 32×16) y no entran en los tamaños de SPEC 01 sin deformarse. Por eso esta spec también cambia la geometría de ladrillos y paleta, y el estilo del HUD y las pantallas.

Las reglas del juego no cambian: puntaje, colisiones, vidas, victoria y derrota siguen igual que en SPEC 01. El estado de la animación vive en `logic.js` (regla del `CLAUDE.md`: "las reglas nuevas van en `logic.js` con su prueba") y `game.js` solo lo dibuja.

La hoja es arte de terceros: trae el texto "Made by Petraheim — Credits Appreciated". Esta spec exige mostrar el crédito.

## Alcance

**Dentro:**

- Ladrillos, paleta, pelota y pelotitas de vidas dibujados con sprites de la hoja, con suavizado desactivado.
- Geometría a escala 2× entera: ladrillo 64×32 y paleta 108×28. La pelota usa su sprite de 16×16 sin escalar.
- 5 filas de ladrillos, de arriba abajo: rojo, naranja, amarillo, verde y azul. Puntaje, cantidad de ladrillos y victoria no cambian.
- Al romperse un ladrillo se crea un efecto de 0,4 s que recorre 6 cuadros de la hoja, en el color de su fila, en la posición del ladrillo.
- Las animaciones se congelan en `paused`, siguen en `playing`, `ready`, `won` y `lost`, y se borran al reiniciar.
- HUD y pantallas (inicio, pausa, victoria, derrota) con el estilo de la hoja: tipografía monoespaciada, colores tomados de la paleta, pelotitas de vidas con sprite.
- Crédito al autor de la hoja en la pantalla de inicio y en el `README.md`.
- Respaldo: si la imagen no carga, se dibujan los rectángulos de color del MVP y el juego sigue jugable.
- Funciones puras nuevas en `logic.js` con pruebas, y ajuste de las pruebas de SPEC 01 que dependen del tamaño de ladrillos y paleta.

**Fuera de alcance (para otras specs):**

- Sonido de rotura (`assets/sounds/break-sound.mp3`) y de rebote.
- Ladrillos especiales de la hoja (madera, piedra) y ladrillos de varios golpes.
- El sexto color (violeta) y una sexta fila.
- Otros tamaños de paleta de la hoja y power-ups.
- Fuentes web o una tipografía pixel propia (el proyecto no admite dependencias).
- Modificar `assets/spritesheet.js` o `assets/spritesheet-breakout.png`.
- Retrasar la pantalla de victoria hasta que termine la última animación.
- Sacudida de pantalla, destellos, estela de la pelota.

## Modelo de datos

Convenciones: las de SPEC 01 (origen arriba a la izquierda, píxeles del canvas de 800×600, segundos, px/s, Y crece hacia abajo). Las coordenadas de sprites (`sx`, `sy`, `sw`, `sh`) son píxeles de la imagen original, que mide 559×337.

```js
// logic.js — cambios en CONFIG (geometría a escala 2×)
CONFIG.paddle = { w: 108, h: 28, y: 560, speed: 600 };            // antes w: 100, h: 14
CONFIG.bricks = { cols: 10, rows: 5, w: 64, h: 32, gap: 6,
                  offsetX: 53, offsetTop: 60 };                    // antes w: 70, h: 22, offsetX: 23
// 10 × 64 + 9 × 6 = 694 px de ancho, centrados: (800 − 694) / 2 = 53.
// La paleta arranca centrada en x = (800 − 108) / 2 = 346.

// logic.js — nueva entrada en CONFIG
CONFIG.effects = {
  duration: 0.4, // s que dura cada efecto
  frames: 6,     // cuadros de la hoja que recorre
};

// logic.js — estado: nueva lista en createState()
state.effects = [
  // Un efecto por ladrillo roto
  { row: 0, x: 53, y: 60, age: 0 }, // row: fila del ladrillo; x, y: su esquina; age: s desde que se rompió
];
```

Reglas del efecto:

- El efecto no guarda tamaño: dibuja 64×32, igual que el ladrillo.
- Cada paso: `age += dt`. Un efecto con `age >= duration` se elimina de `state.effects`.
- El cuadro a dibujar es `min(frames − 1, floor(age / duration × frames))`, de `0` a `5`. Cada cuadro dura 0,4 / 6 ≈ 66,7 ms.

Funciones nuevas en `logic.js` (exportadas en `module.exports`):

| Función                      | Qué hace                                                                    |
| ---------------------------- | --------------------------------------------------------------------------- |
| `createBrickEffect(brick)`   | Devuelve `{ row, x, y, age: 0 }` a partir del ladrillo roto.                |
| `updateEffects(state, dt)`   | Suma `dt` a la edad de cada efecto y elimina los terminados.                |
| `effectFrame(effect)`        | Devuelve el índice de cuadro (0 a 5) según la edad.                         |

Cambios en funciones existentes:

- `createState()`: agrega `effects: []`. Por eso `restart()` empieza sin efectos.
- `step(state, dt)`: cuando `collideBricks` devuelve un ladrillo, agrega `createBrickEffect(brick)` a `state.effects`. Llama a `updateEffects` con el `dt` limitado a `maxDt` en `playing`, `ready`, `won` y `lost`. En `paused` no la llama.

Mapa de sprites, nuevo archivo `sprites.js` (solo navegador, script clásico, se carga antes de `game.js`). Las coordenadas se midieron sobre la imagen:

```js
// sprites.js
const SHEET_SRC = 'assets/spritesheet-breakout.png';

const SPRITES = {
  brickX: 32,                              // x del ladrillo entero (32×16)
  explosionX: [192, 224, 256, 288, 320, 352], // x de los 6 cuadros de destrucción (32×16)
  rowY: [176, 256, 240, 192, 208],         // y por fila del juego: rojo, naranja, amarillo, verde, azul
  paddle: { sx: 32, sy: 80, sw: 54, sh: 14 },
  ball:   { sx: 32, sy: 32, sw: 16, sh: 16 },
  life:   { sx: 50, sy: 34, sw: 12, sh: 12 },
};
// Cuadro i del efecto de la fila r: sx = explosionX[i], sy = rowY[r], 32×16.
```

Colores de la interfaz tomados de la hoja (los usa `COLORS` en `game.js`):

| Uso                      | Color     | Origen en la hoja            |
| ------------------------ | --------- | ---------------------------- |
| Texto principal          | `#f6f2f2` | Blanco de la paleta          |
| Texto secundario         | `#babac5` | Gris de la paleta y la pelota |
| Acento (títulos)         | `#ff4545` | Rojo de las tapas de la paleta |
| Acento oscuro            | `#af2a44` | Rojo oscuro de la paleta     |
| Contorno y sombra        | `#000000` | Borde de todos los sprites   |
| Fondo del canvas         | `#1b1f2b` | Sin cambio respecto de SPEC 01 |

Archivos que cambian:

| Archivo                         | Cambio                                                                                       |
| ------------------------------- | -------------------------------------------------------------------------------------------- |
| `logic.js`                      | Geometría en `CONFIG`, `CONFIG.effects`, `state.effects`, tres funciones nuevas y `step`.     |
| `sprites.js` (nuevo)            | Carga de la imagen, mapa `SPRITES` y la función `drawSprite`.                                |
| `index.html`                    | Carga `sprites.js` entre `logic.js` y `game.js`.                                             |
| `game.js`                       | Dibujo con sprites, `drawEffects`, HUD y pantallas con el estilo nuevo, respaldo sin imagen. |
| `style.css`                     | `image-rendering: pixelated` en el canvas y tipografía del título.                           |
| `tests/logic.test.js`           | Pruebas nuevas y ajuste de las que fijan posiciones de ladrillos y paleta.                   |
| `README.md`, `CLAUDE.md`        | Crédito, estructura (`sprites.js`) y la línea de `assets/` que dice que el juego no los usa. |

## Plan de implementación

1. En `logic.js`, cambiar la geometría de `CONFIG.bricks` y `CONFIG.paddle` a escala 2×. Ajustar en `tests/logic.test.js` las pruebas que fijan posiciones (primer y último ladrillo, paleta inicial en `x = 346`, rango de la paleta en las pruebas de pelota perdida, ladrillo `[0,0]` y `[0,4]` en las de colisión). Ejecutar `node tests/logic.test.js`. Prueba manual: el juego sigue jugable con rectángulos, ahora más grandes.
2. En `logic.js`, agregar `CONFIG.effects`, `effects: []` en `createState()`, `createBrickEffect`, `updateEffects` y `effectFrame`, y exportarlas. Probar: el estado inicial y `restart()` tienen `effects` vacío; `createBrickEffect` copia `row`, `x`, `y` y empieza con `age` 0; `updateEffects` suma `dt` y elimina el efecto al llegar a 0,4 s; `effectFrame` da 0 con `age` 0, 5 con `age` 0,39 y nunca pasa de 5.
3. En `logic.js`, conectar los efectos en `step`: crear el efecto al romper un ladrillo y actualizar en `playing`, `ready`, `won` y `lost`, no en `paused`. Probar: romper un ladrillo agrega un efecto; en `paused` `age` no cambia; en `ready` y `won` sí cambia; romper el último ladrillo deja la fase en `won` con un efecto en curso.
4. Crear `sprites.js` con `SHEET_SRC`, `SPRITES`, la carga de la imagen (`spritesLoaded` pasa a `true` en `onload`) y `drawSprite(ctx, sx, sy, sw, sh, dx, dy, dw, dh)`. Agregarlo a `index.html` antes de `game.js`. Prueba manual: en la consola `spritesLoaded` es `true` y no hay errores.
5. En `game.js`, desactivar el suavizado del contexto y dibujar ladrillos (64×32), paleta (108×28) y pelota (16×16) con sprites. Si `spritesLoaded` es `false`, mantener los rectángulos de color del MVP. En `style.css`, agregar `image-rendering: pixelated` al canvas. Prueba manual: se ven las 5 filas con la textura de la hoja y, bloqueando la imagen, el juego se ve como en SPEC 01.
6. En `game.js`, agregar `drawEffects(s)`: para cada efecto, dibujar en `(x, y)` a 64×32 el cuadro `effectFrame(effect)` de su fila. Llamarla en `render` entre `drawBricks` y `drawPaddle`. Prueba manual: al romper ladrillos se ve la secuencia de destrucción y desaparece sola.
7. En `game.js` y `style.css`, aplicar el estilo de la hoja al HUD y a las pantallas: tipografía monoespaciada en negrita y mayúsculas, colores de la tabla de arriba, sombra negra de 3 px en los títulos, pelotitas de vidas con el sprite `life` a 24×24, y la línea "Arte: Petraheim" en la pantalla de inicio. Prueba manual: recorrer las fases `start`, `ready`, `playing`, `paused`, `won` y `lost`.
8. En `README.md` y `CLAUDE.md`, agregar el crédito a Petraheim, sumar `sprites.js` a la estructura y reemplazar la línea que dice que `assets/` no se usa. Prueba manual: releer ambos archivos.

## Criterios de aceptación

- [X] `node tests/logic.test.js` termina con código de salida 0.
- [X] Abrir `index.html` con doble clic muestra el juego sin errores en la consola.
- [X] El primer ladrillo está en `x = 53, y = 60` con tamaño 64×32, y el último de la grilla en `x = 683, y = 212`.
- [X] La grilla sigue teniendo 50 ladrillos en 10 columnas y 5 filas.
- [X] Las filas se ven, de arriba abajo, en rojo, naranja, amarillo, verde y azul, con borde negro y grietas (no rectángulos lisos).
- [X] La paleta mide 108×28, arranca centrada en `x = 346` y se dibuja con el sprite de la hoja.
- [X] La pelota se dibuja con su sprite de 16×16 y su velocidad total sigue en 420 px/s.
- [X] Al romper un ladrillo se ve en su lugar la secuencia de 6 cuadros de destrucción, en el color de su fila.
- [X] A los 0,4 s del golpe el efecto ya no se ve, y `state.effects` (en la consola) no contiene ese efecto.
- [X] Con `P` en medio de una animación, el cuadro queda quieto. Al reanudar, continúa.
- [X] Al perder la pelota justo después de romper un ladrillo, la animación termina en `ready`.
- [X] Al romper el último ladrillo, la pantalla de victoria aparece de inmediato y la animación termina debajo de ella.
- [X] Reiniciar con Espacio o Enter deja `state.effects` vacío.
- [X] El HUD muestra las vidas con el sprite de pelotita y el puntaje y el récord en tipografía monoespaciada.
- [X] La pantalla de inicio muestra el crédito "Arte: Petraheim", y el `README.md` también.
- [X] Con la imagen bloqueada o inexistente, el juego se ve y se juega como en SPEC 01 (rectángulos de color).
- [>] Los sprites se ven nítidos, sin suavizado, también cuando el canvas se escala por CSS.
- [X] Puntaje por fila (50, 40, 30, 20, 10), vidas, victoria y derrota se comportan igual que en SPEC 01.
- [X] El repo sigue sin `package.json`, `node_modules` ni referencias a CDN o librerías externas.

## Decisiones tomadas y descartadas

- **Sí:** reproducir los cuadros de destrucción de la hoja. Es lo que pidió el usuario y evita inventar un efecto aparte.
- **No:** fragmentos dibujados con canvas (primer borrador de esta spec). Los reemplaza la animación de la hoja, que además es más simple: el efecto guarda solo `row`, `x`, `y` y `age`.
- **Sí:** 6 cuadros, de `x = 192` a `x = 352`. Es desde donde el ladrillo empieza a romperse hasta que casi desaparece.
- **No:** usar los cuadros de `x = 32` a `160`. Son el ladrillo entero con grietas y la animación parecería detenida los primeros 0,25 s.
- **Sí:** escala 2× entera (ladrillo 64×32, paleta 108×28). Mantiene el pixel art nítido.
- **No:** estirar los sprites a los tamaños de SPEC 01 (70×22 y 100×14). Deforma el arte y las grietas quedan achatadas.
- **Sí:** pelota a 16×16, sin escalar. A 2× mediría 32 px, sería más grande que la altura de un ladrillo y facilitaría el juego.
- **Sí:** 5 filas sin violeta, en el mismo orden de colores del MVP. Puntaje, 50 ladrillos y victoria no cambian.
- **No:** 6 filas. Cambiaría reglas de SPEC 01 (60 ladrillos, un puntaje más) y sus pruebas.
- **Sí:** archivo nuevo `sprites.js` con coordenadas medidas sobre la imagen.
- **No:** cargar `assets/spritesheet.js`. Sus nombres de color no coinciden con la imagen (`cyan` es verde, `green` es azul, `magenta` es violeta, `hotpink` es naranja), `gray` apunta a los cuadros del rojo, solo declara 4 cuadros de destrucción y su paleta es de 162 px.
- **Sí:** el cuadro actual lo calcula `effectFrame` en `logic.js`. Se prueba en Node y `game.js` no decide tiempos.
- **Sí:** respaldo con rectángulos de color si la imagen no carga. El juego no depende de un archivo externo para funcionar.
- **Sí:** congelar en `paused`, continuar en `ready`, `won` y `lost`, borrar al reiniciar. La pausa detiene todo y el resto no deja animaciones cortadas a la mitad.
- **No:** retrasar la fase `won` hasta que termine la última animación. Cambiaría la regla de victoria de SPEC 01.
- **Sí:** tipografía `monospace` del sistema. Respeta la regla de cero dependencias.
- **No:** fuente pixel descargada o embebida. Rompe esa regla.
- **Sí:** fondo `#1b1f2b` sin cambios. Contrasta bien con los sprites.
- **Sí:** mostrar el crédito. La hoja lo pide ("Credits Appreciated").
- **No:** sonido en esta spec. Trae decisiones propias (volumen, silencio, bloqueo de autoplay del navegador).

## Riesgos identificados

| Riesgo                                                                                           | Mitigación                                                                                                   |
| ------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------ |
| La hoja es de terceros y no declara licencia, solo pide crédito. Podría no permitir redistribuirla. | Mostrar el crédito. Antes de publicar el juego, el usuario confirma la licencia con el autor.               |
| `CLAUDE.md` y `README.md` dicen que el arte es original y que `assets/` no se usa.               | El paso 8 corrige ambos textos. La restricción es no copiar el arte de Arkanoid, y esta hoja no lo es.       |
| Los sprites se ven borrosos al escalar el canvas por CSS.                                         | Suavizado desactivado en el contexto y `image-rendering: pixelated` en el canvas.                            |
| La imagen no carga (archivo movido, bloqueo del navegador).                                       | Respaldo con rectángulos de color. Se prueba bloqueando la imagen.                                           |
| Ladrillos y paleta más grandes cambian la dificultad y rompen pruebas de SPEC 01 con posiciones fijas. | El paso 1 ajusta esas pruebas por separado antes de agregar nada. El resto de las reglas no se toca.       |
| La pelota atraviesa un ladrillo.                                                                  | Sin cambios: a 420 px/s y `maxDt` de 1/30 s avanza 14 px por paso, menos que su diámetro (16) y que la altura del ladrillo (32). |
| Un efecto nunca se elimina y la lista crece.                                                      | La eliminación por `age >= duration` tiene su prueba. Como máximo hay un efecto por ladrillo.               |

## Qué **no** está en esta spec

- Sonido de rotura o de rebote.
- Ladrillos especiales (madera, piedra), de varios golpes, y el color violeta.
- Otros tamaños de paleta de la hoja y power-ups.
- Fuentes web o tipografía pixel.
- Cambios en las reglas de puntaje, vidas, victoria o derrota.
- Sacudida de pantalla, destellos u otros efectos.

Cada uno de esos, si llega, va en su propia spec.

# SPEC 05 — Pantallas sucesivas con distintos mapas de ladrillos

> **Status:** Implementado
> **Depends on:** SPEC 01, SPEC 02, SPEC 03, SPEC 04
> **Date:** 2026-12-17
> **Objective:** Al romper todos los ladrillos de una pantalla se pasa a la siguiente, con otro mapa de ladrillos, hasta completar las 4 pantallas, y solo entonces se gana.

---

## Por qué existe esta spec

Hoy el juego tiene un solo mapa de 10×5 ladrillos: al romperlos todos se gana y la partida termina. La partida dura lo mismo siempre y se ve siempre igual. Pasar a pantallas sucesivas con mapas distintos (el recurso clásico del género) agrega variedad y duración sin tocar las reglas de la pelota.

Hay tres cosas no obvias:

- **«Nivel» ya significa otra cosa.** En SPEC 03 `state.level` es la dificultad (1 a 4) que sube con los ladrillos rotos. Para no confundir, esta spec llama **pantalla** (`state.screen`) al mapa actual y deja «nivel» para la dificultad.
- **Los umbrales de dificultad dependen de la cantidad de ladrillos.** SPEC 03 fija 10, 20 y 35 ladrillos rotos, pensados para 50. Con mapas de 25 a 50 ladrillos hay que expresarlos como porcentaje del total del mapa, de modo que la pantalla 1 quede idéntica a hoy.

- **SPEC 04 ya está implementada.** El estado tiene varias pelotas (`state.balls`), cápsulas en caída (`state.powerups`) y efectos temporales (`state.timers`, con la paleta ancha de 162 px). Al cambiar de pantalla todo eso tiene que limpiarse: la pantalla nueva arranca con una sola pelota pegada a la paleta, sin cápsulas ni efectos, igual que tras perder una vida.

Las reglas de `CLAUDE.md` se mantienen: los mapas, la fase nueva y el cambio de pantalla viven en `logic.js` con su prueba, y `game.js` solo los conecta con el navegador (entrada, cartel y HUD).

## Alcance

**Dentro:**

- 4 pantallas con mapas fijos escritos como matrices de texto en `CONFIG.maps`:
  1. Rectángulo (el mapa actual, 50 ladrillos).
  2. Pirámide (30 ladrillos).
  3. Tablero de ajedrez (25 ladrillos).
  4. Columnas con canales abiertos hacia abajo (34 ladrillos).
- Fase nueva `cleared`: al romper el último ladrillo de una pantalla que no es la última, aparece el cartel `PANTALLA n COMPLETA` y Espacio, Enter o clic cargan la pantalla siguiente (fase `ready`, pelota pegada a la paleta).
- Se pasa a `won` solo al completar la última pantalla.
- Se conservan el puntaje, las vidas (incluidas las ganadas con vida extra) y el centro de la paleta al cambiar de pantalla.
- Al cargar la pantalla siguiente se borran los power-ups de SPEC 04: cápsulas en caída, temporizadores (`wide` y `slow`) y pelotas extra. Queda una sola pelota pegada a la paleta, y la paleta vuelve a 108 px conservando su centro (igual que al perder una vida).
- Al entrar en `cleared` se borran las cápsulas en caída (como en `won` y `lost`).
- El nivel de dificultad vuelve a 1 en cada pantalla, y sus umbrales pasan a ser un porcentaje del total de ladrillos del mapa (20%, 40% y 70%).
- Los efectos de destrucción pendientes se borran al cargar la pantalla siguiente.
- HUD con la pantalla actual (`PANTALLA 2/4`) a la izquierda de `NIVEL n ×m`; los efectos activos (`ANCHA n s`, `LENTA n s`) quedan a la derecha del nivel.
- Reiniciar (Espacio o Enter en `won` o `lost`) vuelve a la pantalla 1.
- Pruebas nuevas en `tests/logic.test.js` y ajuste de las que asumen 50 ladrillos o que romper el último pasa a `won`.
- Actualizar `README.md` y `CLAUDE.md` (pantallas, fase `cleared`, umbrales).

**Fuera de alcance (para otras specs):**

- Más de 4 pantallas, generación de mapas por reglas y editor de mapas.
- Ladrillos indestructibles, de varios golpes o con puntos y color propios independientes de la fila.
- Mapas con más de 5 filas o con otra cantidad de columnas que 10.
- Bono de puntos o vida extra por completar una pantalla.
- Subir la velocidad base o cambiar la paleta, las vidas o la pelota según la pantalla.
- Selector de pantalla de inicio, guardar el progreso o récord por pantalla.
- Sonido al completar la pantalla (no hay asset) y animación o transición entre pantallas.
- Conservar los efectos de los power-ups entre pantallas, y probabilidades de cápsulas distintas por pantalla.

## Modelo de datos

Convenciones: las de SPEC 01 (origen arriba a la izquierda, píxeles del canvas de 800×600, segundos, px/s, Y crece hacia abajo).

Constantes nuevas en `CONFIG` (`logic.js`). `#` es un ladrillo y `.` es un hueco. Cada mapa tiene exactamente 5 filas de 10 caracteres, así que `CONFIG.bricks` (`cols`, `rows`, posiciones, `rowPoints`, sprite por fila) no cambia.

```js
CONFIG.maps = [
  [ // pantalla 1: rectángulo, 50 ladrillos (igual que hoy)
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
];

// Los umbrales de CONFIG.difficulty[i].minBroken dejan de ser números fijos:
// pasan a ser un porcentaje de los ladrillos del mapa.
CONFIG.difficulty = [
  { minPercent: 0,  speed: 420, multiplier: 1 },
  { minPercent: 20, speed: 460, multiplier: 1.5 },
  { minPercent: 40, speed: 500, multiplier: 2 },
  { minPercent: 70, speed: 540, multiplier: 3 },
];
```

Con `minBroken = Math.ceil(total × minPercent / 100)` (aritmética entera, sin decimales intermedios) los umbrales por pantalla son:

| Pantalla | Ladrillos | Nivel 2 | Nivel 3 | Nivel 4 |
| -------- | --------- | ------- | ------- | ------- |
| 1        | 50        | 10      | 20      | 35      |
| 2        | 30        | 6       | 12      | 21      |
| 3        | 25        | 5       | 10      | 18      |
| 4        | 34        | 7       | 14      | 24      |

La pantalla 1 conserva los umbrales 10, 20 y 35 de SPEC 03.

Cambios en `createState()` y en las funciones existentes:

```js
state.screen = 1;        // pantalla actual, 1 a CONFIG.maps.length; sube con nextScreen y vuelve a 1 al reiniciar
state.phase;             // gana el valor 'cleared': 'start' | 'ready' | 'playing' | 'paused' | 'cleared' | 'won' | 'lost'
```

- `createBricks(mapIndex)` recibe el índice del mapa (base 0), recorre sus filas y columnas y crea un ladrillo (`col`, `row`, `x`, `y`, `w`, `h`, `alive`, `points`) por cada `#`. Los huecos no generan ladrillo.
- `state.bricks` contiene solo los ladrillos del mapa actual. El total de la pantalla es `state.bricks.length`.
- `levelForBroken(broken, total)` recibe además el total de ladrillos del mapa y usa `Math.ceil(total * minPercent / 100)` como umbral. `updateLevel` le pasa `state.bricks.length`. `updateLevel` sigue reescalando todas las pelotas en vuelo con `ballSpeed(state)` (SPEC 04), así que la pelota lenta compone con el nivel de cada pantalla.
- `state.balls`, `state.powerups`, `state.timers` y `state.rng` son los de SPEC 04. `createBricks` no los toca.
- `hasWon(state)` se renombra `hasClearedScreen(state)` (no queda ningún ladrillo vivo). La victoria pasa a ser `hasClearedScreen(state) && state.screen === CONFIG.maps.length`.

Funciones nuevas en `logic.js` (exportadas en `module.exports`):

```js
nextScreen(state) // solo en fase 'cleared': carga la pantalla siguiente y pasa a 'ready'
```

Reglas:

- En `step`, al quedar sin ladrillos vivos: si `state.screen < CONFIG.maps.length` la fase pasa a `cleared`, si no pasa a `won`. Esa comprobación va después de mover todas las pelotas y de `updatePowerups`, y antes de la de pérdida de la última pelota (orden actual de `step`). Una cápsula atrapada en ese mismo paso se aplica igual (por ejemplo, una vida extra cuenta).
- `cleared` se comporta como `won` y `lost`: las pelotas no se mueven, los temporizadores no bajan (no está en `playing`), los efectos de destrucción siguen envejeciendo, `step` no emite eventos y las cápsulas en caída se borran (al entrar en `cleared` y en cada `step` posterior).
- `nextScreen` hace, en este orden: `state.screen += 1`, `state.bricks = createBricks(state.screen - 1)`, `state.effects = []`, `state.level = 1`, `resetPowerups(state)` y `state.phase = 'ready'`. No toca `score` ni `lives`; el centro de la paleta se conserva. En cualquier otra fase no hace nada.
- `resetPowerups(state)` es una ayuda nueva que agrupa la limpieza que hoy hace `step` al perder una vida: borra `powerups`, pone `timers` en `{ wide: 0, slow: 0 }`, devuelve la paleta a 108 px conservando su centro (`resizePaddle`), deja `balls` con una sola pelota y la pega a la paleta (`attachBall`). `step` (vida perdida) y `nextScreen` la usan, para no duplicar reglas.
- `launch` no actúa en `cleared`. El cambio de pantalla se hace con `nextScreen`, que `game.js` llama desde la entrada.
- `restart()` vuelve a `state.screen = 1` y a los 50 ladrillos del mapa 1 (lo hace `createState`).
- Hay un solo récord (`brickbounce:highscore:v1`) y se actualiza solo al entrar en `won` o `lost`, como hoy. Pasar a `cleared` no lo actualiza.

Estado visual (solo `game.js`):

- Cartel de `cleared`: título `PANTALLA n COMPLETA` y la línea `Espacio, Enter o clic para continuar`, con el mismo `drawOverlay` que `won` y `lost`.
- HUD (`drawStatusBar`): `PANTALLA n/4   NIVEL n ×m   [ANCHA n s]   [LENTA n s]`. `PANTALLA n/4` va primero; el nivel y los efectos de SPEC 04 se corren a la derecha.
- Los ladrillos se dibujan con el sprite y el color de su fila, igual que hoy. Una pantalla con huecos no dibuja nada en ellos.

Archivos que cambian:

| Archivo                  | Cambio                                                                                                                 |
| ------------------------ | ---------------------------------------------------------------------------------------------------------------------- |
| `logic.js`               | `CONFIG.maps`, `CONFIG.difficulty` con `minPercent`, `createBricks(mapIndex)`, `levelForBroken(broken, total)`, `state.screen`, fase `cleared`, `nextScreen`, `resetPowerups`, `hasClearedScreen` y cambios en `step`. |
| `game.js`                | Entrada en `cleared` (Espacio, Enter y clic llaman a `nextScreen`; hoy el clic solo llama a `launch`), cartel de `cleared` y `PANTALLA n/4` en el HUD. |
| `tests/logic.test.js`    | Pruebas nuevas y ajuste de las que usan 50 ladrillos, `hasWon`, `levelForBroken(broken)` o que romper el último pasa a `won`. Las de SPEC 04 que rompen `bricks[9]` o `bricks[44]` siguen valiendo, porque el mapa 1 es idéntico. |
| `README.md`, `CLAUDE.md` | Pantallas, fase `cleared`, umbrales por porcentaje y `state.screen`.                                                    |

`sprites.js`, `audio.js`, `index.html` y `style.css` no cambian.

## Plan de implementación

1. **Mapas, sin cambiar el juego.** En `logic.js`, agregar `CONFIG.maps` con los 4 mapas y hacer que `createBricks(mapIndex)` los lea. `createState` usa el mapa 0, que da los mismos 50 ladrillos de antes (mismas coordenadas, filas y puntos). Probar: el mapa 1 da 50 ladrillos idénticos a los de antes; los mapas 2, 3 y 4 dan 30, 25 y 34; todos los mapas tienen 5 filas de 10 caracteres sin otros símbolos que `#` y `.`; en la pantalla 2 la fila 0 tiene ladrillos solo en las columnas 4 y 5; los huecos no generan ladrillos; cada ladrillo conserva `row` y `points` de `CONFIG.rowPoints`. Ejecutar `node tests/logic.test.js` (incluidas las pruebas de SPEC 04, que deben seguir pasando). Prueba manual: el juego se juega igual que en SPEC 04.
2. **Umbrales de dificultad por porcentaje.** En `logic.js`, reemplazar `minBroken` por `minPercent` en `CONFIG.difficulty`, cambiar `levelForBroken(broken, total)` y pasarle `state.bricks.length` desde `updateLevel`. Ajustar las pruebas de SPEC 03 y SPEC 04 que llaman a `levelForBroken(broken)`. Probar: con `total` 50 da 1 con 0 y 9, 2 con 10 y 19, 3 con 20 y 34, 4 con 35 y 50; con `total` 30 da nivel 2 en 6, 3 en 12 y 4 en 21; con 25 da 2 en 5, 3 en 10 y 4 en 18; con 34 da 2 en 7, 3 en 14 y 4 en 24. Prueba manual: la pantalla 1 sube de nivel al romper el ladrillo 10, 20 y 35.
3. **Fase `cleared` y `nextScreen`.** En `logic.js`, agregar `state.screen`, renombrar `hasWon` a `hasClearedScreen`, hacer que `step` pase a `cleared` o `won` según la pantalla, y agregar `nextScreen`. En `game.js`, hacer que Espacio, Enter y clic en `cleared` llamen a `nextScreen` y que `cleared` no mueva la paleta. Sin cartel todavía (se ve el tablero vacío hasta pulsar). Probar: romper el último ladrillo de la pantalla 1 deja `cleared` y `screen` 1; `nextScreen` deja `screen` 2, 30 ladrillos vivos, fase `ready`, nivel 1, `effects` vacío, la pelota pegada a la paleta y el mismo `score`, `lives` y `paddle.x`; romper el último ladrillo de la pantalla 4 deja `won`; `nextScreen` no hace nada fuera de `cleared`; en `cleared` los efectos siguen envejeciendo y no hay eventos; `restart()` vuelve a la pantalla 1 con 50 ladrillos; con 3 pelotas en juego, `nextScreen` deja una sola pegada a la paleta; con `timers.wide` y `timers.slow` activos los deja en 0 y la paleta en 108 px con el mismo centro; `nextScreen` borra `powerups`; al entrar en `cleared` se borran las cápsulas en caída (con `rng = () => 0`, romper el último ladrillo no deja cápsulas); en `cleared` los temporizadores no bajan; una vida extra atrapada en el mismo paso que el último ladrillo se cuenta. Prueba manual (con multibola y paleta ancha activas): en la consola, `state.bricks.forEach(b => b.alive = false)` y avanzar por las 4 pantallas.
4. **Cartel y HUD.** En `game.js`, dibujar el cartel de `cleared` y `PANTALLA n/4` en el HUD, antes de `NIVEL n ×m` (con `ANCHA` y `LENTA` corridos a la derecha). Prueba manual: el cartel aparece al completar cada pantalla excepto la última, que muestra `¡Ganaste!`; el HUD muestra la pantalla correcta y vuelve a `PANTALLA 1/4` al reiniciar.
5. **Documentación.** En `README.md` y `CLAUDE.md`: describir las 4 pantallas, la fase `cleared`, los umbrales por porcentaje, `state.screen`, que al cambiar de pantalla se borran los power-ups, y ajustar las frases que dicen «un nivel de 10×5 ladrillos» o «un mapa». Prueba manual: releer ambos archivos.

## Criterios de aceptación

- [x] `node tests/logic.test.js` termina con código de salida 0.
- [x] Abrir `index.html` con doble clic muestra el juego sin errores en la consola.
- [x] La pantalla 1 tiene los mismos 50 ladrillos que antes y se juega igual que en SPEC 03 (420, 460, 500 y 540 px/s y ×1, ×1,5, ×2, ×3 al romper 10, 20 y 35 ladrillos).
- [x] Las pantallas 2, 3 y 4 muestran un mapa distinto con 30, 25 y 34 ladrillos, con los huecos vacíos y cada ladrillo con el sprite y el puntaje de su fila.
- [x] Al romper el último ladrillo de las pantallas 1, 2 y 3 se muestra `PANTALLA n COMPLETA` y la pelota queda quieta.
- [x] Espacio, Enter y clic en ese cartel cargan la pantalla siguiente con la pelota pegada a la paleta y la fase `ready`.
- [x] Al cambiar de pantalla se conservan el puntaje, las vidas y el centro de la paleta, y no queda ningún efecto de destrucción en curso.
- [x] Al cambiar de pantalla no quedan cápsulas, temporizadores ni pelotas extra, y la paleta mide 108 px con el mismo centro.
- [x] En `cleared` no hay cápsulas en pantalla y los temporizadores no bajan.
- [x] Al cambiar de pantalla el HUD vuelve a `NIVEL 1 ×1` y la pelota se lanza a 420 px/s.
- [x] En las pantallas 2, 3 y 4 el nivel de dificultad sube al romper 6, 12 y 21; 5, 10 y 18; y 7, 14 y 24 ladrillos.
- [x] Al romper el último ladrillo de la pantalla 4 se muestra `¡Ganaste!` y no se puede avanzar más.
- [x] Perder la última vida en cualquier pantalla muestra `Fin del juego`.
- [x] Reiniciar con Espacio o Enter tras `won` o `lost` vuelve a la pantalla 1 con 50 ladrillos, 3 vidas y puntaje 0.
- [x] Perder una vida no cambia de pantalla ni repone ladrillos.
- [x] `P` en `cleared` no hace nada y la pausa funciona igual en las demás fases.
- [x] El HUD muestra `PANTALLA n/4` antes de `NIVEL n ×m`, y `ANCHA n s` y `LENTA n s` siguen visibles a su derecha mientras estén activos.
- [x] El récord solo se actualiza al ganar o perder, y se conserva al recargar.
- [x] Rebotes, rotura, mute, puntaje, pausa y animación de destrucción se comportan igual que en SPEC 03, y los power-ups (aparición, efectos, multibola, vida extra hasta 5) igual que en SPEC 04, en todas las pantallas.
- [x] El repo sigue sin `package.json`, `node_modules` ni referencias a CDN o librerías externas.

## Decisiones tomadas y descartadas

- **Sí:** «subir de nivel» significa pasar a la pantalla siguiente al romper todos los ladrillos. Fue la elección del usuario entre tres lecturas posibles.
- **No:** reorganizar los ladrillos restantes al subir la dificultad (10, 20 y 35 rotos). Mezcla dos reglas y es difícil de jugar y probar.
- **No:** reemplazar la dificultad de SPEC 03 por «un mapa = un nivel». Deshace lo ya implementado.
- **Sí:** llamar **pantalla** al mapa y dejar **nivel** para la dificultad. Evita que `state.level` y la pantalla se confundan en el código y las pruebas.
- **Sí:** 4 mapas fijos escritos a mano en `CONFIG.maps`. Son fáciles de leer, de probar y de ajustar.
- **No:** mapas generados por reglas. Más variedad, pero no se pueden verificar de un vistazo.
- **Sí:** mapas como matrices de texto con `#` y `.`. La forma se ve en el código y la grilla de 10 columnas y 5 filas no cambia, así que sprites, posiciones y `rowPoints` siguen valiendo.
- **No:** matrices con color y puntos por ladrillo. Más expresivo, pero obliga a cambiar el dibujo y el puntaje, que hoy dependen de la fila.
- **Sí:** el mapa 1 es el actual. La pantalla 1 queda igual que en SPEC 03 y las pruebas existentes casi no cambian.
- **Sí:** fase nueva `cleared` con cartel y confirmación del jugador. Da una pausa para respirar y deja `won` como estado final real. Es una fase más en la lista de `CLAUDE.md`.
- **No:** paso directo sin cartel. El cambio de mapa sorprende y la pelota quedaría pegada sin aviso.
- **Sí:** se conservan puntaje y vidas, sin bono ni vida extra. Es lo más simple de probar y no toca las reglas de puntaje de SPEC 03.
- **No:** bono por pantalla completa ni reponer vidas. Son reglas de balance que nadie pidió.
- **Sí:** el nivel de dificultad vuelve a 1 en cada pantalla. Cada mapa recorre la misma escala 420 a 540 px/s y la pantalla 2 no empieza más rápida que la 1.
- **No:** conservar el nivel entre pantallas. La pantalla 2 empezaría a 540 px/s con un mapa más chico y la subida dejaría de sentirse.
- **Sí:** los umbrales de dificultad pasan a porcentaje del total (20%, 40%, 70%) con `Math.ceil(total × minPercent / 100)`. Con 50 ladrillos da 10, 20 y 35, así que la pantalla 1 no cambia, y sirve para cualquier tamaño de mapa.
- **No:** diseñar todos los mapas con exactamente 50 ladrillos, ni umbrales propios por mapa. Lo primero limita los diseños y lo segundo suma datos a mantener.
- **Sí:** aritmética entera (`total × minPercent / 100`) en vez de multiplicar por 0,2, 0,4 y 0,7. Evita errores de coma flotante en el borde del umbral.
- **Sí:** al pasar de pantalla se borran los efectos de destrucción pendientes. Son de ladrillos que ya no existen.
- **Sí:** un solo récord, actualizado solo en `won` o `lost`. Es el comportamiento actual y el récord sigue siendo comparable entre partidas.
- **No:** récord por pantalla o guardar el progreso. Es otra spec.
- **Sí:** esta spec depende de SPEC 01 a 04. SPEC 04 ya está implementada, así que `nextScreen` limpia sus cápsulas, temporizadores y pelotas extra.
- **Sí:** al pasar de pantalla se borran los power-ups, como al perder una vida (paleta a 108 px con su centro, una sola pelota pegada). Cada pantalla arranca limpia y se reutiliza la misma ayuda (`resetPowerups`).
- **No:** conservar los efectos de los power-ups entre pantallas. Obliga a decidir qué pasa con las pelotas extra y los temporizadores congelados en `cleared`, y nadie lo pidió.
- **Sí:** mapas de 5 filas, como los sprites y `rowPoints`. Un mapa con más filas necesitaría más sprites y puntos.

## Riesgos identificados

| Riesgo                                                                                                         | Mitigación                                                                                                                                      |
| -------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| Cambiar `levelForBroken` y `hasWon` rompe pruebas de SPEC 01 a 03.                                             | Los pasos 1 y 2 hacen cada cambio por separado, con las pruebas ajustadas antes de agregar fases.                                              |
| Un mapa con huecos deja ladrillos que la pelota no alcanza (por ejemplo una celda cerrada por todos lados).    | Los 4 mapas se revisaron a mano: ninguno tiene ladrillos encerrados y en cada uno hay un camino libre desde la paleta hasta cada ladrillo. Los mapas nuevos futuros se revisan igual. |
| Un mapa nuevo con pocos ladrillos hace que el umbral del nivel 4 sea igual al total.                           | El paso 1 prueba que, en cada mapa, los umbrales 2, 3 y 4 son estrictamente crecientes y menores que el total.                                  |
| Hay pelotas extra en vuelo, cápsulas en caída o efectos activos cuando se rompe el último ladrillo.             | `cleared` borra las cápsulas y `nextScreen` llama a `resetPowerups` (una sola pelota, temporizadores en 0, paleta a 108 px). Hay prueba.        |
| Los mapas con huecos (ajedrez, columnas) hacen que las cápsulas nazcan en posiciones distintas.                 | Sin cambio: `rollDrop` usa el centro del ladrillo roto, sea cual sea el mapa.                                                                   |
| `cleared` queda fuera de `isFinished()` y `paddleCanMove()` de `game.js` y se confunde con `won`.              | El paso 3 lo trata explícitamente: `cleared` no mueve la paleta y no registra el récord. Hay criterio de aceptación para el récord.            |
| El jugador pulsa Espacio justo al romper el último ladrillo y salta el cartel.                                 | Se acepta: el cartel aparece y espera otra pulsación. Si molesta, una spec futura puede agregar un retardo mínimo.                              |

## Qué **no** está en esta spec

- Más de 4 pantallas, mapas generados, editor de mapas y mapas con más de 5 filas o distinta cantidad de columnas.
- Ladrillos indestructibles, de varios golpes o con puntos propios.
- Bono, vida extra o cambios de velocidad base por completar una pantalla.
- Récord por pantalla, selector de pantalla y progreso guardado.
- Sonido o animación al completar una pantalla.

Cada uno de esos, si llega, va en su propia spec.

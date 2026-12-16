# SPEC 04 — Power-ups que caen de los ladrillos: paleta ancha, multibola, pelota lenta y vida extra

> **Status:** Implementado
> **Depends on:** SPEC 01, SPEC 02, SPEC 03
> **Date:** 2026-12-16
> **Objective:** Al romper un ladrillo hay un 15% de probabilidad de que caiga una cápsula que, al atraparla con la paleta, activa uno de cuatro power-ups: paleta ancha, multibola, pelota lenta o vida extra.

---

## Por qué existe esta spec

El juego ya tiene paleta, pelota, ladrillos, sonido y dificultad progresiva, pero toda la partida se juega igual: no hay nada que el jugador pueda ganar al azar ni decisiones de riesgo (ir a buscar una cápsula que cae lejos). Los power-ups son lo que el género tiene para eso, y SPEC 03 los dejó fuera de alcance de forma explícita.

Hay dos cosas no obvias:

- **Multibola obliga a cambiar el modelo.** Hoy el estado tiene una sola pelota (`state.ball`) y todas las reglas la asumen (colisiones, pérdida de vida, reescalado por nivel). Para tener varias hay que pasar a una lista `state.balls`. Ese cambio es mecánico, pero toca casi todas las funciones de `logic.js` y sus pruebas, así que va primero y solo, sin cambiar el comportamiento (paso 1).
- **La hoja de sprites no trae íconos de power-ups.** Las cápsulas se dibujan con canvas (rectángulo de color con una letra). Tampoco hay un sprite de paleta de 162 px a escala 2× entera, así que la paleta ancha se arma con el sprite actual en tres trozos (tapa, centro estirado, tapa).

Las reglas de `CLAUDE.md` se mantienen: las reglas nuevas (cápsulas, temporizadores, multibola) viven en `logic.js` con su prueba, y `game.js` solo las conecta con el navegador. El azar se inyecta con `state.rng` para poder probarlo en Node.

## Alcance

**Dentro:**

- Cuatro power-ups, cada uno con una letra y un color de cápsula:
  - **Paleta ancha** (`A`): la paleta pasa de 108 a 162 px durante 10 s.
  - **Multibola** (`M`): cada pelota en vuelo se divide en 3 (la original y dos más a ±20°), con tope de 6 pelotas.
  - **Pelota lenta** (`L`): la velocidad de todas las pelotas se multiplica por 0,7 durante 10 s.
  - **Vida extra** (`V`): suma 1 vida, con tope de 5.
- Aparición: al romper un ladrillo, 15% de probabilidad de soltar una cápsula en el centro del ladrillo. Tipo al azar con pesos: ancha 30%, multibola 30%, lenta 30%, vida extra 10%.
- La cápsula cae a 150 px/s. Si la paleta la toca, se activa el power-up. Si llega al borde inferior, desaparece sin penalización.
- Efectos temporales (ancha y lenta): 10 s cada uno, un temporizador por efecto. Tomar otra cápsula del mismo tipo reinicia el tiempo a 10 s (no lo suma).
- Los temporizadores y las cápsulas en caída se congelan en `paused`.
- Al perder una vida se borran las cápsulas en caída y los temporizadores. Al ganar o perder se borran las cápsulas. Al reiniciar, todo vuelve al estado inicial.
- Cambio del modelo: `state.ball` pasa a `state.balls` (lista). Se pierde la vida solo cuando cae la última pelota.
- Pelota lenta se combina con la dificultad de SPEC 03: la velocidad es la del nivel × 0,7, también al subir de nivel y al rebotar en la paleta.
- Dibujo: cápsulas con canvas, paleta ancha en tres trozos, todas las pelotas con el sprite, y en el HUD los efectos activos con su tiempo restante y hasta 5 pelotitas de vidas.
- Evento `powerup` en `state.events` al atrapar una cápsula (por ahora no suena: no hay asset).
- Pruebas nuevas en `tests/logic.test.js` y ajuste de las que usan `state.ball`.
- Actualizar `README.md` y `CLAUDE.md` (power-ups, estructura de estado, eventos).

**Fuera de alcance (para otras specs):**

- Más power-ups (láser, pelota de fuego, pegajosa, paleta corta, etc.) y power-ups negativos.
- Sonido al atrapar o perder una cápsula (no hay assets).
- Íconos propios de las cápsulas en un PNG nuevo: se dibujan con canvas.
- Puntos por atrapar una cápsula.
- Acumular distintos power-ups con tiempos sumados, o un tope de efectos simultáneos distinto del natural (ancha + lenta pueden estar activos a la vez).
- Aviso en pantalla al tomar un power-up, sacudida o destellos.
- Selector de qué power-ups caen, o probabilidades que cambien con el nivel de dificultad.
- Récord separado o puntaje distinto con power-ups activos.
- Varios mapas de ladrillos, ladrillos de varios golpes y ladrillos que sueltan siempre un power-up fijo.

## Modelo de datos

Convenciones: las de SPEC 01 (origen arriba a la izquierda, píxeles del canvas de 800×600, segundos, px/s, Y crece hacia abajo, ángulo desde la vertical).

Constantes nuevas en `CONFIG` (`logic.js`):

```js
CONFIG.powerups = {
  dropChance: 0.15,   // probabilidad de soltar una cápsula al romper un ladrillo
  fallSpeed: 150,     // px/s
  w: 48, h: 22,       // tamaño de la cápsula en px
  duration: 10,       // s que dura un efecto temporal (ancha, lenta)
  wideWidth: 162,     // ancho de la paleta con el efecto ancha (px); sin efecto rige CONFIG.paddle.w (108)
  slowFactor: 0.7,    // multiplicador de la velocidad de la pelota con el efecto lenta
  maxLives: 5,        // tope de vidas con vida extra
  maxBalls: 6,        // tope de pelotas con multibola
  splitAngleDeg: 20,  // ángulo que se separan las pelotas nuevas de la original
  // Orden y pesos del sorteo de tipo (suman 100). Ver `rollDrop`.
  types: [
    { type: 'wide',  weight: 30, letter: 'A', color: '#4aa8ff' },
    { type: 'multi', weight: 30, letter: 'M', color: '#ffd23f' },
    { type: 'slow',  weight: 30, letter: 'L', color: '#4ade80' },
    { type: 'life',  weight: 10, letter: 'V', color: '#ff4545' },
  ],
};
```

Cambios en `createState()`:

```js
state.balls = [{ x, y, vx, vy }]; // reemplaza a state.ball; siempre hay al menos una
state.powerups = [];              // cápsulas en caída: { type, x, y } (x, y: esquina superior izquierda)
state.timers = { wide: 0, slow: 0 }; // s restantes de cada efecto temporal; 0 = inactivo
state.rng = Math.random;          // fuente de azar; las pruebas la reemplazan por una secuencia fija
```

Funciones nuevas en `logic.js` (exportadas en `module.exports`):

| Función                         | Qué hace                                                                                                                       |
| ------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| `paddleWidth(state)`            | `CONFIG.powerups.wideWidth` si `timers.wide > 0`, si no `CONFIG.paddle.w`.                                                     |
| `ballSpeed(state)`              | `levelSpeed(state)`, por `slowFactor` si `timers.slow > 0`. Reemplaza a `levelSpeed` en `launch`, `collidePaddle` y `updateLevel`. |
| `rollDrop(state, brick)`        | Llama a `state.rng()`: si el valor es `< dropChance` llama otra vez para elegir el tipo y agrega la cápsula centrada en el ladrillo. |
| `pickType(r)`                   | Devuelve el tipo para `r` en `[0, 1)` según los pesos acumulados en el orden de `CONFIG.powerups.types`: `[0, 0,3)` ancha, `[0,3, 0,6)` multibola, `[0,6, 0,9)` lenta, `[0,9, 1)` vida extra. |
| `updatePowerups(state, dt)`     | Mueve las cápsulas, atrapa las que tocan la paleta (llama a `applyPowerup`) y elimina las que pasaron el borde inferior.        |
| `applyPowerup(state, type)`     | Aplica el efecto y agrega el evento `powerup`. Ver reglas.                                                                      |
| `updateTimers(state, dt)`       | Resta `dt` a cada temporizador activo (mínimo 0) y, al expirar, restaura el ancho o la velocidad.                              |
| `splitBalls(state)`             | Aplica multibola: por cada pelota en vuelo agrega dos pelotas a ±`splitAngleDeg`, hasta `maxBalls`.                            |

Reglas:

- Sorteo: `rollDrop` usa **siempre en este orden** `state.rng()` para decidir si cae (`< dropChance`) y, solo si cae, otra llamada para el tipo con `pickType`. Con `rng = () => 0` cae una cápsula `wide`.
- Se llama a `rollDrop` una vez por ladrillo roto, desde `step`, después de `collideBricks`.
- Cápsula: nace centrada en el ladrillo (`x = brick.x + brick.w / 2 − w / 2`, `y = brick.y + brick.h / 2 − h / 2`). Cada paso: `y += fallSpeed × dt`. Se atrapa si su rectángulo se superpone con el de la paleta (`x`, `CONFIG.paddle.y`, `paddleWidth`, `CONFIG.paddle.h`). Se elimina si `y > CONFIG.height`.
- `applyPowerup` por tipo:
  - `wide`: `timers.wide = duration` y la paleta cambia de ancho conservando su centro (`paddle.x = clamp(centro − ancho / 2, 0, 800 − ancho)`).
  - `slow`: `timers.slow = duration` y las pelotas en vuelo se reescalan a `ballSpeed(state)` con su misma dirección.
  - `multi`: llama a `splitBalls`.
  - `life`: `lives = min(maxLives, lives + 1)`.
- Al expirar `wide`, la paleta vuelve a 108 px conservando su centro y limitada al canvas. Al expirar `slow`, las pelotas en vuelo se reescalan a la velocidad del nivel.
- Una pelota en vuelo es la que tiene velocidad distinta de 0. `splitBalls` y los reescalados ignoran las pegadas a la paleta.
- `splitBalls`: para cada pelota en vuelo existente (la lista tal como estaba al tomar la cápsula), agrega una copia con el vector de velocidad rotado `+splitAngleDeg` y otra rotado `−splitAngleDeg`, misma posición y misma velocidad total. Se agregan en ese orden y se detiene al llegar a `maxBalls`.
- Con varias pelotas, `bounceWalls`, `collidePaddle` y `collideBricks` se aplican a cada una (ahora reciben la pelota como argumento). Cada pelota rompe como máximo un ladrillo por paso, y dos pelotas no rompen el mismo.
- Se elimina de `state.balls` toda pelota perdida (`isBallLost(ball)`). Si la lista queda vacía: `lives -= 1`; si quedan vidas la fase pasa a `ready` con una única pelota pegada a la paleta, y se borran `powerups` y `timers` (la paleta vuelve a 108 px); si no, fase `lost`.
- `updateLevel` reescala **todas** las pelotas en vuelo a `ballSpeed(state)` al subir de nivel.
- `state.events` suma `{ type: 'powerup' }` al atrapar. Sigue valiendo que `step` los vacía al empezar.
- `step` no actualiza cápsulas ni temporizadores en `paused`, `start` ni `ready`. En `won` y `lost` borra las cápsulas.

Orden dentro de `step` en `playing`: envejecer efectos de destrucción → `updateTimers` → mover y colisionar cada pelota (con `rollDrop` por cada ladrillo roto) → `updatePowerups` → quitar pelotas perdidas → victoria o pérdida de vida.

Estado visual (solo `game.js`):

- Cápsula: rectángulo redondeado de 48×22 en el color del tipo, borde negro de 2 px y la letra en monoespaciada, negrita y negra, centrada. Respaldo sin sprites: igual (no depende de la imagen).
- Paleta ancha: con el efecto activo se dibuja en tres trozos del sprite de 54×14 a escala 2×: tapa izquierda, centro estirado (sin suavizado) y tapa derecha, hasta sumar 162 px. El ancho de la tapa en la imagen se mide en el paso 4.
- HUD: a la derecha del nivel, `ANCHA 7s` y `LENTA 4s` solo mientras estén activos (segundos enteros hacia arriba). Pelotitas de vidas: hasta 5.

Archivos que cambian:

| Archivo                  | Cambio                                                                                                     |
| ------------------------ | ---------------------------------------------------------------------------------------------------------- |
| `logic.js`               | `CONFIG.powerups`, `state.balls`, `powerups`, `timers`, `rng`, ocho funciones nuevas y cambios en `step` y las colisiones. |
| `game.js`                | Dibujo de pelotas, cápsulas, paleta ancha y HUD; el ancho de la paleta sale de `paddleWidth(state)`.        |
| `tests/logic.test.js`    | Pruebas nuevas y ajuste de las que usan `state.ball`, `CONFIG.paddle.w` o las firmas de colisión.          |
| `README.md`, `CLAUDE.md` | Power-ups, estado nuevo (`balls`, `powerups`, `timers`, `rng`) y evento `powerup`.                          |

`sprites.js`, `audio.js`, `index.html` y `style.css` no cambian (salvo que el paso 4 deba exponer el ancho de la tapa de la paleta en `SPRITES`).

## Plan de implementación

1. **Refactor `ball` → `balls`, sin cambiar el comportamiento.** En `logic.js`, reemplazar `state.ball` por `state.balls` (una sola pelota), y que `bounceWalls`, `collidePaddle`, `collideBricks`, `isBallLost`, `attachBall` y `updateLevel` reciban o recorran la pelota. `step` recorre la lista y pierde la vida si queda vacía. Ajustar `game.js` (dibujo, pelota pegada, mouse) y las pruebas. Ejecutar `node tests/logic.test.js`. Prueba manual: el juego se juega igual que en SPEC 03.
2. **Configuración y ayudas, sin efecto visible.** Agregar `CONFIG.powerups`, `state.powerups`, `state.timers`, `state.rng`, `paddleWidth` y `ballSpeed`, y usarlas en lugar de `CONFIG.paddle.w` y `levelSpeed` en `movePaddle`, `attachBall`, `collidePaddle`, `launch` y `updateLevel` (con los temporizadores en 0 todo da igual que antes). En `game.js`, tomar el ancho de la paleta de `paddleWidth(state)` en el mouse y el teclado. Probar: con `timers` en 0, `paddleWidth` da 108 y `ballSpeed` da 420, 460, 500 y 540 según el nivel; con `timers.wide = 5` da 162; con `timers.slow = 5` el nivel 1 da 294.
3. **Cápsulas y vida extra.** Agregar `pickType`, `rollDrop`, `updatePowerups` y `applyPowerup` (solo `life` por ahora), cablear `step` (sorteo al romper, caída, atrapar, borrar al perder vida, ganar o perder) y el evento `powerup`. En `game.js`, dibujar las cápsulas y hasta 5 pelotitas de vida. Probar: `pickType` en los bordes de cada rango; con `rng = () => 0` romper un ladrillo agrega una cápsula `wide` centrada en él; con `rng = () => 0.99` no cae nada; la cápsula baja 150 px/s, se atrapa al tocar la paleta y desaparece al pasar el borde; en `paused` no se mueve; `life` suma 1 vida y no pasa de 5. Prueba manual: forzar `state.rng = () => 0.95` en la consola y atrapar una cápsula roja `V`.
4. **Paleta ancha y pelota lenta con temporizadores.** Agregar `updateTimers`, y completar `applyPowerup` para `wide` y `slow`: cambio de ancho conservando el centro, reescalado de las pelotas en vuelo, reinicio del tiempo al repetir, restauración al expirar y borrado de temporizadores al perder una vida. En `game.js`, dibujar la paleta ancha en tres trozos (medir primero el ancho de la tapa del sprite sobre la imagen) y mostrar `ANCHA n s` y `LENTA n s` en el HUD. Probar: `wide` deja la paleta en 162 px con el mismo centro y a los 10 s vuelve a 108; `slow` baja la velocidad total a 294 px/s en el nivel 1 y al expirar vuelve a 420 sin cambiar la dirección; tomar dos `wide` seguidas deja el temporizador en 10 (no en 20); subir de nivel con `slow` activo da 460 × 0,7 = 322 px/s; en `paused` los temporizadores no bajan; perder una vida los pone en 0. Prueba manual: `state.rng = () => 0` y `0.65` para ver ambas.
5. **Multibola.** Agregar `splitBalls` y conectarlo en `applyPowerup`. Probar: con una pelota en vuelo, tomar `multi` deja 3 pelotas, las dos nuevas rotadas ±20° y con la misma velocidad total; con 3 pelotas deja 6 y con 6 no agrega ninguna; con 5 pelotas agrega solo 1; las pelotas pegadas a la paleta no se dividen; perder una pelota con otras en juego no quita vida; perder la última sí; dos pelotas que tocan el mismo ladrillo en el mismo paso lo rompen una sola vez y el puntaje suma una vez; al subir de nivel se reescalan todas. Prueba manual: `state.rng = () => 0.35` y comprobar `state.balls.length` en la consola.
6. **Documentación.** En `README.md` y `CLAUDE.md`: describir los cuatro power-ups, sus valores, el estado nuevo (`balls`, `powerups`, `timers`, `rng`), el evento `powerup`, y quitar los power-ups de las listas de "fuera de alcance". Prueba manual: releer ambos archivos.

## Criterios de aceptación

- [X] `node tests/logic.test.js` termina con código de salida 0.
- [X] Abrir `index.html` con doble clic muestra el juego sin errores en la consola.
- [X] Con `state.rng = () => 0.99`, romper ladrillos nunca suelta cápsulas.
- [X] Con `state.rng = () => 0`, cada ladrillo roto suelta una cápsula `A` (paleta ancha) centrada en el ladrillo.
- [X] `pickType` devuelve `wide` para `0` y `0,29`, `multi` para `0,3` y `0,59`, `slow` para `0,6` y `0,89`, y `life` para `0,9` y `0,99`.
- [X] La cápsula cae a 150 px/s, se ve con su letra y su color, y desaparece al pasar el borde inferior sin quitar vidas ni puntos.
- [X] Atrapar una cápsula con la paleta la elimina y activa su efecto; una cápsula que pasa por el lado de la paleta sin tocarla no.
- [X] Paleta ancha: `paddleWidth(state)` es 162 durante 10 s y luego 108; el centro de la paleta no se mueve al cambiar el ancho; la paleta no sale del canvas ni con el mouse ni con el teclado.
- [X] Con la paleta ancha se dibuja una paleta de 162 px de ancho con las tapas del sprite, sin deformar las tapas ni usar suavizado.
- [X] Pelota lenta: en nivel 1 la velocidad total (`Math.hypot(vx, vy)`) es 294 px/s durante 10 s y luego 420; la dirección no cambia al reescalar.
- [X] Con pelota lenta activa, subir de nivel deja la velocidad en la del nuevo nivel × 0,7, y rebotar en la paleta también.
- [X] Tomar una segunda cápsula del mismo efecto temporal deja su temporizador en 10 s, no en 20.
- [X] Ancha y lenta pueden estar activas a la vez, cada una con su tiempo, y el HUD muestra `ANCHA n s` y `LENTA n s` mientras estén activas y nada cuando no.
- [X] Multibola: con una pelota en vuelo quedan 3, las dos nuevas a ±20° de la original y con su misma velocidad total; nunca hay más de 6.
- [X] Con varias pelotas en juego, perder una no quita vida; perder la última quita una vida y relanza con una sola pelota pegada a la paleta.
- [X] Vida extra suma 1 vida y nunca pasa de 5; el HUD dibuja hasta 5 pelotitas.
- [X] Al perder una vida se borran las cápsulas en caída y los temporizadores, y la paleta vuelve a 108 px.
- [X] Con `P` en medio de la caída de una cápsula y de un efecto activo, ambos quedan quietos y continúan al reanudar.
- [X] Al ganar o perder no quedan cápsulas en pantalla; al reiniciar con Espacio o Enter el estado vuelve a una pelota, 3 vidas, sin cápsulas ni temporizadores y paleta de 108 px.
- [X] Atrapar una cápsula agrega un evento `powerup` a `state.events` y no reproduce ningún sonido nuevo.
- [X] Rebotes, rotura, mute, niveles de dificultad (420, 460, 500 y 540 px/s y ×1, ×1,5, ×2, ×3), puntaje, victoria, derrota, pausa y animación de destrucción se comportan igual que en SPEC 03 cuando no hay power-ups.
- [X] El repo sigue sin `package.json`, `node_modules` ni referencias a CDN o librerías externas.

## Decisiones tomadas y descartadas

- **Sí:** cuatro power-ups (ancha, multibola, lenta, vida extra). Fue la elección del usuario; se recomendaban tres y la vida extra se sumó por ser trivial.
- **No:** láser, pelota de fuego u otros. Cada uno trae reglas propias (disparos, atravesar ladrillos) y puede ir en su propia spec.
- **Sí:** las cápsulas caen de ladrillos al azar. Es el esquema clásico del género y no obliga a marcar el mapa.
- **No:** ladrillos marcados fijos. Más determinista, pero obliga a tocar el mapa de SPEC 01.
- **Sí:** 15% por ladrillo y pesos 30/30/30/10. En una partida de 50 ladrillos caen unas 7 cápsulas, y la vida extra es rara.
- **Sí:** inyectar el azar con `state.rng` (por defecto `Math.random`). Se prueba en Node con una secuencia fija, sin PRNG propio ni semilla.
- **No:** un generador con semilla. Es más código y nadie pidió partidas reproducibles.
- **No:** decidir el sorteo en `game.js`. Rompe la regla de `CLAUDE.md` (reglas en `logic.js` con su prueba).
- **Sí:** cápsulas dibujadas con canvas (rectángulo con letra). Sin assets nuevos, sin dependencias, y la hoja no trae íconos.
- **No:** PNG propio de íconos o sprites reciclados de la hoja. Lo primero exige arte que no hay; lo segundo se confunde con los ladrillos y la pelota.
- **Sí:** efectos temporales de 10 s, y repetir el mismo reinicia el tiempo. Es simple de probar y evita que se acumulen sin límite.
- **No:** sumar tiempo al repetir, ni duración "hasta perder la vida". Lo primero necesita un tope; lo segundo deja la paleta ancha permanente y desbalancea el juego.
- **Sí:** paleta ancha de 162 px (1,5×), elegida por el usuario. Es un ancho que no existe en la hoja a escala 2× entera, así que se dibuja con tres trozos del sprite de 54×14 (tapas intactas y centro estirado).
- **No:** estirar el sprite entero a 162 px. Deforma las tapas rojas y rompe el criterio de pixel art nítido de SPEC 02.
- **No:** usar un sprite de la hoja a otro ancho (por ejemplo 216 o 324 px). Daría un efecto mucho más fuerte que el 1,5× elegido.
- **Sí:** pelota lenta ×0,7, aplicada sobre la velocidad del nivel (420 → 294 px/s). Compone con SPEC 03 y sigue siendo jugable. Reescala las pelotas en vuelo al tomarla y al expirar, igual que el cambio de nivel.
- **No:** multiplicar la velocidad dentro de `levelSpeed`. Esa función describe la tabla de dificultad; el factor temporal va en `ballSpeed`.
- **Sí:** multibola divide cada pelota en vuelo en 3 (±20°), con tope de 6. Es fácil de probar y evita el crecimiento exponencial.
- **No:** dividir cada pelota en 2 sin tope: degrada el rendimiento y no se puede probar bien.
- **Sí:** se pierde la vida solo al caer la última pelota. Es lo que hace útil a la multibola.
- **Sí:** vida extra con tope de 5. Sin tope el HUD no tiene dónde dibujar las pelotitas.
- **Sí:** al perder una vida se borran cápsulas y temporizadores. La partida vuelve a empezar desde `ready` y un efecto "viejo" sobre una pelota pegada no tendría sentido.
- **No:** conservar los efectos tras perder una vida. Premiaría perder la vida con un efecto bueno activo.
- **Sí:** el ladrillo que suelta la cápsula puntúa normal, y atrapar una cápsula no da puntos. Mantiene intactas las reglas de puntaje de SPEC 03.
- **Sí:** cada pelota resuelve como máximo un ladrillo por paso. Es la regla actual aplicada por pelota.
- **Sí:** el evento `powerup` existe, pero no suena. Deja listo el enganche para cuando haya un sonido, sin generar audio con osciladores (otra decisión de diseño, como en SPEC 03).
- **Sí:** el refactor de `ball` a `balls` va solo en el paso 1, sin cambios de comportamiento, para que un fallo de las pruebas apunte al refactor y no a los power-ups.
- **Sí:** mantener `step` como única entrada de la simulación, con cápsulas y temporizadores congelados en `paused`.

## Riesgos identificados

| Riesgo                                                                                                       | Mitigación                                                                                                                              |
| ------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------- |
| El refactor de `ball` a `balls` rompe muchas pruebas de SPEC 01 a 03 a la vez.                               | El paso 1 es solo el refactor, con las pruebas ajustadas por separado antes de agregar nada.                                             |
| Cambia la firma pública de `bounceWalls`, `collidePaddle`, `collideBricks`, `isBallLost` y `attachBall`.      | Las pruebas se actualizan en el paso 1. `game.js` solo usa `step`, `launch`, `restart` y `movePaddle` (verificar al hacerlo).            |
| El ancho de la paleta está en varias funciones (`movePaddle`, `attachBall`, `collidePaddle`, mouse en `game.js`). | El paso 2 reemplaza todos los usos de `CONFIG.paddle.w` por `paddleWidth(state)` y se verifica con una búsqueda que no quede ninguno.   |
| La paleta ancha en tres trozos se ve mal si el ancho de la tapa se mide mal.                                  | El paso 4 mide la tapa sobre la imagen antes de dibujar y lo prueba a ojo con la paleta ancha en pantalla.                               |
| Multibola con la pelota lenta o un cambio de nivel deja velocidades inconsistentes.                           | Una sola función `ballSpeed` decide la velocidad y el reescalado usa la dirección actual de cada pelota; hay prueba con todos los casos.  |
| Pelotas que rompen el mismo ladrillo en el mismo paso suman puntaje dos veces.                                | `collideBricks` busca ladrillos vivos y se llama una pelota después de la otra, así que el segundo no lo encuentra; tiene su prueba.    |
| A 540 px/s con varias pelotas, alguna atraviesa un ladrillo.                                                 | Sin cambios respecto de SPEC 03: `maxDt` de 1/30 s da 18 px por paso, menos que la altura (32) y el ancho (64) del ladrillo.             |
| `state.rng` es una función dentro del estado y `createState()` ya no es un dato puro.                        | Acotado: no se serializa el estado en ningún lado. Se documenta en `CLAUDE.md`.                                                         |
| Una cápsula cae justo donde está la paleta al romperse el ladrillo y se atrapa sin que se vea.                | Es posible solo si la pelota rompe un ladrillo de la fila 5 con la paleta pegada abajo; la cápsula nace a más de 300 px de la paleta. Sin acción. |

## Qué **no** está en esta spec

- Más power-ups (láser, pelota de fuego, pegajosa) ni power-ups negativos.
- Sonido de cápsulas o power-ups, e íconos propios en un PNG.
- Puntos por atrapar cápsulas, y cambios en las reglas de puntaje o dificultad.
- Probabilidades que dependan del nivel, y ladrillos que sueltan un power-up fijo.
- Aviso en pantalla, sacudida u otros efectos visuales al tomar un power-up.
- Selector de dificultad, récord por dificultad, varios mapas y ladrillos de varios golpes.

Cada uno de esos, si llega, va en su propia spec.

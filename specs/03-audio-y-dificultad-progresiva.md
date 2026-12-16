# SPEC 03 — Audio de rebote y rotura, y dificultad progresiva por ladrillos rotos

> **Status:** Implementado
> **Depends on:** SPEC 01, SPEC 02
> **Date:** 2026-12-16
> **Objective:** Reproducir los sonidos `ball-bounce.mp3` y `break-sound.mp3` en los rebotes y roturas (con mute en la tecla `M`) y hacer que la velocidad de la pelota y el multiplicador de puntaje suban solos en 4 niveles según los ladrillos rotos.

---

## Por qué existe esta spec

El juego es mudo y siempre tiene la misma dificultad: a los 5 ladrillos o a los 45 la pelota va a 420 px/s y cada ladrillo vale lo mismo. `assets/sounds/` ya trae los dos sonidos que el MVP y SPEC 02 dejaron fuera, y la dificultad se puede mover con solo dos parámetros que ya existen (velocidad de la pelota y puntaje).

Son dos funciones distintas, pero chicas, y las dos necesitan que `logic.js` avise a `game.js` de lo que pasó en cada paso (rebote, rotura, subida de nivel). Por eso van juntas: el mecanismo de `state.events` se diseña una vez.

Las reglas de `CLAUDE.md` se mantienen: las reglas nuevas (niveles, multiplicador, eventos) viven en `logic.js` con su prueba, y `game.js` solo las conecta con el navegador. El audio, que solo existe en el navegador, vive en un archivo nuevo `audio.js`.

## Alcance

**Dentro:**

- Sonido de rebote (`ball-bounce.mp3`) al rebotar la pelota en una pared, el techo o la paleta.
- Sonido de rotura (`break-sound.mp3`) al romper un ladrillo. Ese choque **no** reproduce además el de rebote.
- Tecla `M` para silenciar y reactivar el sonido. El estado se guarda en `localStorage` (con respaldo en memoria, igual que el récord) y se muestra en el HUD.
- Desbloqueo del audio con el primer gesto del usuario. Si el navegador lo bloquea o los archivos no cargan, el juego sigue sin sonido y sin errores en consola.
- 4 niveles de dificultad que suben solos según los ladrillos rotos en la partida, cada uno con velocidad de pelota y multiplicador de puntaje propios.
- El nivel se conserva al perder una vida y se reinicia al reiniciar la partida.
- Etiqueta del nivel en el HUD, por ejemplo `NIVEL 2 ×1,5`.
- Mecanismo `state.events` en `logic.js` para que `game.js` sepa qué sonar.
- Pruebas nuevas en `tests/logic.test.js` y ajuste de las que fijan puntaje o velocidad.
- Actualizar `README.md` y `CLAUDE.md` (controles, estructura, sonidos).

**Fuera de alcance (para otras specs):**

- Selector de dificultad (fácil/normal/difícil) en la pantalla de inicio.
- Cambiar el ancho de la paleta, las vidas o el mapa según el nivel.
- Aviso en pantalla al subir de nivel (solo cambia la etiqueta del HUD).
- Sonidos de victoria, derrota o vida perdida, y música de fondo (no hay assets).
- Control de volumen.
- Récord separado por dificultad.
- Varios niveles de mapa, power-ups y ladrillos de varios golpes.

## Modelo de datos

Constantes nuevas en `CONFIG` (`logic.js`):

```js
// Niveles de dificultad. `minBroken` es la cantidad de ladrillos rotos desde la cual rige el nivel.
difficulty: [
  { minBroken: 0,  speed: 420, multiplier: 1 },   // nivel 1 (sin cambios respecto de SPEC 01)
  { minBroken: 10, speed: 460, multiplier: 1.5 }, // nivel 2
  { minBroken: 20, speed: 500, multiplier: 2 },   // nivel 3
  { minBroken: 35, speed: 540, multiplier: 3 },   // nivel 4
],
```

`CONFIG.ball.speed` pasa a ser la velocidad del nivel 1 y se reemplaza en las reglas por `levelSpeed(state)`.

Estado nuevo en `createState()`:

```js
state.level = 1;   // 1 a 4, derivado de los ladrillos rotos; nunca baja
state.events = []; // eventos del último paso: { type: 'bounce' | 'break' | 'levelup' }
```

Funciones nuevas en `logic.js` (exportadas para las pruebas):

```js
levelForBroken(broken)  // → 1..4 según CONFIG.difficulty
levelSpeed(state)       // → CONFIG.difficulty[state.level - 1].speed
levelMultiplier(state)  // → CONFIG.difficulty[state.level - 1].multiplier
```

Reglas:

- `broken` = ladrillos con `alive === false`.
- Al romper un ladrillo, su puntaje es `brick.points × multiplicador del nivel vigente antes de romperlo`. Después se recalcula el nivel.
- Si el nivel sube: la velocidad de la pelota en vuelo se reescala a la del nuevo nivel manteniendo su dirección, y se agrega el evento `levelup`.
- Lanzar la pelota y rebotar en la paleta usan `levelSpeed(state)`.
- Con multiplicadores 1, 1,5, 2 y 3 y puntos base múltiplos de 10, el puntaje siempre es entero (el más chico es 10 × 1,5 = 15).
- `step` vacía `state.events` al empezar cada paso. `game.js` los lee después de llamar a `step`. `restart()` y `createState()` los dejan vacíos.
- Eventos: `bounce` al rebotar en pared, techo o paleta; `break` al romper un ladrillo; `levelup` al subir de nivel.

Estado del audio (`audio.js`, solo navegador):

```js
const SOUND_FILES = {
  bounce: 'assets/sounds/ball-bounce.mp3',
  break: 'assets/sounds/break-sound.mp3',
};
// API global: playSound(name), toggleMute(), isMuted()
```

Persistencia: clave `brickbounce:muted:v1` en `localStorage`, valor `'1'` (silenciado) o `'0'`. Si falta o falla, arranca con sonido activado y vive en memoria.

Convenciones: las de SPEC 01 (píxeles, segundos, px/s, ángulo desde la vertical). No hay otros datos nuevos.

## Plan de implementación

1. En `logic.js`, agregar `CONFIG.difficulty`, `state.level`, `state.events` y las funciones `levelForBroken`, `levelSpeed` y `levelMultiplier`; exportarlas. Probar: `levelForBroken` da 1 con 0 y 9, 2 con 10 y 19, 3 con 20 y 34, 4 con 35 y 50; `levelSpeed` y `levelMultiplier` devuelven los valores de la tabla; el estado inicial tiene `level` 1 y `events` vacío. Ejecutar `node tests/logic.test.js`.
2. En `logic.js`, usar `levelSpeed(state)` en `launch` y `collidePaddle` en lugar de `CONFIG.ball.speed`, y multiplicar el puntaje por `levelMultiplier(state)` en `collideBricks`. Ajustar las pruebas de SPEC 01 y SPEC 02 que asumen 420 px/s o puntaje fijo si el nivel sube dentro de la prueba. Probar: con `level` 1 todo da lo mismo que antes; con `level` 3 un ladrillo de la fila 0 suma 100.
3. En `logic.js`, subir el nivel al romper ladrillos: recalcular `state.level` con `levelForBroken`, reescalar la velocidad de la pelota en vuelo y agregar el evento `levelup`. Probar: al romper el ladrillo número 10 el nivel pasa a 2, la velocidad total de la pelota es 460 px/s con la misma dirección y hay un evento `levelup`; perder una vida no baja el nivel; `restart()` vuelve a nivel 1 con la velocidad de 420 px/s al lanzar.
4. En `logic.js`, emitir `bounce` y `break` desde `bounceWalls`, `collidePaddle` y `collideBricks`, y vaciar `state.events` al empezar `step`. Probar: un rebote en la pared izquierda, en el techo y en la paleta agregan un evento `bounce`; romper un ladrillo agrega `break` y ningún `bounce` por ese mismo choque; un paso sin choques deja `events` vacío; en `paused` no se agregan eventos.
5. Crear `audio.js` con `SOUND_FILES`, `playSound`, `toggleMute` e `isMuted`. Los sonidos son mutuamente excluyentes: un sonido nuevo corta el que esté sonando y arranca desde el principio. Atrapa la promesa rechazada de `play()`. Lee y guarda `brickbounce:muted:v1` con respaldo en memoria. Agregarlo a `index.html` entre `sprites.js` y `game.js`. Prueba manual: en la consola, `playSound('bounce')` suena tras un clic en la página; con los mp3 bloqueados no hay errores.
6. En `game.js`, después de cada `step`, recorrer `state.events` y llamar a `playSound('bounce')` o `playSound('break')` (`levelup` no suena). Conectar la tecla `M` a `toggleMute()` en cualquier fase. Prueba manual: se oye rebote en paredes y paleta, y rotura al romper un ladrillo, sin que suenen los dos a la vez; con `M` se silencia y vuelve; al recargar se conserva el estado.
7. En `game.js`, mostrar en el HUD la etiqueta `NIVEL n ×m` (con coma decimal, p. ej. `×1,5`) y el estado del sonido (`SONIDO: SI` / `SONIDO: NO`, tecla `M`). Agregar `M` a la ayuda de la pantalla de inicio. Prueba manual: la etiqueta cambia al romper el ladrillo 10, 20 y 35 y vuelve a `NIVEL 1 ×1` al reiniciar.
8. En `README.md` y `CLAUDE.md`: agregar `audio.js` a la estructura, la tecla `M`, la clave `brickbounce:muted:v1`, la tabla de niveles y quitar los sonidos de la lista de assets sin uso. Prueba manual: releer ambos archivos.

## Criterios de aceptación

- [X] `node tests/logic.test.js` termina con código de salida 0.
- [X] Abrir `index.html` con doble clic muestra el juego sin errores en la consola.
- [X] La pelota rebota en una pared, el techo o la paleta y se oye `ball-bounce.mp3`.
- [X] Al romper un ladrillo se oye `break-sound.mp3` y no se oye además el de rebote.
- [X] Con `M` el sonido se silencia y se reactiva en cualquier fase, y el HUD muestra `SONIDO: NO` / `SONIDO: SI`.
- [X] Tras silenciar y recargar la página, el sonido sigue silenciado.
- [X] Con los archivos `.mp3` inexistentes o bloqueados el juego se juega igual, sin sonido y sin errores en la consola.
- [X] Con `localStorage` bloqueado, `M` sigue funcionando durante la sesión.
- [X] En `paused` no suena nada.
- [X] El juego empieza en `NIVEL 1 ×1` y la pelota se lanza a 420 px/s, igual que antes.
- [X] Al romper el ladrillo 10, 20 y 35 el HUD pasa a `NIVEL 2 ×1,5`, `NIVEL 3 ×2` y `NIVEL 4 ×3`.
- [X] Las velocidades totales de la pelota en los niveles 1 a 4 son 420, 460, 500 y 540 px/s (`Math.hypot(ball.vx, ball.vy)` en la consola).
- [X] Un ladrillo de la fila 0 suma 50, 75, 100 y 150 puntos en los niveles 1 a 4.
- [X] El puntaje es siempre un número entero.
- [X] Perder una vida no baja el nivel, y la pelota relanzada sale con la velocidad de ese nivel.
- [X] Reiniciar con Espacio o Enter vuelve a `NIVEL 1 ×1` y a 420 px/s.
- [X] Subir de nivel no cambia la dirección de la pelota en vuelo.
- [X] Vidas, victoria, derrota, pausa y animación de destrucción se comportan igual que en SPEC 01 y SPEC 02.
- [X] El repo sigue sin `package.json`, `node_modules` ni referencias a CDN o librerías externas.

## Decisiones tomadas y descartadas

- **Sí:** una sola spec para audio y dificultad. Son chicas y comparten el mecanismo de eventos.
- **No:** dos specs separadas. Habría que diseñar `state.events` en la primera y reusarlo en la segunda sin ganar nada de revisión.
- **Sí:** la dificultad sube sola según los ladrillos rotos. Fue la decisión del usuario.
- **No:** selector de dificultad en la pantalla de inicio. Es otro diseño (varias tablas, persistencia de la elección) y queda para otra spec si se quiere.
- **Sí:** 4 escalones en 10, 20 y 35 ladrillos rotos. Los dos primeros llegan rápido para que se note el cambio y el último deja unos 15 ladrillos con la pelota a 540 px/s.
- **Sí:** varían velocidad de la pelota y multiplicador de puntaje. Son los dos parámetros elegidos; paleta y vidas no cambian.
- **Sí:** multiplicadores 1, 1,5, 2 y 3. Con puntos base múltiplos de 10 el puntaje queda entero.
- **No:** redondear el puntaje. No hace falta con esos valores.
- **Sí:** el ladrillo que provoca la subida de nivel puntúa con el multiplicador anterior. La regla es simple de probar: el multiplicador es el vigente en el momento del golpe.
- **Sí:** el nivel se conserva al perder una vida. Depende solo de los ladrillos rotos, es monótono y fácil de probar.
- **No:** bajar el nivel o volver al 1 al perder una vida. Añade una regla más sin que se haya pedido.
- **Sí:** reescalar la velocidad en vuelo al subir de nivel, manteniendo la dirección. Si no, el cambio solo se notaría en el siguiente rebote en la paleta.
- **Sí:** nivel 1 idéntico al de SPEC 01 (420 px/s, ×1). Las pruebas y el comportamiento existentes no cambian mientras no se rompan 10 ladrillos.
- **Sí:** el récord sigue siendo uno solo, con la clave `brickbounce:highscore:v1`. Los puntajes nuevos son mayores que los de antes (hasta unos 3× en el tramo final), así que un récord viejo es más fácil de superar. Se acepta.
- **No:** récord por dificultad. Aquí la dificultad no se elige, sube durante la partida.
- **Sí:** `state.events` en `logic.js`, vaciado al empezar cada `step`. Mantiene la regla de `CLAUDE.md` (lógica pura con prueba) y `logic.js` sigue sin tocar el DOM ni el audio.
- **No:** llamar a `playSound` desde `logic.js`. Rompería su carga en Node.
- **Sí:** al romper un ladrillo suena solo la rotura. Dos sonidos superpuestos en cada golpe saturan.
- **Sí:** sonidos mutuamente excluyentes: un `Audio` por sonido y un sonido nuevo corta el que esté sonando. Fue un ajuste del usuario durante la implementación (reemplaza la decisión original de un clon por reproducción, que permitía superponerlos).
- **No:** ignorar el sonido nuevo mientras otro suena. Se pierden eventos y se oye el golpe viejo en vez del actual.
- **Sí:** `Audio` con rutas relativas, sin Web Audio. Funciona con `file://` y no necesita descargar ni decodificar a mano.
- **Sí:** `M` silencia y se recuerda en `localStorage` con respaldo en memoria. Mismo patrón que el récord.
- **No:** sonidos de victoria, derrota o vida perdida, ni música. No hay assets y generarlos con osciladores es otra decisión de diseño.
- **No:** aviso en pantalla al subir de nivel. La etiqueta del HUD alcanza y evita más código en `game.js`.
- **Sí:** archivo nuevo `audio.js`, script clásico cargado antes de `game.js`. Coincide con la arquitectura de `CLAUDE.md`.

## Riesgos identificados

| Riesgo                                                                                  | Mitigación                                                                                                                         |
| --------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| El navegador bloquea el audio hasta que el usuario interactúa.                          | El juego arranca con Espacio o clic, que es un gesto válido. Se atrapa el rechazo de `play()` y el juego sigue mudo sin errores.   |
| Los archivos `.mp3` no existen o no cargan.                                             | `playSound` no lanza nunca. Se prueba renombrando la carpeta `assets/sounds`.                                                      |
| La pelota atraviesa un ladrillo a 540 px/s: con `maxDt` de 1/30 s avanza 18 px por paso, más que su diámetro (16). | Los ladrillos miden 32 px de alto y 64 de ancho, más que 18 px, así que el paso no los salta. El paso 3 agrega una prueba a 540 px/s con `maxDt` contra un ladrillo; si falla, bajar `maxDt` en esta spec. |
| Cambios de nivel en medio de un paso dejan la pelota con velocidad inconsistente.       | El reescalado usa la velocidad total y la dirección actuales; se prueba que la norma sea la del nivel y que el ángulo no cambie.   |
| Los puntajes de partidas antiguas y de las nuevas no son comparables en el récord.      | Decisión aceptada (ver Decisiones). Si molesta, una spec futura puede versionar la clave del récord.                               |
| Los sonidos se cortan entre sí en rebotes muy seguidos.                                 | Es lo pedido (un solo sonido a la vez). El último evento siempre se oye; la cadencia depende de la física.                         |

## Qué **no** está en esta spec

- Selector de dificultad, récord por dificultad y cambios de paleta o vidas por nivel.
- Sonidos de victoria, derrota o vida perdida, música y control de volumen.
- Aviso en pantalla al subir de nivel.
- Más niveles de mapa, power-ups y ladrillos de varios golpes.

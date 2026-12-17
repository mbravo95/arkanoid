# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Estado del proyecto
"Brick Bounce" es un juego original de romper ladrillos (paleta, pelota, ladrillos) hecho con HTML, CSS y JavaScript puros (ver README.md). El MVP de `specs/01-mvp-brick-bounce.md` está implementado: un mapa de 10×5 ladrillos, 3 vidas, puntaje, récord en `localStorage`, pausa y pantallas de inicio, victoria y derrota. La spec `specs/02-animacion-destruccion-ladrillos.md` lo dibuja con los sprites de la hoja (escala 2×) y anima la destrucción de ladrillos. La spec `specs/03-audio-y-dificultad-progresiva.md` agrega sonido (rebote y rotura, tecla `M`) y 4 niveles de dificultad que suben con los ladrillos rotos. La spec `specs/04-power-ups.md` agrega cápsulas que caen de los ladrillos (paleta ancha, multibola, pelota lenta y vida extra). La spec `specs/05-pantallas-de-ladrillos.md` suma 4 pantallas sucesivas con mapas distintos (rectángulo, pirámide, ajedrez y columnas) y la fase `cleared`. Las specs siguientes viven en `specs/`.

## Arquitectura
Scripts clásicos (sin módulos ES, porque `file://` los bloquea). `index.html` carga `logic.js`, `sprites.js`, `audio.js` y `game.js`, en ese orden; comparten el ámbito global.
- `logic.js`: constantes (`CONFIG`), estado y reglas puras, sin DOM. Exporta con `module.exports` si existe, para poder probarlo en Node. Aquí van las reglas del juego (`step`, `launch`, `restart`, colisiones, rebotes, récord), el estado de los efectos de destrucción (`state.effects`, `effectFrame`), los mapas y pantallas (`CONFIG.maps`, `createBricks(mapIndex)`, `state.screen`, `hasClearedScreen`, `nextScreen`), los niveles de dificultad (`CONFIG.difficulty`, `state.level`, `levelForBroken`, `levelSpeed`, `levelMultiplier`), los power-ups (`CONFIG.powerups`, `state.balls`, `state.powerups`, `state.timers`, `state.rng`, `paddleWidth`, `ballSpeed`, `pickType`, `rollDrop`, `updatePowerups`, `applyPowerup`, `updateTimers`, `splitBalls`, `resetPowerups`) y los eventos de sonido (`state.events`).
- `sprites.js`: carga la hoja de sprites y define el mapa de coordenadas (`SPRITES`, con las piezas de la paleta ancha) y `drawSprite`. Solo navegador. `spritesLoaded` indica si la imagen cargó; si no, `game.js` dibuja rectángulos de color.
- `audio.js`: `playSound`, `toggleMute` e `isMuted`. Solo navegador. Suena un solo sonido a la vez (uno nuevo corta el anterior) y nunca lanza errores si el audio falla. El silencio se guarda en `localStorage`, con respaldo en memoria.
- `game.js`: todo lo que toca el navegador: canvas y dibujo con sprites, teclado y mouse, bucle con `requestAnimationFrame`, `localStorage` (con respaldo en memoria si falla), la pausa con `P`, el silencio con `M` y el HUD. Lee `state.events` después de cada `step` para reproducir sonidos. Usa las funciones de `logic.js` como globales.
- `style.css`: fondo, centrado del canvas y tipografía.
- `tests/logic.test.js`: pruebas de `logic.js` con `node:assert`, sin librerías.
- `assets/`: `spritesheet-breakout.png` es la hoja que usa el juego. `sounds/ball-bounce.mp3` y `sounds/break-sound.mp3` los usa `audio.js`. `spritesheet.js` (sus nombres de color no coinciden con la imagen) no se usa.

## Convenciones del juego
- Canvas de 800×600. Origen arriba a la izquierda, Y crece hacia abajo. Unidades en píxeles y segundos; velocidades en px/s.
- El ángulo se mide desde la vertical: `0` es recto hacia arriba y el positivo es hacia la derecha.
- El movimiento depende del tiempo (`dt`), no de los cuadros. `step` limita `dt` a `CONFIG.maxDt` para que la pelota no atraviese ladrillos.
- Fases del estado: `start`, `ready`, `playing`, `paused`, `cleared`, `won`, `lost`.
- Pantallas: 4 mapas fijos en `CONFIG.maps` (matrices de 5 filas × 10 caracteres, `#` ladrillo y `.` hueco; 50, 30, 25 y 34 ladrillos). «Pantalla» (`state.screen`, 1 a 4) es el mapa y «nivel» es la dificultad. Al romper el último ladrillo se pasa a `cleared` (o a `won` en la pantalla 4): las pelotas se quedan quietas, se borran las cápsulas y los temporizadores no bajan. `nextScreen(state)` (Espacio, Enter o clic, solo en `cleared`) carga la pantalla siguiente en `ready`: conserva puntaje, vidas y centro de la paleta, y borra efectos de destrucción y power-ups con `resetPowerups` (una sola pelota pegada, paleta a 108 px, temporizadores en 0, nivel 1). `restart()` vuelve a la pantalla 1. Pasar a `cleared` no actualiza el récord.
- Pixel art a escala 2× entera con el suavizado del contexto desactivado: ladrillo 64×32, paleta 108×28, pelota 16×16. Las coordenadas de la hoja viven en `sprites.js`.
- Dificultad: 4 niveles según el porcentaje de ladrillos rotos del mapa (0%, 20%, 40% y 70%, umbral `Math.ceil(total × minPercent / 100)`; en la pantalla de 50 ladrillos son 0, 10, 20 y 35; en las de 30, 25 y 34 son 6/12/21, 5/10/18 y 7/14/24, vía `levelForBroken(broken, total)`): pelota a 420, 460, 500 y 540 px/s y puntaje ×1, ×1,5, ×2 y ×3. El nivel nunca baja durante una pantalla y vuelve a 1 al cambiar de pantalla y al reiniciar.
- Power-ups: al romper un ladrillo, 15% de soltar una cápsula (tipo con pesos 30/30/30/10: `wide` 162 px, `multi` ×3 pelotas a ±20° con tope de 6, `slow` ×0,7, `life` +1 con tope de 5). Cae a 150 px/s. `wide` y `slow` duran 10 s, repetirlos reinicia el tiempo. Cápsulas y temporizadores se congelan en `paused` y se borran al perder una vida, completar una pantalla, ganar o perder. La vida solo se pierde cuando cae la última pelota.
- Estado de power-ups: `state.balls` (lista, siempre al menos una; ya no existe `state.ball`), `state.powerups` (`{ type, x, y }`), `state.timers` (`{ wide, slow }`) y `state.rng` (azar inyectable: `Math.random` por defecto, secuencia fija en las pruebas; hace que el estado no sea serializable). Las reglas usan `paddleWidth(state)` y `ballSpeed(state)`, no `CONFIG.paddle.w` ni `levelSpeed` directos.
- Las cápsulas y la paleta ancha se dibujan con canvas y con tres trozos del sprite, sin assets nuevos.
- `logic.js` emite `state.events` (`bounce`, `break`, `levelup`, `powerup`); `step` los vacía al empezar. Romper un ladrillo emite solo `break`. `powerup` (al atrapar una cápsula) todavía no suena. `logic.js` nunca llama al audio.
- Claves en `localStorage`: récord `brickbounce:highscore:v1`, silencio `brickbounce:muted:v1`.
- Las reglas nuevas van en `logic.js` con su prueba. `game.js` solo conecta esas reglas con el navegador.

## Restricciones
- Cero dependencias: nada de npm, bundlers, frameworks ni librerías de CDN. Solo archivos estáticos que se abren directo en el navegador.
- Debe ser un juego original del género: no copiar el nombre, los niveles, el arte ni la estética de Arkanoid.
- El arte es la hoja de Petraheim (`assets/spritesheet-breakout.png`): hay que mostrar su crédito (pantalla de inicio y `README.md`). No tiene licencia declarada.

## Ejecutar
No hay build ni lint.
- Jugar: abrir `index.html` en un navegador con doble clic (o servirlo con un servidor estático cualquiera). Controles: flechas, `A`/`D` o mouse para mover; Espacio o clic para empezar y lanzar; `P` pausa; `M` silencia o activa el sonido; Espacio, Enter o clic pasan a la pantalla siguiente en `cleared`; Espacio o Enter reinician tras ganar o perder.
- Pruebas: `node tests/logic.test.js` (termina con código 0 si todo pasa). Solo cubren `logic.js`; `game.js` se prueba a mano en el navegador.
- Ver la fase actual: en la consola del navegador, `state.phase`.

## Skills del proyecto
- `.claude/skills/neko`: modo de respuesta "gato" (respuestas muy cortas con "neko", "miau" o 🐱). Solo se activa si el usuario lo pide.

# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Estado del proyecto
"Brick Bounce" es un juego original de romper ladrillos (paleta, pelota, ladrillos) hecho con HTML, CSS y JavaScript puros (ver README.md). El MVP de `specs/01-mvp-brick-bounce.md` está implementado: un nivel de 10×5 ladrillos, 3 vidas, puntaje, récord en `localStorage`, pausa y pantallas de inicio, victoria y derrota. La spec `specs/02-animacion-destruccion-ladrillos.md` lo dibuja con los sprites de la hoja (escala 2×) y anima la destrucción de ladrillos. Las specs siguientes viven en `specs/`.

## Arquitectura
Scripts clásicos (sin módulos ES, porque `file://` los bloquea). `index.html` carga `logic.js`, `sprites.js` y `game.js`, en ese orden; comparten el ámbito global.
- `logic.js`: constantes (`CONFIG`), estado y reglas puras, sin DOM. Exporta con `module.exports` si existe, para poder probarlo en Node. Aquí van las reglas del juego (`step`, `launch`, `restart`, colisiones, rebotes, récord) y el estado de los efectos de destrucción (`state.effects`, `effectFrame`).
- `sprites.js`: carga la hoja de sprites y define el mapa de coordenadas (`SPRITES`) y `drawSprite`. Solo navegador. `spritesLoaded` indica si la imagen cargó; si no, `game.js` dibuja rectángulos de color.
- `game.js`: todo lo que toca el navegador: canvas y dibujo con sprites, teclado y mouse, bucle con `requestAnimationFrame`, `localStorage` (con respaldo en memoria si falla) y la pausa con `P`. Usa las funciones de `logic.js` como globales.
- `style.css`: fondo, centrado del canvas y tipografía.
- `tests/logic.test.js`: pruebas de `logic.js` con `node:assert`, sin librerías.
- `assets/`: `spritesheet-breakout.png` es la hoja que usa el juego. `spritesheet.js` (sus nombres de color no coinciden con la imagen) y los sonidos no se usan.

## Convenciones del juego
- Canvas de 800×600. Origen arriba a la izquierda, Y crece hacia abajo. Unidades en píxeles y segundos; velocidades en px/s.
- El ángulo se mide desde la vertical: `0` es recto hacia arriba y el positivo es hacia la derecha.
- El movimiento depende del tiempo (`dt`), no de los cuadros. `step` limita `dt` a `CONFIG.maxDt` para que la pelota no atraviese ladrillos.
- Fases del estado: `start`, `ready`, `playing`, `paused`, `won`, `lost`.
- Pixel art a escala 2× entera con el suavizado del contexto desactivado: ladrillo 64×32, paleta 108×28, pelota 16×16. Las coordenadas de la hoja viven en `sprites.js`.
- Clave del récord en `localStorage`: `brickbounce:highscore:v1`.
- Las reglas nuevas van en `logic.js` con su prueba. `game.js` solo conecta esas reglas con el navegador.

## Restricciones
- Cero dependencias: nada de npm, bundlers, frameworks ni librerías de CDN. Solo archivos estáticos que se abren directo en el navegador.
- Debe ser un juego original del género: no copiar el nombre, los niveles, el arte ni la estética de Arkanoid.
- El arte es la hoja de Petraheim (`assets/spritesheet-breakout.png`): hay que mostrar su crédito (pantalla de inicio y `README.md`). No tiene licencia declarada.

## Ejecutar
No hay build ni lint.
- Jugar: abrir `index.html` en un navegador con doble clic (o servirlo con un servidor estático cualquiera). Controles: flechas, `A`/`D` o mouse para mover; Espacio o clic para empezar y lanzar; `P` pausa; Espacio o Enter reinicia tras ganar o perder.
- Pruebas: `node tests/logic.test.js` (termina con código 0 si todo pasa). Solo cubren `logic.js`; `game.js` se prueba a mano en el navegador.
- Ver la fase actual: en la consola del navegador, `state.phase`.

## Skills del proyecto
- `.claude/skills/neko`: modo de respuesta "gato" (respuestas muy cortas con "neko", "miau" o 🐱). Solo se activa si el usuario lo pide.

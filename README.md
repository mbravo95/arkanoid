# Brick Bounce

Juego original de romper ladrillos (paleta, pelota y ladrillos) hecho con HTML, CSS y JavaScript puros. Cero dependencias: no usa npm, bundlers, frameworks ni librerías de CDN. Se abre directo en el navegador.

> Es un juego original del género. No copia el nombre, los niveles, el arte ni la estética de Arkanoid. El arte es la hoja de sprites de Petraheim (ver [Créditos](#créditos)).

## Estado

El MVP de [`specs/01-mvp-brick-bounce.md`](specs/01-mvp-brick-bounce.md) está **implementado** (pasos 1 a 10 del plan):

- Un nivel con una grilla fija de 10 columnas × 5 filas (50 ladrillos de 1 golpe, 5 colores).
- Paleta controlada con teclado o mouse.
- Pelota a velocidad constante (420 px/s) con rebote en la paleta según el punto de impacto (hasta 60° desde la vertical).
- 3 vidas, puntaje por fila (50, 40, 30, 20 y 10 puntos, de arriba hacia abajo), victoria y derrota.
- Pantalla de inicio, pausa y pantallas de victoria y derrota con reinicio.
- Récord guardado en `localStorage`, con respaldo en memoria si el navegador lo bloquea.
- Lógica pura separada del navegador y cubierta por 65 pruebas en Node.

La spec [`specs/02-animacion-destruccion-ladrillos.md`](specs/02-animacion-destruccion-ladrillos.md) suma:

- Ladrillos, paleta, pelota y vidas dibujados con los sprites de la hoja, a escala 2× y sin suavizado (ladrillo 64×32, paleta 108×28, pelota 16×16).
- Animación de destrucción de 0,4 s con 6 cuadros de la hoja por cada ladrillo roto. Se congela en pausa y se borra al reiniciar.
- HUD y pantallas con tipografía monoespaciada y los colores de la hoja.
- Respaldo: si la imagen no carga, el juego se ve y se juega con rectángulos de color.

Fuera del MVP, pendiente para otras specs: power-ups, varios niveles y ladrillos resistentes, sonido, control táctil y tabla de récords.

## Cómo jugar

Abrí `index.html` con doble clic (o servilo con cualquier servidor estático).

| Acción                         | Control                              |
| ------------------------------ | ------------------------------------ |
| Mover la paleta                | Flechas, `A`/`D` o mouse             |
| Empezar y lanzar la pelota     | Espacio o clic                       |
| Pausar y reanudar              | `P`                                  |
| Reiniciar tras ganar o perder  | Espacio o Enter                      |

Antes de lanzar, la pelota acompaña a la paleta. Si la pelota cae por el borde inferior perdés una vida; con la tercera pérdida termina la partida. Ganás al romper los 50 ladrillos.

## Estructura

```
index.html          Página con el <canvas id="game"> (800×600). Carga logic.js, sprites.js y game.js, en ese orden
style.css           Fondo, centrado del canvas, tipografía y image-rendering del canvas
logic.js            Constantes (CONFIG), estado y reglas puras, sin DOM (incluye los efectos de destrucción)
sprites.js          Carga de la hoja de sprites y mapa de coordenadas (solo navegador)
game.js             Canvas, dibujo, teclado y mouse, bucle, localStorage y pausa
tests/logic.test.js Pruebas de logic.js con node:assert
specs/              Especificaciones del proyecto
assets/             spritesheet-breakout.png (el juego la usa). spritesheet.js y los sonidos no se usan
```

Son scripts clásicos (sin módulos ES) porque `file://` bloquea los módulos. `logic.js` exporta con `module.exports` si existe, así que funciona tanto en el navegador como en Node.

## Convenciones

- Canvas de 800×600. El origen está arriba a la izquierda y Y crece hacia abajo. Unidades en píxeles y segundos; velocidades en px/s.
- El ángulo se mide desde la vertical: `0` es recto hacia arriba y el positivo va hacia la derecha.
- El movimiento depende del tiempo (`dt`), no de los cuadros. `step` limita `dt` a `CONFIG.maxDt` (1/30 s) para que la pelota no atraviese ladrillos.
- Fases del estado: `start`, `ready`, `playing`, `paused`, `won`, `lost`.
- Pixel art a escala 2× entera, con `imageSmoothingEnabled = false`. Las coordenadas de la hoja viven en `sprites.js`, no en `logic.js`.
- Los efectos de destrucción son datos puros en `state.effects` (`{ row, x, y, age }`). `effectFrame` calcula el cuadro y `game.js` solo lo dibuja.
- Clave del récord en `localStorage`: `brickbounce:highscore:v1`.
- Las reglas nuevas van en `logic.js` con su prueba; `game.js` solo las conecta con el navegador.

## Pruebas

```
node tests/logic.test.js
```

Termina con código 0 si todo pasa. Cubren solo `logic.js`; `game.js` se prueba a mano en el navegador (en la consola, `state.phase` muestra la fase actual).

No hay build ni lint.

## Créditos

El arte (ladrillos, paleta, pelota y animación de destrucción) es la hoja de sprites de **Petraheim**, en `assets/spritesheet-breakout.png`. La propia imagen dice "Made by Petraheim — Credits Appreciated", y el juego muestra el crédito en la pantalla de inicio.

La hoja no declara licencia. Confirmala con el autor antes de publicar o redistribuir el juego.

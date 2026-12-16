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
- Lógica pura separada del navegador y cubierta por pruebas en Node (119 en total con las specs siguientes).

La spec [`specs/02-animacion-destruccion-ladrillos.md`](specs/02-animacion-destruccion-ladrillos.md) suma:

- Ladrillos, paleta, pelota y vidas dibujados con los sprites de la hoja, a escala 2× y sin suavizado (ladrillo 64×32, paleta 108×28, pelota 16×16).
- Animación de destrucción de 0,4 s con 6 cuadros de la hoja por cada ladrillo roto. Se congela en pausa y se borra al reiniciar.
- HUD y pantallas con tipografía monoespaciada y los colores de la hoja.
- Respaldo: si la imagen no carga, el juego se ve y se juega con rectángulos de color.

La spec [`specs/03-audio-y-dificultad-progresiva.md`](specs/03-audio-y-dificultad-progresiva.md) suma:

- Sonido: `ball-bounce.mp3` al rebotar en paredes, techo y paleta, y `break-sound.mp3` al romper un ladrillo. Suena un solo sonido a la vez (uno nuevo corta el anterior). Con `M` se silencia y se reactiva; el estado se guarda en `localStorage`. Si el audio falla, el juego sigue sin sonido.
- Dificultad progresiva: 4 niveles que suben solos según los ladrillos rotos, con velocidad de pelota y multiplicador de puntaje propios (tabla abajo). El nivel no baja al perder una vida y vuelve al 1 al reiniciar.
- HUD con el nivel (`NIVEL 2 ×1,5`) y el estado del sonido (`SONIDO: SI (M)`).

| Nivel | Ladrillos rotos | Velocidad de la pelota | Multiplicador de puntaje |
| ----- | --------------- | ---------------------- | ------------------------ |
| 1     | 0 a 9           | 420 px/s               | ×1                       |
| 2     | 10 a 19         | 460 px/s               | ×1,5                     |
| 3     | 20 a 34         | 500 px/s               | ×2                       |
| 4     | 35 a 50         | 540 px/s               | ×3                       |

La spec [`specs/04-power-ups.md`](specs/04-power-ups.md) suma power-ups:

- Al romper un ladrillo hay un 15% de probabilidad de soltar una cápsula en su centro. Cae a 150 px/s; si la paleta la toca se activa el power-up, y si llega al borde inferior desaparece sin penalización. Atraparla no da puntos.
- Tipo al azar con pesos 30/30/30/10:

| Cápsula | Power-up     | Efecto                                                                                          |
| ------- | ------------ | ----------------------------------------------------------------------------------------------- |
| `A`     | Paleta ancha | La paleta pasa de 108 a 162 px durante 10 s (conserva su centro).                               |
| `M`     | Multibola    | Cada pelota en vuelo se divide en 3 (la original y dos a ±20°), con tope de 6 pelotas.          |
| `L`     | Pelota lenta | La velocidad de las pelotas se multiplica por 0,7 durante 10 s (se combina con el nivel).       |
| `V`     | Vida extra   | Suma 1 vida, con tope de 5.                                                                     |

- Ancha y lenta pueden estar activas a la vez, cada una con su tiempo; tomar otra del mismo tipo reinicia a 10 s (no suma). El HUD muestra `ANCHA n s` y `LENTA n s` junto al nivel.
- Cápsulas y temporizadores se congelan en pausa. Al perder una vida se borran las cápsulas y los efectos; la vida solo se pierde cuando cae la última pelota.
- La paleta ancha se dibuja con tres trozos del sprite (tapa, centro estirado, tapa) y las cápsulas con el canvas, sin sprites nuevos. Atrapar una cápsula emite el evento `powerup`, que por ahora no suena.

Fuera de lo implementado, pendiente para otras specs: más power-ups (láser, pelota de fuego, negativos) y sonido para ellos, varios niveles de mapa y ladrillos resistentes, selector de dificultad, sonidos de victoria y derrota, música, control táctil y tabla de récords.

## Cómo jugar

Abrí `index.html` con doble clic (o servilo con cualquier servidor estático).

| Acción                         | Control                              |
| ------------------------------ | ------------------------------------ |
| Mover la paleta                | Flechas, `A`/`D` o mouse             |
| Empezar y lanzar la pelota     | Espacio o clic                       |
| Pausar y reanudar              | `P`                                  |
| Silenciar o activar el sonido  | `M`                                  |
| Reiniciar tras ganar o perder  | Espacio o Enter                      |

Antes de lanzar, la pelota acompaña a la paleta. Si cae la última pelota por el borde inferior perdés una vida; con la tercera pérdida termina la partida (la vida extra puede subirlas hasta 5). Ganás al romper los 50 ladrillos.

## Estructura

```
index.html          Página con el <canvas id="game"> (800×600). Carga logic.js, sprites.js, audio.js y game.js, en ese orden
style.css           Fondo, centrado del canvas, tipografía y image-rendering del canvas
logic.js            Constantes (CONFIG), estado y reglas puras, sin DOM (incluye los efectos de destrucción, los niveles de dificultad, los power-ups y los eventos de sonido)
sprites.js          Carga de la hoja de sprites y mapa de coordenadas, incluidas las piezas de la paleta ancha (solo navegador)
audio.js            Sonidos (playSound) y silencio (toggleMute, isMuted) (solo navegador)
game.js             Canvas, dibujo, teclado y mouse, bucle, localStorage y pausa
tests/logic.test.js Pruebas de logic.js con node:assert
specs/              Especificaciones del proyecto
assets/             spritesheet-breakout.png y sounds/ball-bounce.mp3 y break-sound.mp3 (el juego los usa). spritesheet.js no se usa
```

Son scripts clásicos (sin módulos ES) porque `file://` bloquea los módulos. `logic.js` exporta con `module.exports` si existe, así que funciona tanto en el navegador como en Node.

## Convenciones

- Canvas de 800×600. El origen está arriba a la izquierda y Y crece hacia abajo. Unidades en píxeles y segundos; velocidades en px/s.
- El ángulo se mide desde la vertical: `0` es recto hacia arriba y el positivo va hacia la derecha.
- El movimiento depende del tiempo (`dt`), no de los cuadros. `step` limita `dt` a `CONFIG.maxDt` (1/30 s) para que la pelota no atraviese ladrillos.
- Fases del estado: `start`, `ready`, `playing`, `paused`, `won`, `lost`.
- Pixel art a escala 2× entera, con `imageSmoothingEnabled = false`. Las coordenadas de la hoja viven en `sprites.js`, no en `logic.js`.
- Los efectos de destrucción son datos puros en `state.effects` (`{ row, x, y, age }`). `effectFrame` calcula el cuadro y `game.js` solo lo dibuja.
- Los niveles de dificultad viven en `CONFIG.difficulty`. `state.level` (1 a 4) se deriva de los ladrillos rotos y nunca baja. El ladrillo que provoca la subida puntúa con el multiplicador anterior.
- `logic.js` avisa de lo que pasó en cada paso con `state.events` (`bounce`, `break`, `levelup`, `powerup`), que `step` vacía al empezar. `game.js` los lee y llama a `playSound`; `logic.js` nunca toca el audio.
- Clave del récord en `localStorage`: `brickbounce:highscore:v1`. Clave del silencio: `brickbounce:muted:v1` (`'1'` o `'0'`).
- Power-ups: `CONFIG.powerups` (probabilidad, velocidades, tamaños, duración, topes y tipos con sus pesos, letras y colores).
- El estado guarda `state.balls` (lista de pelotas, siempre al menos una), `state.powerups` (cápsulas en caída `{ type, x, y }`), `state.timers` (`{ wide, slow }`, segundos restantes; 0 = inactivo) y `state.rng` (fuente de azar, `Math.random` por defecto; las pruebas la reemplazan por una secuencia fija). Como `rng` es una función, el estado no es un dato serializable.
- El ancho de la paleta sale de `paddleWidth(state)` y la velocidad de la pelota de `ballSpeed(state)` (nivel × 0,7 con el efecto lento); no se usan `CONFIG.paddle.w` ni `levelSpeed` directamente en las reglas.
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

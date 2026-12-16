// sprites.js — carga de la hoja de sprites y mapa de coordenadas (solo navegador).
// Se carga como script clásico, después de logic.js y antes de game.js.
//
// Arte: hoja de sprites de Petraheim (assets/spritesheet-breakout.png).
// Las coordenadas (sx, sy, sw, sh) son píxeles de la imagen original, de 559×337.
// No se usa assets/spritesheet.js: sus nombres de color no coinciden con la imagen.

const SHEET_SRC = 'assets/spritesheet-breakout.png';

const SPRITES = {
  // Ladrillo entero y cuadros de destrucción: todos de 32×16.
  brickX: 32,
  explosionX: [192, 224, 256, 288, 320, 352], // 6 cuadros, del primero al último
  // y de cada color por fila del juego (fila 0 arriba): rojo, naranja, amarillo, verde, azul.
  rowY: [176, 256, 240, 192, 208],
  brick: { w: 32, h: 16 },
  paddle: { sx: 32, sy: 80, sw: 54, sh: 14 },
  // Paleta ancha en tres trozos: tapas de 5 px (rojas) y un centro blanco de 19 px que se estira.
  paddleCap: 5,
  paddleMid: { sx: 37, sw: 19 },
  ball: { sx: 32, sy: 32, sw: 16, sh: 16 },
  life: { sx: 50, sy: 34, sw: 12, sh: 12 },
};

// Pasa a true cuando la imagen terminó de cargar. Si falla, queda en false y
// game.js dibuja los rectángulos de color del MVP.
let spritesLoaded = false;

const sheetImage = new Image();
sheetImage.onload = () => { spritesLoaded = true; };
sheetImage.onerror = () => { console.error(`No se pudo cargar ${SHEET_SRC}`); };
sheetImage.src = SHEET_SRC;

// Dibuja el recorte (sx, sy, sw, sh) de la hoja en (dx, dy) con tamaño dw×dh.
// Devuelve true si dibujó, false si la imagen todavía no está disponible.
function drawSprite(ctx, sx, sy, sw, sh, dx, dy, dw, dh) {
  if (!spritesLoaded) return false;
  ctx.drawImage(sheetImage, sx, sy, sw, sh, dx, dy, dw, dh);
  return true;
}

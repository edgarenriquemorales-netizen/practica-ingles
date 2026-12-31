// Cuenta el tiempo que practico en cada parte. Se detiene si dejo la página o paso un rato sin tocar nada.
import { guardar, leer } from './guardado.js';
import { elDia } from './tarjetas.js';
import { nuevoDia, sumar, parteLista } from './rutina.js';

const PACIENCIA = { tarjetas: 60, video: 120, lectura: 240 }; // segundos sin tocar nada
const CADA = 15;
let parte = null, actividad = 0, antes = 0, junto = 0, reloj, alCumplir = () => {}, cola = Promise.resolve();

export const modoActual = async () => (await leer('ajustes', 'modo').catch(() => null))?.valor ?? 30;
export const leerDia = async (dia = elDia()) => (await leer('dias', dia)) ?? nuevoDia(dia);
/** Los cambios al día van en fila para que ninguno pise a otro. */
export function cambiarDia(cambio) {
  const p = cola.then(async () => {
    const [d, modo] = await Promise.all([leerDia(), modoActual()]), nuevo = cambio(d, modo);
    await guardar('dias', nuevo);
    return { antes: d, ahora: nuevo, modo };
  });
  cola = p.catch(() => {});
  return p;
}

async function apuntar() {
  const segundos = Math.floor(junto), cual = parte;
  if (!cual || segundos < 1) return;
  junto -= segundos;
  try {
    const { antes: a, ahora, modo } = await cambiarDia((d, m) => sumar(d, cual, segundos, m));
    if (ahora.hecho && !a.hecho) alCumplir({ dia: true });
    else if (!parteLista(a, cual, modo) && parteLista(ahora, cual, modo)) alCumplir({ parte: cual });
  } catch { /* sin espacio: el aviso lo da cada pantalla al guardar su avance */ }
}

function latido() {
  const ahora = performance.now(), paso = Math.min(2, (ahora - antes) / 1000);
  antes = ahora;
  if (document.hidden || (ahora - actividad) / 1000 > PACIENCIA[parte]) return;
  junto += paso;
  if (junto >= CADA) apuntar();
}

export function empezar(cual) {
  parte = cual;
  junto = 0;
  antes = actividad = performance.now();
  clearInterval(reloj);
  if (parte) reloj = setInterval(latido, 1000);
}
export async function parar() {
  clearInterval(reloj);
  await apuntar();
  parte = null;
  await cola;
}
export function seguirTiempo(avisar) {
  alCumplir = avisar;
  for (const e of ['keydown', 'pointerdown', 'pointermove', 'scroll', 'input']) window.addEventListener(e, () => { actividad = performance.now(); }, { capture: true, passive: true });
  document.addEventListener('visibilitychange', () => { if (document.hidden) apuntar(); });
}

// Qué significa una palabra dentro de su frase, y la traducción de todas las frases de un video.
import { separar } from './dictado.js';
import { limpiar, traducir, traducirFrase, conocida, pedirMarcada, otrasTraducciones } from './traduccion.js';

const simple = (t) => t.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
const enPalabras = (t) => t.match(/[\p{L}\p{N}]+(?:['-][\p{L}\p{N}]+)*/gu) ?? [];

/** «tomar» y «toma» son la misma: comparten casi todo el principio. */
function parecido(conTilde, otra) {
  if (conTilde.toLowerCase() === otra.toLowerCase()) return 1;
  const a = simple(conTilde), b = simple(otra);
  if (a === b) return a.length < 4 ? 0 : 0.99; // «él» y «el» no son la misma
  let n = 0;
  while (n < a.length && a[n] === b[n]) n++;
  return n >= 4 && n / Math.max(a.length, b.length) >= 0.6 ? n / Math.max(a.length, b.length) : 0;
}

/** Busca en la frase traducida el significado que ya conozco: con «asiento» y «¿Está ocupado este asiento?», «asiento». */
export function buscarEnFrase(significado, fraseEs) {
  if (!significado || !fraseEs) return null;
  const frase = enPalabras(fraseEs);
  let mejor = null, puntos = 0;
  for (const opcion of significado.split(/[/,;]/).map((x) => enPalabras(x)).filter((x) => x.length)) {
    for (let i = 0; i + opcion.length <= frase.length; i++) {
      const p = opcion.map((x, k) => parecido(x, frase[i + k]));
      const suma = Math.min(...p);
      if (suma > puntos) [mejor, puntos] = [frase.slice(i, i + opcion.length).join(' ').toLowerCase(), suma];
    }
  }
  return mejor;
}

/** Marca la palabra número i: «He <b>left</b> the office.» */
export function marcar(frase, i) {
  const trozos = separar(frase).map((p) => p.texto);
  if (!trozos[i]) return null;
  trozos[i] = trozos[i].replace(/^([^\p{L}\p{N}]*)(.*?)([^\p{L}\p{N}]*)$/u, '$1<b>$2</b>$3');
  return trozos.join(' ');
}

/** i: el lugar de la palabra en la frase, o la frase ya marcada. Da { es, general, enFrase }. enFrase: es el significado que tiene aquí, no el del diccionario. */
export async function enContexto(palabra, frase, i) {
  const p = limpiar(palabra);
  const [general, fraseEs] = await Promise.all([conocida(p), traducirFrase(frase)]);
  // Primero sin gastar consultas; si no se encuentra, se pregunta por la palabra marcada en su frase
  const marcada = typeof i === 'string' ? i : marcar(frase, i);
  const es = buscarEnFrase(general, fraseEs) ?? (marcada && marcada.length < 490 && await pedirMarcada(marcada));
  if (es) return { es, general, enFrase: true };
  return { es: general ?? await traducir(p), general, enFrase: false };
}

/** «lleva» y «llevar», o «frío» y «fría», no cuentan como dos traducciones. */
function casiIgual(a, b) {
  const [x, y] = [simple(a), simple(b)].sort((m, n) => m.length - n.length);
  if (x === y) return true;
  return x.length > 3 && y.length - x.length <= 3 && y.startsWith(x.slice(0, Math.max(3, x.length - 2)));
}
/** La primera opción distinta de las que ya se ven, o null. */
export function elegirOtra(es, opciones) {
  const vistas = es.split(' / ');
  return opciones.find((o) => o && !vistas.some((v) => casiIgual(v, o))) ?? null;
}
/** { literal, otra }: lo que significa la palabra sola y una alternativa distinta de las dos anteriores. */
export async function masTraducciones(p, { es, general, enFrase }) {
  const sabidas = (general ?? await traducir(p))?.split(' / ') ?? [];
  const literal = enFrase ? sabidas[0] ?? null : null; // sin contexto, la literal ya es la que se ve
  const vistas = [es, literal].filter(Boolean).join(' / ');
  const otra = elegirOtra(vistas, sabidas) ?? (!enFrase && es.includes(' / ') ? null : elegirOtra(vistas, await otrasTraducciones(p, sabidas[0] ?? es)));
  return { literal, otra };
}

/** Hasta cuatro traducciones distintas de la que ya se ve, con las de mi lista primero. */
export async function otrasDe(p, { es, general }) {
  const sabidas = (general ?? await traducir(p))?.split(' / ') ?? [];
  const salida = [];
  for (const o of [...sabidas, ...await otrasTraducciones(p, sabidas[0] ?? es)]) if (o && ![...es.split(' / '), ...salida].some((v) => casiIgual(v, o))) salida.push(o);
  return salida.slice(0, 4);
}

/** Traduce las frases que falten, de una en una. Se detiene si el traductor deja de responder. */
export async function traducirVideo(frases, sigue) {
  let hechas = 0, fallas = 0;
  for (const f of frases) {
    if (!sigue()) break;
    if (await traducirFrase(f.texto)) { hechas++; fallas = 0; } else if (++fallas > 1) break;
  }
  return { hechas, total: frases.length };
}

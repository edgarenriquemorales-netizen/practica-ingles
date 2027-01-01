// Significado de una palabra: primero mi lista, luego lo ya traducido, al final MyMemory (gratis, sin clave).
// A MyMemory solo se le manda la palabra, o la frase cuando pido traducirla. La respuesta se queda en el navegador.
import { palabraLimpia } from './resultados.js';

const CLAVE = 'traducciones';
export const limpiar = (t) => palabraLimpia(t.replace(/[’‘]/g, "'"));
export const diccionario = (p) => `https://dictionary.cambridge.org/dictionary/english-spanish/${encodeURIComponent(p)}`;

const sinCodigos = (t) => t.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&#0?39;|&apos;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, '&');
const comoPalabra = (t) => sinCodigos(t).trim().replace(/^[¡¿]+|[.,;:!?]+$/g, '').toLowerCase();

/** Lo útil de la respuesta de MyMemory, o null si no sirve. */
export function leerRespuesta(r, { frase = false } = {}) {
  const t = r?.responseData?.translatedText?.trim();
  if (Number(r?.responseStatus) !== 200 || !t || /MYMEMORY WARNING/i.test(t)) return null;
  return frase ? sinCodigos(t) : comoPalabra(t);
}

const MAX_OTRAS = 3;
/** Otras traducciones de la misma palabra que vienen en la respuesta, de la mejor a la peor. */
export function leerOtras(r, palabra, principal = '') {
  if (Number(r?.responseStatus) !== 200 || !Array.isArray(r.matches)) return [];
  const vistas = new Set([principal.toLowerCase(), palabra]);
  return r.matches
    // Solo lo que traduce exactamente esa palabra; lo demás son frases parecidas
    .filter((m) => limpiar(m.segment ?? '') === palabra && Number(m.match) >= 0.98)
    .sort((a, b) => Number(b.quality) - Number(a.quality))
    .map((m) => comoPalabra((m.translation ?? '').replace(/\s*\([^)]*\)/g, ''))) // «reloj (de pulsera)»
    .filter((t) => /^[\p{L}' -]+$/u.test(t) && t.split(' ').length <= 4 && !vistas.has(t) && vistas.add(t))
    .slice(0, MAX_OTRAS);
}

/** Lo que quedó marcado en «Se <b>fue de</b> la oficina.»: «fue de». null si la marca se perdió o abarca demasiado. */
export function leerMarcada(r) {
  const t = leerRespuesta(r, { frase: true })?.match(/<b>(.*?)<\/b>/i)?.[1];
  const es = t && comoPalabra(t.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' '));
  return es && /[\p{L}\p{N}]/u.test(es) && es.split(' ').length <= 4 ? es : null;
}

const CORREO = 'correo-traductor';
export const correo = () => { try { return localStorage.getItem(CORREO) ?? ''; } catch { return ''; } };
export function guardarCorreo(valor) {
  try { valor ? localStorage.setItem(CORREO, valor) : localStorage.removeItem(CORREO); return true; } catch { return false; }
}

/** Con correo («de»), MyMemory da un límite diario mayor. */
export const direccion = (texto, de = '') => `https://api.mymemory.translated.net/get?${new URLSearchParams({ q: texto, langpair: 'en|es', ...(de && { de }) })}`;

const guardadas = () => { try { return JSON.parse(localStorage.getItem(CLAVE)) ?? {}; } catch { return {}; } };

let lista;
const miLista = () => (lista ??= fetch('palabras.json').then((r) => (r.ok ? r.json() : Promise.reject()))
  .then((ps) => new Map(ps.map((p) => [p.en.toLowerCase(), p])))
  .catch(() => { lista = null; return new Map(); }));

export const fraseDeMiLista = async (p) => (await miLista()).get(p)?.frase ?? null;
export const recordado = (clave) => guardadas()[clave];
export const recordar = (nuevas) => { try { localStorage.setItem(CLAVE, JSON.stringify({ ...guardadas(), ...nuevas })); } catch { /* sin espacio: se vuelve a pedir */ } };

async function consultar(texto) {
  const pedirla = async (de) => (await fetch(direccion(texto, de), { signal: AbortSignal.timeout(8000) })).json();
  const r = await pedirla(correo());
  return correo() && Number(r?.responseStatus) === 403 ? pedirla('') : r; // no aceptó el correo
}

const enCamino = new Map(); // si dos partes piden lo mismo a la vez, se consulta una sola vez
function pedir(texto, clave, leer, extra) {
  const antes = guardadas()[clave];
  if (antes) return Promise.resolve(antes);
  if (!enCamino.has(clave)) enCamino.set(clave, consultar(texto).then((r) => {
    const es = leer(r);
    if (es) recordar({ [clave]: es, ...extra?.(r, es) });
    return es;
  }).catch(() => null).finally(() => enCamino.delete(clave)));
  return enCamino.get(clave);
}

/** Devuelven la traducción, o null si no se pudo. */
export async function traducir(palabra) {
  const p = limpiar(palabra);
  return (await miLista()).get(p)?.es ?? pedir(p, p, leerRespuesta, (r, es) => ({ [`otras:${p}`]: leerOtras(r, p, es) }));
}
/** El significado general si ya lo sé, sin consultar. */
export const conocida = async (p) => (await miLista()).get(p)?.es ?? guardadas()[p] ?? null;
/** Otras traducciones de una palabra; [] si no hay o no se pudo. Solo consulta si aún no se conocen. */
export async function otrasTraducciones(palabra, principal) {
  const p = limpiar(palabra), clave = `otras:${p}`;
  const antes = guardadas()[clave];
  if (antes) return antes;
  try {
    const r = await consultar(p);
    if (!leerRespuesta(r)) return [];
    // La respuesta principal también puede ser distinta de la de mi lista
    const otras = leerOtras({ ...r, matches: [{ segment: p, match: 1, quality: 101, translation: r.responseData.translatedText }, ...(r.matches ?? [])] }, p, principal);
    recordar({ [clave]: otras });
    return otras;
  } catch { return []; }
}
const MAX_LETRAS = 450; // MyMemory no acepta más de 500 por consulta
/** Parte una frase larga en sus comas, o entre palabras si no hay. */
export function partir(frase, max = MAX_LETRAS) {
  const partes = [];
  let resto = frase.trim();
  while (resto.length > max) {
    const trozo = resto.slice(0, max), coma = Math.max(...[', ', '; ', ': ', '— '].map((c) => trozo.lastIndexOf(c)));
    const corte = coma > max / 3 ? coma + 1 : trozo.lastIndexOf(' ') > 0 ? trozo.lastIndexOf(' ') : max;
    partes.push(resto.slice(0, corte).trim());
    resto = resto.slice(corte).trim();
  }
  return resto ? [...partes, resto] : partes;
}
export async function traducirFrase(frase) {
  const es = await Promise.all(partir(frase).map((x) => pedir(x, `frase:${x}`, (r) => leerRespuesta(r, { frase: true }))));
  return es.length && es.every(Boolean) ? es.join(' ') : null;
}
/** La palabra va marcada con <b> dentro de su frase; la respuesta trae marcada su traducción. */
export const pedirMarcada = (marcada) => pedir(marcada, `marcada:${marcada}`, leerMarcada);

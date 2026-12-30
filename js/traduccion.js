// Significado de una palabra: primero mi lista, luego lo ya traducido, al final MyMemory (gratis, sin clave).
// A MyMemory solo se le manda la palabra, o la frase cuando pido traducirla. La respuesta se queda en el navegador.
import { palabraLimpia } from './resultados.js';

const CLAVE = 'traducciones';
export const limpiar = (t) => palabraLimpia(t.replace(/[’‘]/g, "'"));
export const diccionario = (p) => `https://dictionary.cambridge.org/dictionary/english-spanish/${encodeURIComponent(p)}`;

/** Lo útil de la respuesta de MyMemory, o null si no sirve. */
export function leerRespuesta(r, { frase = false } = {}) {
  const t = r?.responseData?.translatedText?.trim();
  if (Number(r?.responseStatus) !== 200 || !t || /MYMEMORY WARNING/i.test(t)) return null;
  const limpio = t.replace(/&#0?39;|&apos;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, '&');
  return frase ? limpio : limpio.replace(/[.,;]+$/, '').toLowerCase();
}

const guardadas = () => { try { return JSON.parse(localStorage.getItem(CLAVE)) ?? {}; } catch { return {}; } };

let lista;
const miLista = () => (lista ??= fetch('palabras.json').then((r) => (r.ok ? r.json() : Promise.reject()))
  .then((ps) => new Map(ps.map((p) => [p.en.toLowerCase(), p.es])))
  .catch(() => { lista = null; return new Map(); }));

async function pedir(texto, clave, opciones) {
  const antes = guardadas()[clave];
  if (antes) return antes;
  try {
    const r = await fetch(`https://api.mymemory.translated.net/get?q=${encodeURIComponent(texto)}&langpair=${encodeURIComponent('en|es')}`, { signal: AbortSignal.timeout(8000) });
    const es = leerRespuesta(await r.json(), opciones);
    if (es) try { localStorage.setItem(CLAVE, JSON.stringify({ ...guardadas(), [clave]: es })); } catch { /* sin espacio: se vuelve a pedir */ }
    return es;
  } catch { return null; }
}

/** Devuelven la traducción, o null si no se pudo. */
export async function traducir(palabra) {
  const p = limpiar(palabra);
  return (await miLista()).get(p) ?? pedir(p, p);
}
export const traducirFrase = (frase) => pedir(frase, `frase:${frase}`, { frase: true });

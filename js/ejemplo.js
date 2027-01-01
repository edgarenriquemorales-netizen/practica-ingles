// Otra frase con la misma palabra: Tatoeba (gratis, sin clave, traducida por personas), luego mi lista y al final otra página del libro.
// A Tatoeba solo se le manda la palabra. Lo que responde se queda en el navegador.
import { limpiar, traducirFrase, fraseDeMiLista, recordado, recordar } from './traduccion.js';

const igual = (a, b) => a.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim() === b.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
const palabras = (t) => t.match(/[\p{L}\p{N}]+(?:['’‑-][\p{L}\p{N}]+)*/gu) ?? [];
/** ¿La frase trae esa palabra tal cual y tiene un largo cómodo? */
export const sirve = (frase, palabra, max = 24) => { const p = palabras(frase); return p.length >= 4 && p.length <= max && p.some((x) => limpiar(x) === palabra); };

export const direccionEjemplo = (p) => `https://api.tatoeba.org/v1/sentences?${new URLSearchParams({ lang: 'eng', q: `="${p.replace(/"/g, '')}"`, word_count: '5-14', 'trans:lang': 'spa', 'trans:is_direct': 'yes', sort: 'relevance', limit: 10 })}`;

/** { en, es, autor, enlace } de la respuesta de Tatoeba, distinta de la frase del libro; null si ninguna sirve. */
export function leerEjemplo(r, palabra, frase = '') {
  for (const s of Array.isArray(r?.data) ? r.data : []) {
    const es = [s.translations].flat(3).find((t) => t?.lang === 'spa' && t.text)?.text;
    if (es && typeof s.text === 'string' && sirve(s.text, palabra) && !igual(s.text, frase)) return { en: s.text, es, autor: s.owner || '', enlace: `https://tatoeba.org/es/sentences/show/${Number(s.id)}` };
  }
  return null;
}

/** enElLibro(palabra, frase) busca en otras páginas. Devuelve { en, es, autor?, enlace?, pagina? } o null. */
export async function otroEjemplo(palabra, frase, enElLibro) {
  const p = limpiar(palabra), clave = `ejemplo:${p}`, antes = recordado(clave);
  if (Array.isArray(antes) && !igual(antes[0], frase)) return { en: antes[0], es: antes[1], autor: antes[2], enlace: antes[3] };
  try {
    const r = await fetch(direccionEjemplo(p), { signal: AbortSignal.timeout(5000) });
    const e = r.ok && leerEjemplo(await r.json(), p, frase);
    if (e) { recordar({ [clave]: [e.en, e.es, e.autor, e.enlace] }); return e; }
  } catch { /* sin conexión o no responde: se sigue con lo de casa */ }
  const mia = await fraseDeMiLista(p);
  if (mia && !igual(mia, frase)) return { en: mia, es: await traducirFrase(mia) };
  const otra = await enElLibro?.(p, frase);
  return otra ? { ...otra, es: await traducirFrase(otra.en) } : null;
}

// Junta las palabras de cada sección de tarjetas: el libro, los videos y los niveles.
import { todos, guardar, leer } from './guardado.js';
import { NIVELES } from './tarjetas.js';
import { traducir } from './traduccion.js';

let lista;
export async function misPalabras() {
  if (!lista) {
    const r = await fetch('palabras.json');
    if (!r.ok) throw new Error(`palabras.json: ${r.status}`);
    lista = await r.json();
  }
  return lista;
}
export const leerProgreso = async () => new Map((await todos('progreso')).map((p) => [p.palabra, p]));

export const SECCIONES = {
  libro: { nombre: 'Del libro', tienda: 'vocablos', tema: 'viajes' },
  videos: { nombre: 'De los videos', tienda: 'pendientes', tema: 'sitcoms' },
};
export const nombreDe = (s) => SECCIONES[s]?.nombre ?? `Nivel ${s}`;
export const TEMA_NIVEL = { A1: 'industria', A2: 'viajes', B1: 'peliculas', B2: 'sitcoms', C1: 'industria' };
export const temaDe = (s) => SECCIONES[s]?.tema ?? TEMA_NIVEL[s];
export const existe = (s) => s in SECCIONES || NIVELES.includes(s);

/** [{ en, es, emoji, frase }]. A las guardadas les completa lo que ya está en mi lista. */
export async function palabrasDe(seccion) {
  const todas = await misPalabras();
  if (!SECCIONES[seccion]) return todas.filter((p) => p.nivel === seccion);
  const conocidas = new Map(todas.map((p) => [p.en.toLowerCase(), p]));
  return (await todos(SECCIONES[seccion].tienda)).sort((a, b) => a.fecha - b.fecha).map((g) => {
    const c = conocidas.get(g.palabra);
    return { en: g.palabra, es: g.es || c?.es || '', emoji: c?.emoji ?? '', frase: g.frase || c?.frase || '' };
  });
}

/** Traduce las que se guardaron sin significado. Devuelve cuántas quedaron sin traducir. */
export async function completarSignificados(seccion, palabras) {
  let faltan = 0;
  for (const p of palabras.filter((x) => !x.es)) {
    p.es = await traducir(p.en) ?? '';
    if (!p.es) { faltan++; if (faltan > 2) { faltan = palabras.filter((x) => !x.es).length; break; } continue; }
    const g = await leer(SECCIONES[seccion].tienda, p.en);
    if (g) await guardar(SECCIONES[seccion].tienda, { ...g, es: p.es });
  }
  return faltan;
}

const pidiendo = new Map();
const pedirJson = async (url, datos) => {
  const r = await fetch(`${url}?${new URLSearchParams(datos)}`, { signal: AbortSignal.timeout(9000) });
  if (!r.ok) throw new Error(r.status);
  return r.json();
};
const sinHtml = (t) => new DOMParser().parseFromString(t ?? '', 'text/html').body.textContent.replace(/\s+/g, ' ').trim();

/** Wikimedia Commons: todo lo que tiene es libre. */
async function deCommons(q) {
  const r = await pedirJson('https://commons.wikimedia.org/w/api.php', {
    action: 'query', generator: 'search', gsrsearch: `filetype:bitmap ${q}`, gsrnamespace: 6, gsrlimit: 1, prop: 'imageinfo',
    iiprop: 'url|extmetadata', iiextmetadatafilter: 'Artist|LicenseShortName', iiurlwidth: 330, format: 'json', formatversion: 2, origin: '*',
  });
  if (r.error) throw new Error(r.error.code);
  const x = r.query?.pages?.[0]?.imageinfo?.[0];
  return x?.thumburl ? { url: x.thumburl, autor: sinHtml(x.extmetadata?.Artist?.value).slice(0, 60), licencia: sinHtml(x.extmetadata?.LicenseShortName?.value), enlace: x.descriptionurl, sitio: 'Wikimedia Commons' } : null;
}

/** Openverse sin clave solo deja unas pocas búsquedas al día, así que es el respaldo. */
async function deOpenverse(q) {
  const x = (await pedirJson('https://api.openverse.org/v1/images/', { q, page_size: 1, mature: false })).results?.[0];
  return x ? { url: x.thumbnail ?? x.url, autor: x.creator, licencia: `${/^(cc0|pdm)$/i.test(x.license) ? '' : 'CC '}${x.license.toUpperCase()} ${x.license_version ?? ''}`.trim(), enlace: x.foreign_landing_url, sitio: 'Openverse' } : null;
}

/** Una foto libre con su crédito. Se busca una vez y se recuerda. null si no hay. */
export function imagenDe(p) {
  if (p.emoji) return Promise.resolve(null);
  if (!pidiendo.has(p.en)) pidiendo.set(p.en, (async () => {
    const ya = await leer('imagenes', p.en).catch(() => null);
    if (ya) return ya.url ? ya : null;
    let fallas = 0;
    for (const buscar of [deCommons, deOpenverse]) {
      try {
        const x = await buscar(p.en);
        if (!x) continue;
        const dato = { ...x, palabra: p.en, autor: x.autor || 'Autor desconocido' };
        await guardar('imagenes', dato).catch(() => {});
        return dato;
      } catch { fallas++; }
    }
    if (fallas) pidiendo.delete(p.en); // sin conexión o sin cupo: se busca otro día
    else await guardar('imagenes', { palabra: p.en, url: '' }).catch(() => {});
    return null;
  })());
  return pidiendo.get(p.en);
}

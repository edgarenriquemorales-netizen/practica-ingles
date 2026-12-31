// Pasa todo de un navegador a otro con un archivo. No sale nada a internet.
import { todos, restaurar, TIENDAS } from './guardado.js';

const APP = 'dictado', VERSION = 1, TRADUCCIONES = 'traducciones';
const local = () => { try { return JSON.parse(localStorage.getItem(TRADUCCIONES)) ?? {}; } catch { return {}; } };

const aBase64 = (blob) => new Promise((listo, mal) => {
  const r = new FileReader();
  r.onload = () => listo(r.result.slice(r.result.indexOf(',') + 1));
  r.onerror = () => mal(r.error);
  r.readAsDataURL(blob);
});
const aBlob = (texto) => new Blob([Uint8Array.from(atob(texto), (c) => c.charCodeAt(0))], { type: 'application/pdf' });

export const leerTodo = async () => Object.fromEntries(await Promise.all(Object.keys(TIENDAS).map(async (t) => [t, await todos(t)])));

export async function crearRespaldo({ conLibros = true } = {}) {
  const datos = await leerTodo();
  datos.libros = conLibros ? await Promise.all(datos.libros.map(async (l) => ({ ...l, archivo: await aBase64(l.archivo) }))) : [];
  return new Blob([JSON.stringify({ app: APP, version: VERSION, fecha: new Date().toISOString(), datos, traducciones: local() })], { type: 'application/json' });
}

/** Revisa el archivo antes de tocar nada. Lanza Error con un mensaje para mí. */
export function leerRespaldo(texto) {
  let r;
  try { r = JSON.parse(texto); } catch { throw new Error('Ese archivo no es un respaldo de esta página, o se descargó incompleto.'); }
  if (r?.app !== APP || typeof r.datos !== 'object' || !r.datos) throw new Error('Ese archivo no es un respaldo de esta página. Busca el que empieza con «respaldo-ingles».');
  if (!(r.version <= VERSION)) throw new Error('Ese respaldo se hizo con una versión más nueva de la página. Recárgala e inténtalo otra vez.');
  const datos = {};
  for (const [t, clave] of Object.entries(TIENDAS)) datos[t] = (Array.isArray(r.datos[t]) ? r.datos[t] : []).filter((x) => typeof x?.[clave] === 'string' && x[clave]);
  datos.imagenes = datos.imagenes.filter((i) => [i.url, i.enlace].every((u) => !u || /^https:\/\//.test(u)));
  try { datos.libros = datos.libros.map((l) => ({ ...l, archivo: aBlob(l.archivo) })); } catch { throw new Error('El libro de ese respaldo está dañado. Haz el respaldo otra vez.'); }
  const traducciones = Object.fromEntries(Object.entries(r.traducciones ?? {}).filter(([, v]) => typeof v === 'string' || Array.isArray(v)));
  return { fecha: new Date(r.fecha), datos, traducciones };
}

/** Lo mismo en los dos lados: se queda lo más reciente, y nunca se pierde un avance. */
export function mezclar(tienda, mio, suyo) {
  if (!mio) return suyo;
  if (tienda === 'progreso') return (suyo.visto > mio.visto || (suyo.visto === mio.visto && suyo.escalon > mio.escalon)) ? suyo : mio;
  if (tienda === 'dias') return { ...mio, ...Object.fromEntries(['tarjetas', 'video', 'lectura'].map((p) => [p, Math.max(mio[p] ?? 0, suyo[p] ?? 0)])), marcadas: [...new Set([...(mio.marcadas ?? []), ...(suyo.marcadas ?? [])])], hecho: !!(mio.hecho || suyo.hecho), celebrado: !!(mio.celebrado || suyo.celebrado) };
  if (tienda === 'ajustes') return mio.clave === 'examen' && suyo.valor > mio.valor ? suyo : mio;
  const reciente = (suyo.fecha ?? 0) > (mio.fecha ?? 0) ? suyo : mio;
  if (tienda === 'avances') return { ...reciente, mejor: Math.max(mio.mejor ?? -1, suyo.mejor ?? -1) };
  if (tienda === 'vocablos' || tienda === 'pendientes') return { ...reciente, es: reciente.es || mio.es || suyo.es || '' };
  return reciente;
}

export async function aplicarRespaldo({ datos, traducciones }, { reemplazar = false } = {}) {
  let final = datos;
  if (!reemplazar) {
    const mios = await leerTodo();
    final = Object.fromEntries(Object.entries(TIENDAS).map(([t, clave]) => {
      const aqui = new Map(mios[t].map((x) => [x[clave], x]));
      return [t, datos[t].map((x) => mezclar(t, aqui.get(x[clave]), x))];
    }));
  }
  await restaurar(final, reemplazar);
  try { localStorage.setItem(TRADUCCIONES, JSON.stringify(reemplazar ? traducciones : { ...traducciones, ...local() })); } catch { /* se vuelven a pedir */ }
}

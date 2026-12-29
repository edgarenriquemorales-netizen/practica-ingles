// Todo lo mío vive en este navegador, con IndexedDB.
//   frases:     { video, frases: [{ inicio, fin, texto }] }
//   avances:    { clave: 'video:modo', n, actual, fichas, segundos, … }
//   videos:     videos que agregué, y los que cambié (reemplaza: id original)
//   pendientes: palabras falladas que mandé a las tarjetas

const TIENDAS = { frases: 'video', avances: 'clave', videos: 'id', pendientes: 'palabra' };
let base;
const memoria = Object.fromEntries(Object.keys(TIENDAS).map((t) => [t, new Map()]));
export let guardaDeVerdad = true;

function abrir() {
  return (base ??= new Promise((listo) => {
    const falla = () => { guardaDeVerdad = false; listo(null); };
    try {
      const p = indexedDB.open('dictado', 1);
      p.onupgradeneeded = () => { for (const [t, clave] of Object.entries(TIENDAS)) p.result.createObjectStore(t, { keyPath: clave }); };
      p.onsuccess = () => {
        p.result.onversionchange = () => p.result.close();
        navigator.storage?.persist?.().catch(() => {});
        listo(p.result);
      };
      p.onerror = falla;
    } catch { falla(); }
  }));
}

async function pedir(tienda, modo, accion) {
  const db = await abrir();
  if (!db) return undefined;
  return new Promise((listo, mal) => {
    const tx = db.transaction(tienda, modo);
    const p = accion(tx.objectStore(tienda));
    tx.oncomplete = () => listo(p.result);
    tx.onerror = tx.onabort = () => mal(tx.error);
  });
}

export async function leer(tienda, clave) {
  await abrir();
  return guardaDeVerdad ? pedir(tienda, 'readonly', (s) => s.get(clave)) : memoria[tienda].get(clave);
}
export async function todos(tienda) {
  await abrir();
  return guardaDeVerdad ? pedir(tienda, 'readonly', (s) => s.getAll()) : [...memoria[tienda].values()];
}
export async function guardar(tienda, dato) {
  await abrir();
  if (guardaDeVerdad) await pedir(tienda, 'readwrite', (s) => s.put(dato));
  else memoria[tienda].set(dato[TIENDAS[tienda]], structuredClone(dato));
}
export async function quitar(tienda, clave) {
  await abrir();
  if (guardaDeVerdad) await pedir(tienda, 'readwrite', (s) => s.delete(clave));
  else memoria[tienda].delete(clave);
}

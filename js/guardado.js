// Todo lo mío vive en este navegador, con IndexedDB.
//   frases:     { video, frases: [{ inicio, fin, texto }] }
//   avances:    { clave: 'video:modo', n, actual, fichas, segundos, … }
//   videos:     videos que agregué, y los que cambié (reemplaza: id original)
//   pendientes: palabras de los videos que mandé a las tarjetas
//   vocablos:   palabras que guardé del libro
//   progreso:   { palabra, escalon, subio, visto, fallos, ultimaMal }, igual para todas las secciones
//   grupos:     el grupo de tarjetas que dejé a medias en cada sección
//   imagenes:   { palabra, url, autor, licencia, enlace, sitio }: fotos libres ya buscadas
//   libros:     { id, nombre, archivo, paginas, pagina, parrafo, fecha }

const TIENDAS = { frases: 'video', avances: 'clave', videos: 'id', pendientes: 'palabra', vocablos: 'palabra', progreso: 'palabra', grupos: 'seccion', imagenes: 'palabra', libros: 'id' };
let base;
const memoria = Object.fromEntries(Object.keys(TIENDAS).map((t) => [t, new Map()]));
export let guardaDeVerdad = true;

function abrir() {
  return (base ??= new Promise((listo) => {
    const falla = () => { guardaDeVerdad = false; listo(null); };
    // Abre la versión que haya; si le falta algún cajón, sube una versión y lo crea sin tocar lo demás
    const intentar = (version) => {
      const p = indexedDB.open('dictado', version);
      p.onupgradeneeded = () => { for (const [t, clave] of Object.entries(TIENDAS)) if (!p.result.objectStoreNames.contains(t)) p.result.createObjectStore(t, { keyPath: clave }); };
      p.onsuccess = () => {
        if (Object.keys(TIENDAS).some((t) => !p.result.objectStoreNames.contains(t))) {
          const sigue = p.result.version + 1;
          p.result.close();
          return intentar(sigue);
        }
        p.result.onversionchange = () => p.result.close();
        navigator.storage?.persist?.().catch(() => {});
        listo(p.result);
      };
      p.onerror = falla;
    };
    try { intentar(); } catch { falla(); }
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

// Abre PDF con pdf.js, incluido en vendor/. Nada sale del navegador.
import { parrafos } from './texto-pdf.js';

let lib;
const cargarLib = () => (lib ??= import('../vendor/pdfjs/pdf.min.mjs').then((m) => {
  m.GlobalWorkerOptions.workerSrc = new URL('../vendor/pdfjs/pdf.worker.min.mjs', import.meta.url).href;
  return m;
}).catch((e) => { lib = null; throw e; }));

/** Lanza Error con un mensaje para mí. */
export async function abrirPdf(archivo) {
  let m;
  try { m = await cargarLib(); } catch { throw new Error('No se pudo cargar el lector de PDF. Revisa tu conexión.'); }
  let datos;
  try { datos = await archivo.arrayBuffer(); } catch { throw new Error('No pude leer el archivo. Vuelve a cargarlo.'); }
  const tarea = m.getDocument({ data: datos, isEvalSupported: false });
  let pdf;
  try { pdf = await tarea.promise; } catch (e) {
    throw new Error(e?.name === 'PasswordException' ? 'Ese PDF tiene contraseña. Guarda una copia sin contraseña y cárgala.' : 'Ese archivo no se pudo abrir como PDF. Quizá está dañado.');
  }
  return {
    paginas: pdf.numPages,
    async titulo() { try { return (await pdf.getMetadata()).info?.Title?.trim() || ''; } catch { return ''; } },
    async texto(n) {
      const pagina = await pdf.getPage(n);
      const { items } = await pagina.getTextContent();
      return parrafos(items.filter((i) => i.str !== undefined).map((i) => ({ texto: i.str, x: i.transform[4], y: i.transform[5], ancho: i.width, alto: i.height || Math.hypot(i.transform[2], i.transform[3]) })));
    },
    /** Dibuja la página tal como es. Devuelve una función para cancelarla. */
    async dibujar(n, lienzo, ancho) {
      const pagina = await pdf.getPage(n);
      const base = pagina.getViewport({ scale: 1 }), nitidez = Math.min(devicePixelRatio || 1, 2);
      const vista = pagina.getViewport({ scale: (ancho / base.width) * nitidez });
      Object.assign(lienzo, { width: Math.round(vista.width), height: Math.round(vista.height) });
      await pagina.render({ canvas: lienzo, canvasContext: lienzo.getContext('2d'), viewport: vista }).promise;
    },
    cerrar: () => tarea.destroy(),
  };
}

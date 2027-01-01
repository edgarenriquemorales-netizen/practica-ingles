import { vistaHoy } from './vista-hoy.js';
import { cambiarVista } from './movimiento.js';
import { seguirPantalla } from './pantalla.js';
import { h } from './dom.js';
import { empezar, parar, seguirTiempo } from './crono.js';
import { avisoFlotante } from './flotante.js';

// [ruta, profundidad, lugar en el menú, cómo abrirla]. Lo que no se usa siempre se baja al entrar.
const RUTAS = [
  [/^#\/video\/([\w-]{11})$/, 1, 1, async (id) => (await import('./vista-video.js')).vistaVideo(id)],
  [/^#\/videos$/, 0, 1, async () => (await import('./vista-biblioteca.js')).vistaBiblioteca()],
  [/^#\/tarjetas$/, 0, 2, async () => (await import('./vista-tarjetas.js')).vistaTarjetas()],
  [/^#\/tarjetas\/(\w+)$/, 1, 2, async (s) => (await import('./vista-grupo.js')).vistaGrupo(s)],
  [/^#\/tarjetas\/(\w+)\/conocidas$/, 2, 2, async (s) => (await import('./vista-conocidas.js')).vistaConocidas(s)],
  [/^#\/libro$/, 0, 3, async () => (await import('./vista-libros.js')).vistaLibros()],
  [/^#\/libro\/([\w-]+)$/, 1, 3, async (id) => (await import('./vista-lector.js')).vistaLector(id)],
  [/^/, 0, 0, () => vistaHoy()],
];

const PARTE = [null, 'video', 'tarjetas', 'lectura'];

const app = document.querySelector('#app');
const desplazados = {};
let vista = null, turno = 0;

const buscar = (hash) => { for (const [re, hondo, lugar, abrir] of RUTAS) { const m = hash.match(re); if (m) return { hondo, lugar, abrir: () => abrir(m[1]), video: lugar === 1 && hondo ? m[1] : undefined, parte: hondo ? PARTE[lugar] : null }; } };

async function preparar(ruta) {
  try { return await ruta.abrir(); } catch (e) {
    console.error(e);
    return { el: h('div.vacia.nuevo', {}, h('h1', {}, 'No se pudo cargar la página'), h('p', {}, 'Revisa tu conexión y vuelve a intentarlo.'), h('button.boton.principal', { onclick: () => location.reload() }, 'Reintentar')), destruir() {} };
  }
}

async function ir() {
  const mio = ++turno, hash = location.hash;
  const previa = vista, ruta = buscar(hash), antes = previa?.ruta;
  // guarda el avance antes de leerlo para la pantalla siguiente
  if (previa) { if (!antes.hondo) desplazados[previa.hash] = scrollY; await previa.destruir(); await parar(); }
  const nueva = await preparar(ruta);
  if (mio !== turno) return nueva.destruir();
  Object.assign(nueva, { ruta, hash });

  const nombrar = (clave) => {
    const img = clave && app.querySelector(`.tarjeta[data-id="${CSS.escape(clave)}"] .miniatura`);
    if (img) img.style.viewTransitionName = 'video';
    return img;
  };
  const cambio = () => {
    vista = nueva;
    empezar(ruta.parte);
    app.replaceChildren(nueva.el);
    document.documentElement.classList.toggle('en-video', !!ruta.video);
    scrollTo(0, ruta.hondo ? 0 : desplazados[hash] ?? 0);
    if (antes?.video && !ruta.video) {
      const img = nombrar(antes.video);
      img?.closest('.fila').scrollTo({ left: img.offsetLeft - 60 });
      if (matchMedia('(hover: hover)').matches) img?.closest('a').focus({ preventScroll: true });
    }
    nueva.alMostrar?.({ gesto: !!previa });
  };
  if (!previa) return cambio();
  if (ruta.video) nombrar(ruta.video);
  await cambiarVista(cambio, ruta.hondo > antes.hondo ? 'entra' : ruta.hondo < antes.hondo ? 'sale' : ruta.lugar >= antes.lugar ? 'derecha' : 'izquierda');
}

window.addEventListener('hashchange', ir);
seguirPantalla();
const LISTO = { tarjetas: 'Cumpliste tus minutos de tarjetas.', video: 'Cumpliste tus minutos de video.', lectura: 'Cumpliste tus minutos de lectura.' };
seguirTiempo(({ dia, parte }) => avisoFlotante(dia ? 'Completaste tu día. Puedes seguir o parar aquí.' : LISTO[parte]));
ir();

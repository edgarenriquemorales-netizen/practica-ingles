import { vistaBiblioteca } from './vista-biblioteca.js';
import { vistaVideo } from './vista-video.js';
import { cambiarVista } from './movimiento.js';
import { seguirPantalla } from './pantalla.js';
import { h } from './dom.js';

const app = document.querySelector('#app');
let vista = null, turno = 0, desplazado = 0;

async function preparar(ruta) {
  try {
    const m = ruta.match(/^#\/video\/([\w-]{11})$/);
    return m ? await vistaVideo(m[1]) : await vistaBiblioteca();
  } catch (e) {
    console.error(e);
    return { el: h('div.vacia', {}, h('h1', {}, 'No se pudo cargar la página'), h('p', {}, 'Revisa tu conexión y vuelve a intentarlo.'), h('button.boton.principal', { onclick: () => location.reload() }, 'Reintentar')), destruir() {} };
  }
}

async function ir() {
  const mio = ++turno;
  const previa = vista;
  const idAntes = previa?.id, id = location.hash.match(/^#\/video\/(.+)$/)?.[1];
  const gesto = !!previa;
  if (previa) previa.destruir(); // guarda el avance antes de leerlo para la pantalla siguiente
  if (previa && !idAntes) desplazado = scrollY;
  const nueva = await preparar(location.hash);
  if (mio !== turno) return nueva.destruir();
  nueva.id = id;

  const nombrar = (clave) => {
    const img = clave && app.querySelector(`.tarjeta[data-id="${CSS.escape(clave)}"] .miniatura`);
    if (img) img.style.viewTransitionName = 'video';
    return img;
  };
  const cambio = () => {
    vista = nueva;
    app.replaceChildren(nueva.el);
    document.documentElement.classList.toggle('en-video', !!id);
    scrollTo(0, id ? 0 : desplazado);
    if (!id) {
      const img = nombrar(idAntes);
      img?.closest('.fila').scrollTo({ left: img.offsetLeft - 60 });
      if (idAntes && matchMedia('(hover: hover)').matches) img?.closest('a').focus({ preventScroll: true });
    }
    nueva.alMostrar?.({ gesto });
  };
  if (!previa) return cambio();
  if (id) nombrar(id);
  await cambiarVista(cambio, id ? 'entra' : 'sale');
}

window.addEventListener('hashchange', ir);
seguirPantalla();
ir();

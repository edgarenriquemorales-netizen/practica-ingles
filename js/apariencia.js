import { ICONOS } from './iconos.js';
import { h } from './dom.js';
import { cambiarVista } from './movimiento.js';
import { crearCasilla } from './casillas.js';
import { escena } from './escenas.js';

export function botonModo() {
  const boton = h('button.boton-banda', { type: 'button' });
  const pintar = () => {
    const claro = document.documentElement.dataset.modo === 'claro';
    boton.innerHTML = `${claro ? ICONOS.luna : ICONOS.sol}<span>Modo ${claro ? 'oscuro' : 'claro'}</span>`;
    boton.setAttribute('aria-label', `Modo ${claro ? 'oscuro' : 'claro'}`);
  };
  boton.addEventListener('click', () => cambiarVista(() => {
    const modo = document.documentElement.dataset.modo === 'claro' ? 'oscuro' : 'claro';
    document.documentElement.dataset.modo = modo;
    try { localStorage.setItem('modo', modo); } catch { /* sin permiso para guardar */ }
    pintar();
  }));
  pintar();
  return boton;
}

/** Una palabra escrita en casillas: el título, la racha, los resultados. */
export function rotulo(texto, etiqueta = 'span') {
  const el = h(`${etiqueta}.rotulo`);
  el.append(h('span', { className: 'oculto' }, texto));
  for (const c of texto) {
    const casilla = crearCasilla(c);
    casilla.setAttribute('aria-hidden', 'true');
    el.append(casilla);
  }
  return el;
}

/** Para ir de una sección a otra. */
export function secciones(actual) {
  return h('nav.secciones', { 'aria-label': 'Secciones' }, [['#/', 'Hoy'], ['#/videos', 'Videos'], ['#/tarjetas', 'Tarjetas'], ['#/libro', 'Libro']]
    .map(([href, texto]) => h('a', { href, 'aria-current': href === actual ? 'page' : null }, texto)));
}

/** Lo de arriba en cada sección: la marca, el menú y el modo. */
export const cabecera = (actual) => h('div.portada-arriba', {}, h('p.marca', {}, escena('marca'), 'Práctica de inglés'), secciones(actual), botonModo());

export function colorDeBarra(elemento) {
  document.querySelector('meta[name=theme-color]').content = getComputedStyle(elemento).backgroundColor;
}

export function dibujo(nombre) {
  const t = document.createElement('template');
  t.innerHTML = nombre === 'sol'
    ? '<svg class="sol" viewBox="0 0 240 240" aria-hidden="true"><circle cx="240" cy="240" r="240" fill="#54001A"/><circle cx="240" cy="240" r="202" fill="#9F4717"/><circle cx="240" cy="240" r="164" fill="#DF5D23"/><circle cx="240" cy="240" r="126" fill="#F68F32"/><circle cx="240" cy="240" r="88" fill="#F3D9B4"/></svg>'
    : '<svg class="hojas" viewBox="0 0 200 130" aria-hidden="true"><use href="#ginkgo" x="100" y="20" width="86" height="86" transform="rotate(24 143 63)"/><use href="#haya" x="58" y="58" width="58" height="58" transform="rotate(-38 87 87)"/><use href="#roble" x="10" y="78" width="46" height="46" transform="rotate(62 33 101)"/></svg>';
  return t.content.firstChild;
}

import { Dictado, elegirTapadas } from './dictado.js';
import { VistaFrase } from './casillas.js';
import { conectarEntrada } from './entrada.js';
import { caer, onda, sacudir, voltear, cambiarFrase, desplazamiento } from './movimiento.js';
import { crearSignificado } from './significado.js';
import { enContexto } from './contexto.js';
import { leer, guardar as guardarDato } from './guardado.js';
import { h, avisar, plural } from './dom.js';

const COMPLETA = 'Frase completa. Toca una palabra para traducirla.';
const OCIO = 20000; // más de 20 s sin hacer nada no cuentan como tiempo de la frase

/**
 * avance: { n, actual, fichas, segundos }. Se modifica aquí y se entrega a alCambiar para guardarlo.
 * tocar(frase, velocidad) hace sonar el video. alTerminar() al completar la última.
 */
export function vistaDictado({ video, frases, tapar, avance, tocar, alCambiar, alPasar, alTerminar }) {
  const tactil = matchMedia('(pointer: coarse)').matches;
  const fin = new AbortController();
  const { signal } = fin;
  let d, vista, ultimaVez = performance.now(), lento = 1;

  const campo = h('input.campo', { type: 'text', autocomplete: 'off', autocorrect: 'off', autocapitalize: 'off', spellcheck: false, enterKeyHint: 'go' });
  const zona = h('div.zona');
  const significado = crearSignificado({
    // Si la tarjeta tapa la frase, queda espacio para deslizarla y verla completa
    alCambiar: (alto) => { zona.style.paddingBottom = alto ? `${Math.max(10, zona.getBoundingClientRect().bottom - significado.el.getBoundingClientRect().top + 8)}px` : ''; },
    conContexto: enContexto,
    ya: (p) => leer('pendientes', p),
    guardarla: (x) => guardarDato('pendientes', { ...x, video, veces: 1, fecha: Date.now() }),
  });
  const saltarBoton = h('button.boton', { type: 'button', icono: 'saltar', 'aria-label': 'Saltar esta palabra', onclick: () => saltar() }, h('span', {}, 'Saltar'));
  const traducirBoton = h('button.boton', { type: 'button', icono: 'traducir', 'aria-label': 'Traducir la frase', onclick: () => significado.abrirFrase(frases[avance.n].texto) }, h('span', {}, 'Traducir'));
  const estado = h('p.estado', { role: 'status' });
  const textoBoton = h('span', {}, 'Comprobar');
  const el = h('div.dictado', {}, campo, zona, estado,
    h('div.acciones', {}, significado.el,
      h('button.boton', { type: 'button', icono: 'repetir', 'aria-label': 'Repetir la frase', onclick: () => sonar() }, h('span', {}, 'Repetir'), h('kbd', {}, '↑')),
      h('button.boton', { type: 'button', icono: 'lento', 'aria-label': 'Oír más lento', onclick: () => sonarLento() }, h('span', {}, h('i', {}, 'Más '), 'lento'), h('kbd', {}, '↓')),
      saltarBoton, traducirBoton,
      h('button.boton.principal', { type: 'button', onclick: () => comprobar() }, textoBoton, h('kbd', {}, 'Enter'))));
  // Los botones no le quitan el foco a la escritura: así el teclado del celular no se cierra
  for (const e of ['pointerdown', 'mousedown']) el.querySelector('.acciones').addEventListener(e, (x) => { if (document.activeElement === campo) x.preventDefault(); });

  function latido() {
    const ahora = performance.now();
    if (!d?.completa) avance.segundos += Math.min(OCIO, ahora - ultimaVez) / 1000;
    ultimaVez = ahora;
  }

  function guardar() {
    const tocada = d.fallos > 0 || d.casillas.some((c) => !c.fija && c.escrita) || d.completa;
    avance.actual = tocada ? d.exportar() : null;
    alCambiar();
  }

  function sonar(velocidad = 1) {
    latido();
    if (velocidad === 1) lento = 1;
    tocar(frases[avance.n], velocidad);
  }
  // La primera vez a 0.75; si insisto, a 0.5
  function sonarLento() {
    lento = lento === 0.75 ? 0.5 : 0.75;
    sonar(lento);
  }

  function colocarCampo() {
    const c = d.casillas[d.cursor], caja = vista.casillas[d.cursor];
    if (!caja) return;
    const p = d.palabras[c.palabra];
    campo.setAttribute('aria-label', `Palabra ${c.palabra + 1} de ${d.palabras.length}, letra ${p.casillas.indexOf(d.cursor) + 1} de ${p.casillas.length}`);
    const arriba = caja.offsetTop + caja.offsetParent.offsetTop, abajo = arriba + caja.offsetHeight;
    if (arriba < zona.scrollTop + 8 || abajo > zona.scrollTop + zona.clientHeight - 6) {
      zona.scrollTo({ top: arriba - (zona.clientHeight - caja.offsetHeight) / 2, behavior: desplazamiento() });
    }
    // El campo invisible vive fuera de lo que se desplaza, siempre a la vista, para que el navegador no mueva nada
    const alto = Math.min(caja.offsetHeight, zona.clientHeight);
    Object.assign(campo.style, {
      left: `${caja.offsetLeft + caja.offsetParent.offsetLeft}px`, width: `${caja.offsetWidth}px`, height: `${alto}px`,
      top: `${zona.offsetTop + Math.max(0, Math.min(arriba - zona.scrollTop, zona.clientHeight - alto))}px`,
    });
  }

  function medidas() {
    if (!zona.clientWidth) return;
    const e = getComputedStyle(zona);
    const compacto = document.documentElement.classList.contains('compacto');
    vista.ajustar(zona.clientWidth - parseFloat(e.paddingLeft) - parseFloat(e.paddingRight), compacto ? (innerWidth < 600 ? 27 : 32) : innerWidth >= 900 ? 46 : 30);
    colocarCampo();
  }

  function pintar() {
    vista.pintar();
    if (el.isConnected) colocarCampo();
  }

  function abrir({ sonido = true } = {}) {
    significado.cerrar();
    const vieja = zona.querySelector('.frase:not(.sale)');
    const texto = frases[avance.n].texto;
    d = Dictado.restaurar(avance.actual, texto);
    const seguia = !!d;
    d ??= new Dictado(texto, { tapadas: tapar ? elegirTapadas(texto) : null });
    vista = new VistaFrase(d);
    ultimaVez = performance.now();
    lento = 1;
    zona.append(vista.el);
    zona.scrollTop = 0;
    medidas();
    pintar();
    if (vieja) cambiarFrase(vieja, vista.el);
    rotularBoton();
    alPasar(d.completa ? avance.n + 1 : avance.n);
    avisar(estado, d.completa ? COMPLETA : seguia && d.casillas.some((c) => !c.fija && c.escrita) ? 'Aquí te quedaste.' : tapar ? 'Escribe las palabras que faltan.' : 'Escribe lo que oyes.', d.completa ? 'acierto' : '');
    if (sonido) sonar();
  }

  /** Al completar la frase sale su traducción, sin pedirla. */
  async function traducirSola() {
    const n = avance.n;
    const bien = await significado.abrirFrase(frases[n].texto, { sola: true });
    if (!bien && !signal.aborted && n === avance.n && d.completa) avisar(estado, 'Frase completa. No pude traducirla: falla la conexión o se acabó el límite de hoy.', 'acierto');
  }

  function cerrarFrase() {
    avisar(estado, COMPLETA, 'acierto');
    traducirSola();
    rotularBoton();
    alPasar(avance.n + 1);
  }

  function saltar() {
    significado.cerrar();
    const r = d.saltar();
    if (!r) return;
    latido();
    pintar();
    r.puestas.forEach((i) => voltear(vista.casillas[i]));
    if (d.completa) cerrarFrase();
    else avisar(estado, 'Te la escribí. Tócala para ver qué significa.');
    guardar();
  }

  const ultima = () => avance.n + 1 >= frases.length;
  function rotularBoton() {
    textoBoton.textContent = d.completa ? (ultima() ? 'Ver resultado' : 'Siguiente') : 'Comprobar';
    saltarBoton.hidden = d.completa;
    traducirBoton.hidden = !d.completa; // antes daría la respuesta
  }

  function comprobar() {
    if (d.completa) {
      const { bien, total } = d.aLaPrimera;
      avance.fichas[avance.n] = { bien, total, falladas: d.falladas, segundos: Math.round(avance.segundos * 10) / 10 };
      avance.actual = null;
      avance.segundos = 0;
      if (ultima()) return alTerminar();
      avance.n++;
      abrir();
      enfocar(); // con el gesto de «Siguiente» el celular abre el teclado
      return guardar();
    }
    latido();
    significado.cerrar();
    const r = d.comprobar();
    // La onda va antes de pintar para que el color avance con ella, dentro de cada palabra
    for (const p of r.nuevas) onda(d.palabras[p].casillas.map((i) => vista.casillas[i]));
    pintar();
    r.malas.forEach((i) => sacudir(vista.casillas[i]));
    if (r.revelada >= 0) voltear(vista.casillas[r.revelada]);
    if (r.tipo === 'vacia') avisar(estado, 'Escribe al menos una letra antes de comprobar.');
    else if (r.tipo === 'completa') {
      cerrarFrase();
    } else {
      const partes = [];
      if (r.malas.length) partes.push(`${plural(r.malas.length, 'letra', 'letras')} por corregir`);
      if (r.faltan) partes.push(r.malas.length ? `${r.faltan} sin escribir` : `${plural(r.faltan, 'letra', 'letras')} sin escribir`);
      avisar(estado, partes.join(' y ') + (r.revelada >= 0 ? '. Te doy una letra.' : ''), 'error');
    }
    guardar();
  }

  const entrada = conectarEntrada(campo, {
    escribir(c) {
      significado.cerrar();
      const i = d.escribir(c);
      if (i < 0) return;
      latido();
      pintar();
      caer(vista.casillas[i].firstElementChild);
      guardar();
    },
    borrar() { if (d.borrar() >= 0) { latido(); pintar(); guardar(); } },
    espacio() { d.espacio(); pintar(); },
    tecla(k) {
      if (k === 'Enter') comprobar();
      else if (k === 'ArrowUp') sonar();
      else if (k === 'ArrowDown') sonarLento();
      else if (k === 'ArrowLeft' || k === 'ArrowRight') { d.mover(k === 'ArrowLeft' ? -1 : 1); pintar(); }
      else if (k === 'Escape') significado.cerrar();
      else return false;
      return true;
    },
  });

  const enfocar = () => campo.focus({ preventScroll: true });
  // Tocar una palabra ya escrita muestra su significado, sin mover el foco ni cerrar el teclado
  const mostrar = (el) => { const i = Number(el.dataset.palabra); significado.abrir(d.palabras[i].texto, frases[avance.n].texto, i); };
  zona.addEventListener('mousedown', (e) => { if (e.target.closest('[data-palabra]')) e.preventDefault(); });
  zona.addEventListener('keydown', (e) => {
    const el = e.target.closest('[data-palabra]');
    if (el && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); mostrar(el); }
  });
  el.addEventListener('keydown', (e) => { if (e.key === 'Escape') significado.cerrar(); });
  zona.addEventListener('click', (e) => {
    const palabra = e.target.closest('[data-palabra]');
    if (palabra) return mostrar(palabra);
    significado.cerrar();
    if (d.completa) return;
    // El primer toque solo abre el teclado; ya con letras, elige la casilla que toqué
    const empezando = document.activeElement !== campo && !d.casillas.some((c) => !c.fija && c.escrita);
    const i = empezando ? -1 : vista.cercana(e.clientX, e.clientY);
    if (i >= 0) d.irA(i);
    entrada.reiniciar();
    enfocar();
    pintar();
  });
  window.addEventListener('pantalla', medidas, { signal });
  // Si el video se queda con el foco en la computadora, las teclas vuelven a la frase
  window.addEventListener('blur', () => setTimeout(() => { if (!tactil && document.activeElement?.tagName === 'IFRAME') enfocar(); }, 50), { signal });
  document.addEventListener('visibilitychange', () => { document.hidden ? (latido(), guardar()) : (ultimaVez = performance.now()); }, { signal });
  document.fonts?.ready.then(() => { if (!signal.aborted) medidas(); });

  abrir({ sonido: false });
  return {
    el,
    empezar({ sonido }) { medidas(); if (!tactil) enfocar(); if (d.completa) traducirSola(); else if (sonido) sonar(); },
    decir: (texto, tipo) => avisar(estado, texto, tipo),
    soltar() { fin.abort(); },
    destruir() { latido(); guardar(); fin.abort(); },
  };
}

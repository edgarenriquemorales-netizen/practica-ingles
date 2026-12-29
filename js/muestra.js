// Etapa 1: el dictado con frases inventadas, para aprobar colores y movimiento.

import { Dictado } from './dictado.js';
import { VistaFrase, crearCasilla, crearSigno } from './casillas.js';
import { conectarEntrada } from './entrada.js';
import { seguirPantalla } from './pantalla.js';
import { caer, onda, sacudir, voltear, cambiarFrase, fundido, caenHojas, desplazamiento } from './movimiento.js';
import { decir } from './voz.js';

const FRASES = [
  { texto: "Don't worry, I'll be there at 5:30.", tapadas: [1, 3, 6] },
  { texto: 'The U.S. team paid $3,000 for a well-known chair.', tapadas: [1, 4, 7] },
  { texto: "It's only Monday, and somebody already broke it.", tapadas: [2, 4, 6] },
];
const TINTA = { industria: '#778F77', viajes: '#DA7B4F', peliculas: '#D1B1A4', sitcoms: '#F4A103' };
const ICONOS = {
  acierto: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 13l5 5L20 6"/></svg>',
  error: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>',
  luna: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5z"/></svg>',
  sol: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4.5"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.4 1.4M17.6 17.6L19 19M5 19l1.4-1.4M17.6 6.4L19 5"/></svg>',
};

const $ = (s) => document.querySelector(s);
const app = $('.app'), zona = $('#zona'), campo = $('#campo'), estado = $('#estado');
const tactil = matchMedia('(pointer: coarse)').matches;

let n = 0, d, vista, tapar = false, cuenta = { bien: 0, total: 0 }, terminado = false;

const plural = (k, uno, varios) => `${k} ${k === 1 ? uno : varios}`;

function avisar(texto, tipo = '') {
  estado.className = `estado ${tipo}`;
  estado.innerHTML = ICONOS[tipo] ?? '';
  estado.append(texto);
}

function colocarCampo() {
  const el = vista?.casillas[d.cursor];
  if (!el || terminado) return;
  const c = d.casillas[d.cursor], p = d.palabras[c.palabra];
  campo.setAttribute('aria-label', `Palabra ${c.palabra + 1} de ${d.palabras.length}, letra ${p.casillas.indexOf(d.cursor) + 1} de ${p.casillas.length}`);
  // Si el renglón no se ve completo, la frase se desplaza hasta él
  const arriba = el.offsetTop + el.offsetParent.offsetTop, abajo = arriba + el.offsetHeight;
  if (arriba < zona.scrollTop + 8 || abajo > zona.scrollTop + zona.clientHeight - 6) {
    zona.scrollTo({ top: arriba - (zona.clientHeight - el.offsetHeight) / 2, behavior: desplazamiento() });
  }
  // El campo invisible vive fuera de lo que se desplaza, siempre a la vista, para que el navegador no mueva nada
  const alto = Math.min(el.offsetHeight, zona.clientHeight);
  Object.assign(campo.style, {
    left: `${el.offsetLeft + el.offsetParent.offsetLeft}px`, width: `${el.offsetWidth}px`, height: `${alto}px`,
    top: `${zona.offsetTop + Math.max(0, Math.min(arriba - zona.scrollTop, zona.clientHeight - alto))}px`,
  });
}

function medidas() {
  if (!vista || terminado) return;
  const estilo = getComputedStyle(zona);
  const ancho = zona.clientWidth - parseFloat(estilo.paddingLeft) - parseFloat(estilo.paddingRight);
  const compacto = document.documentElement.classList.contains('compacto');
  vista.ajustar(ancho, innerWidth >= 900 ? 46 : compacto ? 27 : 30);
  colocarCampo();
}

function pintar() {
  vista.pintar();
  colocarCampo();
}

function textoBoton() {
  $('#repetir').hidden = $('#lento').hidden = terminado;
  $('#comprobar span').textContent = terminado ? 'Empezar de nuevo' : d.completa ? (n + 1 < FRASES.length ? 'Siguiente' : 'Ver resultado') : 'Comprobar';
}

function pintarAvance() {
  $('.avance').replaceChildren(...FRASES.map((_, i) => {
    const el = document.createElement('i');
    el.className = i < n || terminado || (i === n && d.completa) ? 'hecha' : i === n ? 'actual' : '';
    return el;
  }));
  $('#cuenta').textContent = `Frase ${n + 1} de ${FRASES.length}`;
}

function abrir(i, { sonar = true, sentido = 1 } = {}) {
  const vieja = zona.querySelector('.frase:not(.sale), .final');
  n = i;
  terminado = false;
  d = new Dictado(FRASES[i].texto, { tapadas: tapar ? FRASES[i].tapadas : null });
  vista = new VistaFrase(d);
  zona.append(vista.el);
  zona.scrollTop = 0;
  medidas();
  pintar();
  if (vieja) cambiarFrase(vieja, vista.el, sentido);
  textoBoton();
  pintarAvance();
  avisar(tactil ? 'Escribe lo que oyes.' : 'Escribe lo que oyes. Los signos ya están puestos.');
  if (sonar) sonarFrase();
}

function sonarFrase(lento = false) {
  if (terminado) return;
  if (!decir(FRASES[n].texto, lento)) avisar('Este navegador no tiene voz en inglés. Pulsa «Frase».');
}

function terminar() {
  terminado = true;
  const vieja = vista.el;
  const pct = Math.round((cuenta.bien / Math.max(1, cuenta.total)) * 100);
  const el = Object.assign(document.createElement('div'), { className: 'final' });
  const cifra = Object.assign(document.createElement('div'), { className: 'cifra' });
  cifra.setAttribute('role', 'img');
  cifra.setAttribute('aria-label', `${pct} por ciento`);
  const casillas = [...String(pct)].map(crearCasilla);
  cifra.append(...casillas, crearSigno('%'));
  el.append(cifra, Object.assign(document.createElement('p'), { textContent: `${cuenta.bien} de ${plural(cuenta.total, 'palabra', 'palabras')} a la primera` }));
  zona.append(el);
  zona.scrollTop = 0;
  cambiarFrase(vieja, el);
  casillas.forEach(voltear);
  caenHojas();
  textoBoton();
  pintarAvance();
  avisar('');
}

function mostrarRevision(r) {
  // La onda va antes de pintar para que el color avance con ella, dentro de cada palabra
  for (const p of r.nuevas) onda(d.palabras[p].casillas.map((i) => vista.casillas[i]));
  pintar();
  r.malas.forEach((i) => sacudir(vista.casillas[i]));
  if (r.revelada >= 0) voltear(vista.casillas[r.revelada]);
  if (r.tipo === 'vacia') avisar('Escribe al menos una letra antes de comprobar.');
  else if (r.tipo === 'completa') {
    const { bien, total } = d.aLaPrimera;
    cuenta.bien += bien;
    cuenta.total += total;
    avisar('Frase completa', 'acierto');
    textoBoton();
    pintarAvance();
  } else {
    const partes = [];
    if (r.malas.length) partes.push(`${plural(r.malas.length, 'letra', 'letras')} por corregir`);
    if (r.faltan) partes.push(r.malas.length ? `${r.faltan} sin escribir` : `${plural(r.faltan, 'letra', 'letras')} sin escribir`);
    avisar(partes.join(' y ') + (r.revelada >= 0 ? '. Te doy una letra.' : ''), 'error');
  }
}

function comprobar() {
  if (terminado) {
    cuenta = { bien: 0, total: 0 };
    abrir(0, { sentido: -1 });
  } else if (d.completa) {
    n + 1 < FRASES.length ? abrir(n + 1) : terminar();
  } else mostrarRevision(d.comprobar());
}

const entrada = conectarEntrada(campo, {
  escribir(c) {
    if (terminado) return;
    const i = d.escribir(c);
    if (i < 0) return;
    pintar();
    caer(vista.casillas[i].firstElementChild);
  },
  borrar() { if (!terminado && d.borrar() >= 0) pintar(); },
  espacio() { if (!terminado) { d.espacio(); pintar(); } },
  tecla(k) {
    if (k === 'Enter') comprobar();
    else if (k === 'ArrowUp') sonarFrase();
    else if (k === 'ArrowDown') sonarFrase(true);
    else if (k === 'ArrowLeft' || k === 'ArrowRight') { if (!terminado) { d.mover(k === 'ArrowLeft' ? -1 : 1); pintar(); } }
    else return false;
    return true;
  },
});

const enfocar = () => campo.focus({ preventScroll: true });

zona.addEventListener('click', (e) => {
  if (terminado || d.completa) return;
  // El primer toque solo abre el teclado; ya con letras, elige la casilla que toqué
  const empezando = document.activeElement !== campo && !d.casillas.some((c) => !c.fija && c.escrita);
  const i = empezando ? -1 : vista.cercana(e.clientX, e.clientY);
  if (i >= 0) d.irA(i);
  entrada.reiniciar();
  enfocar();
  pintar();
});

// Los botones no le quitan el foco a la escritura: así el teclado del celular no se cierra
for (const b of document.querySelectorAll('.acciones .boton, .pruebas .boton')) {
  b.addEventListener('pointerdown', (e) => { if (document.activeElement === campo) e.preventDefault(); });
  b.addEventListener('mousedown', (e) => { if (document.activeElement === campo) e.preventDefault(); });
}
$('#comprobar').addEventListener('click', comprobar);
$('#repetir').addEventListener('click', () => sonarFrase());
$('#lento').addEventListener('click', () => sonarFrase(true));

for (const r of document.querySelectorAll('[name=tapar]')) {
  r.addEventListener('change', () => {
    tapar = r.value === 'algunas';
    cuenta = { bien: 0, total: 0 };
    abrir(terminado ? 0 : n, { sonar: false });
  });
}

// Controles de la muestra
const ver = {
  acierto() {
    if (terminado || d.completa) abrir(terminado ? 0 : n, { sonar: false });
    d.casillas.forEach((c) => { if (!c.fija) c.escrita = c.esperada; });
    mostrarRevision(d.comprobar());
  },
  error() {
    if (terminado || d.completa) abrir(terminado ? 0 : n, { sonar: false });
    const p = d.palabras.find((x) => !x.lista && x.casillas.length > 2) ?? d.palabras.find((x) => !x.lista);
    p.casillas.forEach((i, k) => {
      const c = d.casillas[i];
      if (!c.fija) c.escrita = k === 1 || k === 2 ? (c.esperada === 'e' ? 'a' : 'e') : c.esperada;
    });
    mostrarRevision(d.comprobar({ contar: false }));
  },
  revelada() {
    if (terminado || d.completa) abrir(terminado ? 0 : n, { sonar: false });
    const nuevas = [];
    const i = d.revelar(nuevas);
    if (i >= 0) mostrarRevision({ tipo: d.completa ? 'completa' : 'revelada', nuevas, malas: [], faltan: 0, revelada: i });
    if (i >= 0 && !d.completa) avisar('Letra revelada');
  },
  hojas: () => caenHojas(),
  frase() { if (!terminado) avisar(FRASES[n].texto); },
};
for (const b of document.querySelectorAll('[data-ver]')) b.addEventListener('click', () => ver[b.dataset.ver]());

function ponerTema(tema) {
  app.dataset.tema = tema;
  $('meta[name=theme-color]').content = TINTA[tema];
  for (const b of document.querySelectorAll('.temas button')) b.setAttribute('aria-pressed', b.dataset.tema === tema);
}
for (const b of document.querySelectorAll('.temas button')) b.addEventListener('click', () => fundido(() => ponerTema(b.dataset.tema)));

function ponerModo(modo) {
  document.documentElement.dataset.modo = modo;
  $('#modo').innerHTML = modo === 'claro' ? `${ICONOS.luna}Modo oscuro` : `${ICONOS.sol}Modo claro`;
}
$('#modo').addEventListener('click', () => {
  const modo = document.documentElement.dataset.modo === 'claro' ? 'oscuro' : 'claro';
  fundido(() => ponerModo(modo));
  try { localStorage.setItem('modo', modo); } catch { /* sin permiso para guardar: no pasa nada */ }
});

$('.rotulo').append(...[...'Dictado'].map(crearCasilla));
ponerTema('sitcoms');
ponerModo(document.documentElement.dataset.modo);
abrir(0, { sonar: false });
seguirPantalla(medidas);
document.fonts?.ready.then(medidas);
if (!tactil) enfocar();

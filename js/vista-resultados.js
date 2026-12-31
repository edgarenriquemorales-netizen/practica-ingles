import { h, avisar, plural } from './dom.js';
import { ICONOS } from './iconos.js';
import { crearCasilla, crearSigno } from './casillas.js';
import { ANIMALES, velocidad, porcentaje, masFalladas } from './resultados.js';
import { carrera, caenHojas } from './movimiento.js';
import { guardar, todos } from './guardado.js';
import { buscarEnFrase } from './contexto.js';
import { conocida, traducirFrase } from './traduccion.js';
import { dibujo } from './apariencia.js';

function cifra(pct) {
  const caja = h('div.cifra', { role: 'img', 'aria-label': `${pct} por ciento de aciertos` });
  const poner = (n) => {
    const t = String(n);
    if (caja.dataset.n === t) return;
    caja.dataset.n = t;
    caja.replaceChildren(...[...t].map(crearCasilla), crearSigno('%'));
  };
  poner(0);
  return { caja, poner };
}

function palabras(lista, video, frases) {
  if (!lista.length) return h('section', {}, h('h3', {}, 'Palabras más falladas'), h('p', {}, 'Ninguna. Escribiste todo bien a la primera.'));
  const estado = h('p.estado', { role: 'status' });
  const boton = h('button.boton', { type: 'button', onclick: async () => {
    try {
      const ya = new Map((await todos('pendientes')).map((p) => [p.palabra, p]));
      for (const x of lista) {
        const frase = frases[x.frase]?.texto ?? '', antes = ya.get(x.palabra);
        const es = antes?.es || (frase && buscarEnFrase(await conocida(x.palabra), await traducirFrase(frase))) || '';
        await guardar('pendientes', { ...antes, palabra: x.palabra, frase, es, video: video.id, veces: x.veces + (ya.get(x.palabra)?.veces ?? 0), fecha: Date.now() });
      }
      boton.remove();
      avisar(estado, `${plural(lista.length, 'palabra guardada', 'palabras guardadas')} para tus tarjetas`, 'acierto');
      estado.after(h('a.boton', { href: '#/tarjetas' }, 'Ver mis tarjetas'));
    } catch { avisar(estado, 'No se pudieron guardar. Revisa que tu navegador tenga espacio libre.', 'error'); }
  } }, 'Mandar a las tarjetas');
  return h('section', {}, h('h3', {}, 'Palabras más falladas'),
    h('ul.falladas', {}, lista.map((x) => h('li', { lang: 'en' }, x.palabra, h('span', { lang: 'es' }, plural(x.veces, 'fallo', 'fallos'))))), boton, estado);
}

function preguntas(lista) {
  if (!lista?.length) return null;
  return h('section', {}, h('h3', {}, '¿Qué entendiste?'), lista.map((p, n) => {
    const explicacion = h('p.explicacion', { role: 'status' });
    const opciones = p.opciones.map((o, i) => h('button.opcion', { type: 'button', onclick: () => {
      opciones.forEach((b, k) => {
        b.disabled = true;
        if (k === p.correcta) { b.classList.add('es-correcta'); b.insertAdjacentHTML('afterbegin', ICONOS.acierto); }
        else if (k === i) { b.classList.add('es-mala'); b.insertAdjacentHTML('afterbegin', ICONOS.error); }
      });
      explicacion.append(h('strong', {}, i === p.correcta ? 'Correcto. ' : 'No es esa. '), p.explicacion);
    } }, h('span', { lang: 'en' }, o)));
    return h('fieldset.pregunta', {}, h('legend', { lang: 'en' }, `${n + 1}. ${p.pregunta}`), opciones, explicacion);
  }));
}

export function vistaResultados({ video, frases, avance, repetir }) {
  const fichas = avance.fichas.filter(Boolean);
  const pct = porcentaje(fichas), v = velocidad(fichas);
  const bien = fichas.reduce((s, f) => s + f.bien, 0), total = fichas.reduce((s, f) => s + f.total, 0);
  const { caja, poner } = cifra(pct);
  const corredor = h('span.corredor', { 'aria-hidden': 'true' }, h('span', {}, v.animal.emoji));
  const pista = h('div.pista', {}, h('div.marcas', { 'aria-hidden': 'true' }, ANIMALES.map((a) => h('span', { className: a === v.animal ? 'tuya' : '' }, a.nombre))), corredor);
  const el = h('div.panel.resultado', {}, dibujo('hojas'),
    h('section', {}, caja, h('p', {}, `${bien} de ${plural(total, 'palabra', 'palabras')} a la primera`)),
    h('section', {}, h('h3', {}, `Vas a paso de ${v.animal.nombre.toLowerCase()}`), h('p', {}, `${plural(Math.round(v.porFrase), 'segundo', 'segundos')} por frase, contando las repeticiones`), pista),
    palabras(masFalladas(fichas), video, frases),
    preguntas(video.preguntas),
    h('div.acciones-panel', {}, h('button.boton.principal', { type: 'button', onclick: repetir }, 'Hacerlo otra vez'), h('a.boton', { href: '#/videos' }, 'Volver a los videos')));
  return { el, empezar({ celebrar }) {
    carrera(corredor, Math.max(0, pista.clientWidth * v.avance - corredor.offsetWidth), (k) => poner(Math.round(pct * k)));
    if (celebrar) caenHojas();
  } };
}

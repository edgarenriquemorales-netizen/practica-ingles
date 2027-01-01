import { h, avisar, plural } from './dom.js';
import { ICONOS } from './iconos.js';
import { cabecera, rotulo, colorDeBarra } from './apariencia.js';
import { escena } from './escenas.js';
import { completada, pendientes, estadoDeNiveles, elDia, ESCALONES } from './tarjetas.js';
import { misPalabras, leerProgreso, palabrasDe, SECCIONES, TEMA_NIVEL } from './mazos.js';
import { guardar, leer, quitar, todos } from './guardado.js';

const VACIAS = {
  libro: ['Aún no guardas palabras de un libro.', '#/libro', 'Abrir mi libro'],
  videos: ['Aún no mandas palabras desde los videos.', '#/videos', 'Ver los videos'],
};

const barra = (listas, total) => h('span.barrita', { 'aria-hidden': 'true' }, h('i', { style: `transform:scaleX(${total ? listas / total : 0})` }));

function situacion(tocan, listas, total, aMedias) {
  if (aMedias) return 'Tienes un grupo a medias';
  if (listas === total) return 'Todas completadas';
  return tocan ? `${plural(tocan, 'palabra toca', 'palabras tocan')} hoy` : `${listas} de ${total} completadas`;
}

/** Ver, corregir o quitar lo que guardé. */
function listaDe(seccion, palabras, progreso, alCambiar) {
  const { tienda } = SECCIONES[seccion];
  const estado = h('p.estado', { role: 'status' });
  const filas = h('ul.guardadas', {}, palabras.map((p) => {
    const es = h('input', { type: 'text', value: p.es, placeholder: 'Sin traducción', 'aria-label': `Significado de ${p.en}`, onchange: async () => {
      const g = await leer(tienda, p.en);
      if (g) await guardar(tienda, { ...g, es: es.value.trim() });
      avisar(estado, `Guardé el significado de «${p.en}».`, 'acierto');
    } });
    const fila = h('li', {}, h('b', { lang: 'en' }, p.en), es, h('span.puntos', { role: 'img', 'aria-label': `Escalón ${progreso.get(p.en)?.escalon ?? 0} de ${ESCALONES}` }, puntos(progreso.get(p.en)?.escalon ?? 0)),
      h('button.boton-solo', { type: 'button', icono: 'borrar', 'aria-label': `Quitar ${p.en}`, onclick: async () => {
        const g = await leer(tienda, p.en);
        await quitar(tienda, p.en);
        const siguiente = (fila.nextElementSibling ?? fila.previousElementSibling)?.querySelector('button');
        fila.hidden = true;
        avisar(estado, `Quité «${p.en}». `);
        const deshacer = h('button.enlace', { type: 'button', onclick: async () => { await guardar(tienda, g); fila.hidden = false; avisar(estado, `«${p.en}» sigue en tus tarjetas.`, 'acierto'); alCambiar(1); } }, 'Deshacer');
        estado.append(deshacer);
        (siguiente ?? deshacer).focus();
        alCambiar(-1);
      } }));
    return fila;
  }));
  return h('details.mis-palabras', {}, h('summary', {}, 'Ver y corregir mis palabras'), estado, filas);
}

export const puntos = (n) => Array.from({ length: ESCALONES }, (_, i) => h('i', { className: i < n ? 'lleno' : '' }));

export async function vistaTarjetas() {
  const hoy = elDia();
  const [lista, progreso, grupos] = await Promise.all([misPalabras(), leerProgreso(), todos('grupos')]);
  const aMedias = new Set(grupos.map((g) => g.seccion));

  const mias = await Promise.all(Object.keys(SECCIONES).map(async (s) => {
    const palabras = await palabrasDe(s);
    if (!palabras.length) return h('section.mazo', { 'data-tema': SECCIONES[s].tema }, h('h3', {}, SECCIONES[s].nombre), h('p', {}, VACIAS[s][0]), h('a.boton', { href: VACIAS[s][1] }, VACIAS[s][2]));
    const listas = palabras.filter((p) => completada(progreso.get(p.en))).length;
    let total = palabras.length;
    const cuenta = h('span', {}, plural(total, 'palabra', 'palabras'));
    const boton = listas < total && h('a.boton.principal', { href: `#/tarjetas/${s}` }, aMedias.has(s) ? 'Seguir' : 'Practicar');
    return h('section.mazo', { 'data-tema': SECCIONES[s].tema }, h('h3', {}, SECCIONES[s].nombre), h('p', {}, cuenta, ` · ${situacion(pendientes(palabras, progreso, hoy).length, listas, total, aMedias.has(s))}`), barra(listas, total),
      boton && h('div.mazo-botones', {}, boton, h('a.boton', { href: `#/tarjetas/${s}/conocidas` }, 'Quitar dominadas')), listaDe(s, palabras, progreso, (d) => { total += d; cuenta.textContent = plural(total, 'palabra', 'palabras'); if (boton) boton.parentElement.hidden = total <= 0; }));
  }));

  const detalle = (n) => {
    if (!n.abierto) return `${n.palabras.length} palabras`;
    if (n.completo) return 'Las sabes todas';
    if (aMedias.has(n.nivel)) return 'Tienes un grupo a medias';
    const tocan = pendientes(n.palabras, progreso, hoy).length;
    if (tocan) return `${plural(tocan, 'palabra toca', 'palabras tocan')} hoy`;
    return n.palabras.some((p) => progreso.get(p.en)?.visto) ? 'Hoy ya repasaste; puedes ver palabras nuevas' : 'Sin empezar';
  };
  const niveles = estadoDeNiveles(lista, progreso).map((n, i, todosN) => {
    const cuerpo = [rotulo(n.nivel), h('span.nivel-texto', {},
      h('strong', {}, n.completo ? 'Nivel completado' : n.abierto ? `${n.listas} de ${n.palabras.length} completadas` : `Se abre al completar ${todosN[i - 1]?.nivel}`),
      h('span', {}, detalle(n)),
      n.abierto && barra(n.listas, n.palabras.length))];
    if (!n.abierto) { const el = h('div.nivel.cerrado', { 'data-tema': TEMA_NIVEL[n.nivel] }, cuerpo); el.insertAdjacentHTML('beforeend', ICONOS.candado); return el; }
    if (n.completo) { const el = h('div.nivel', { 'data-tema': TEMA_NIVEL[n.nivel] }, cuerpo); el.insertAdjacentHTML('beforeend', ICONOS.acierto); return el; }
    const el = h('a.nivel', { href: `#/tarjetas/${n.nivel}`, 'data-tema': TEMA_NIVEL[n.nivel] }, cuerpo);
    el.insertAdjacentHTML('beforeend', ICONOS.siguiente);
    return h('div.nivel-abre', {}, el, h('a.boton', { href: `#/tarjetas/${n.nivel}/conocidas` }, 'Quitar dominadas'));
  });

  const el = h('div.biblioteca.nuevo.entra', {},
    h('header.portada.breve', {},
      cabecera('#/tarjetas'),
      h('div.portada-centro', {}, escena('mazos'), h('div.portada-texto', {},
        h('h1', {}, 'Tarjetas', h('span', {}, 'Practica en grupos de diez')),
        h('p', {}, 'Cada palabra sube un escalón por día. Con cinco, está completada.')))),
    h('main.mazos', {},
      h('h2', {}, 'Mis palabras'), h('div.mazo-fila', {}, mias),
      h('h2', {}, 'Niveles'), h('div.niveles', {}, niveles)));
  return { el, alMostrar: () => { colorDeBarra(el.querySelector('.portada')); setTimeout(() => el.classList.remove('entra'), 900); }, destruir() {} };
}

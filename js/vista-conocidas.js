// Quitar de una vez las palabras que ya conozco: se tocan y se confirman juntas.
import { h, avisar, plural } from './dom.js';
import { botonModo, colorDeBarra } from './apariencia.js';
import { ICONOS } from './iconos.js';
import { elDia, dominar, nueva, completada, estadoDeNiveles, sinPalabras, NIVELES } from './tarjetas.js';
import { palabrasDe, leerProgreso, misPalabras, nombreDe, temaDe, existe } from './mazos.js';
import { guardar, leer, quitar } from './guardado.js';

export async function vistaConocidas(seccion) {
  const vacia = (titulo, texto) => ({ el: h('div.vacia.nuevo', {}, h('h1', {}, titulo), h('p', {}, texto), h('a.boton', { href: '#/tarjetas' }, 'Volver a las tarjetas')), destruir() {} });
  if (!existe(seccion)) return vacia('No encontré esas tarjetas', 'Elige una sección de la lista.');
  const [progreso, lista, palabras] = await Promise.all([leerProgreso(), misPalabras(), palabrasDe(seccion)]);
  const i = NIVELES.indexOf(seccion);
  if (i > 0 && !estadoDeNiveles(lista, progreso)[i].abierto) return vacia(`El nivel ${seccion} sigue cerrado`, `Se abre cuando completes las palabras de ${NIVELES[i - 1]}.`);

  const elegidas = new Set();
  const estado = h('p.estado', { role: 'status' });
  const titulo = h('h1');
  const rejilla = h('div.conocidas', { role: 'group', 'aria-label': 'Palabras' });
  const quitarBoton = h('button.boton.principal', { type: 'button', onclick: () => confirmar() });
  const todas = h('button.boton', { type: 'button', onclick: () => {
    const marcar = elegidas.size < quedan().length;
    elegidas.clear();
    if (marcar) quedan().forEach((p) => elegidas.add(p.en));
    pintar();
  } });
  const practicar = h('a.boton', { href: `#/tarjetas/${seccion}` }, 'Practicar');
  const volver = h('a.boton', { href: '#/tarjetas' }, 'Volver a las tarjetas');
  const quedan = () => palabras.filter((p) => !completada(progreso.get(p.en)));

  const fichas = new Map(palabras.map((p) => {
    const b = h('button.conocida', { type: 'button', onclick: () => { elegidas.has(p.en) ? elegidas.delete(p.en) : elegidas.add(p.en); pintar(); } }, h('b', { lang: 'en' }, p.en), h('span', {}, p.es || 'Sin traducción'));
    b.insertAdjacentHTML('beforeend', ICONOS.acierto);
    return [p.en, b];
  }));

  function pintar() {
    const n = elegidas.size, hay = quedan().length;
    for (const [en, b] of fichas) b.setAttribute('aria-pressed', elegidas.has(en));
    titulo.textContent = hay ? 'Toca las que ya conoces' : 'Ya no quedan palabras aquí';
    quitarBoton.textContent = `Quitar ${plural(n, 'palabra', 'palabras')}`;
    quitarBoton.hidden = !n;
    quitarBoton.disabled = false;
    todas.textContent = n && n === hay ? 'Desmarcar todas' : 'Marcar todas';
    todas.hidden = !hay;
    practicar.hidden = !hay || n > 0;
    volver.hidden = hay > 0;
  }
  const acomodar = () => { rejilla.replaceChildren(...quedan().map((p) => fichas.get(p.en))); pintar(); };

  async function confirmar() {
    const fuera = [...elegidas], hoy = elDia(), antes = fuera.map((en) => progreso.get(en) ?? nueva(en));
    const completos = () => estadoDeNiveles(lista, progreso).filter((n) => n.completo).length;
    const habia = completos();
    quitarBoton.disabled = true;
    const grupo = await leer('grupos', seccion);
    try {
      for (const p of antes) { const d = dominar(p, hoy); await guardar('progreso', d); progreso.set(p.palabra, d); }
      if (grupo) {
        const g = sinPalabras(grupo, elegidas);
        await (g ? guardar('grupos', g) : quitar('grupos', seccion));
      }
    } catch { pintar(); return avisar(estado, 'No se pudo guardar. Revisa que tu navegador tenga espacio libre.', 'error'); }
    elegidas.clear();
    acomodar();
    const abierto = completos() > habia && NIVELES[i + 1];
    avisar(estado, `Quité ${plural(fuera.length, 'palabra', 'palabras')}. ${abierto ? `Se abrió el nivel ${abierto}. ` : ''}`, 'acierto');
    const deshacer = h('button.enlace', { type: 'button', onclick: async () => {
      for (const p of antes) { await guardar('progreso', p); progreso.set(p.palabra, p); }
      if (grupo) await guardar('grupos', grupo);
      acomodar();
      avisar(estado, 'Tus palabras siguen en práctica.');
    } }, 'Deshacer');
    estado.append(deshacer);
    deshacer.focus();
  }

  const el = h('div.sesion.nuevo', { 'data-tema': temaDe(seccion) },
    h('header.sesion-cabeza', {}, h('div.barra', {}, h('a.boton-banda', { href: '#/tarjetas', icono: 'atras' }, 'Tarjetas'), h('p.donde', {}, nombreDe(seccion)), h('div.barra-derecha', {}, botonModo()))),
    h('main.sesion-cuerpo.lista-conocidas', {}, titulo, h('p.cuenta', {}, 'Ya no saldrán en la práctica.'), rejilla),
    h('div.pegadas-abajo', {}, estado, quitarBoton, todas, practicar, volver));
  acomodar();
  return { el, alMostrar: () => colorDeBarra(el.querySelector('.sesion-cabeza')), destruir() {} };
}

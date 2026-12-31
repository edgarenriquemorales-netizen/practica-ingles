import { h, avisar, plural } from './dom.js';
import { ICONOS } from './iconos.js';
import { botonModo, rotulo, secciones, colorDeBarra, dibujo } from './apariencia.js';
import { crearCasilla } from './casillas.js';
import { todos, leer, guardar, guardaDeVerdad } from './guardado.js';
import { elDia } from './tarjetas.js';
import { PARTES, REPARTO, minutos, total, parteLista, marcar, revisar, racha, semana, mensaje, examen } from './rutina.js';
import { modoActual, leerDia, cambiarDia } from './crono.js';
import { planDeHoy } from './plan.js';
import { caenHojas, onda } from './movimiento.js';
import { seccionRespaldo } from './vista-respaldo.js';

const EXAMEN = 'https://claude.ai/artifact/VvaNPQPDtvnevL8esXRo3H';
const NOMBRE = { tarjetas: 'Tarjetas', video: 'Video', lectura: 'Lectura' };
const TEMA = { tarjetas: 'viajes', video: 'sitcoms', lectura: 'industria' };
const MODOS = [[15, '15 minutos'], [30, '30 minutos'], [60, '1 hora']];
const enLetras = (dia) => new Date(`${dia}T12:00`).toLocaleDateString('es', { day: 'numeric', month: 'long' });

export async function vistaHoy() {
  const hoy = elDia();
  let [modo, dia, dias, plan, ultimo] = await Promise.all([modoActual(), leerDia(hoy), todos('dias'), planDeHoy(hoy), leer('ajustes', 'examen')]);
  if (!ultimo) await guardar('ajustes', ultimo = { clave: 'examen', valor: hoy, hecho: false }).catch(() => {});

  const estado = h('p.estado', { role: 'status' });
  const saludo = h('p');
  const cifra = h('div.racha');
  const tira = h('ol.semana', { 'aria-label': 'Esta semana' });
  const cuenta = h('p.cuenta-dia', { role: 'status' });
  const partes = h('ul.partes');
  const caja = h('section.examen');
  const fallo = () => avisar(estado, 'No se pudo guardar. Revisa que tu navegador tenga espacio libre.', 'error');

  function pintarRacha() {
    const r = racha([...dias.filter((d) => d.dia !== hoy), dia], hoy);
    saludo.textContent = mensaje(r);
    cifra.replaceChildren(rotulo(String(r.actual)), h('span', {}, h('b', {}, r.actual === 1 ? 'día seguido' : 'días seguidos'), r.mejor > r.actual ? h('small', {}, `Tu mejor racha: ${r.mejor}`) : null));
    tira.replaceChildren(...semana([...dias.filter((d) => d.dia !== hoy), dia], hoy).map((d) => {
      const c = crearCasilla(d.letra), p = d.hecho ? h('span.paloma', { 'aria-hidden': 'true' }) : '';
      c.setAttribute('aria-hidden', 'true');
      if (d.hecho) { c.classList.add('bien'); p.innerHTML = ICONOS.acierto; }
      return h('li', { className: d.hoy ? 'es-hoy' : '' }, h('span.oculto', {}, `${d.nombre}${d.hoy ? ', hoy' : ''}: ${d.hecho ? 'completo' : d.dia > hoy ? 'por venir' : 'sin completar'}`), c, p);
    }));
  }

  function pintarPartes() {
    const van = total(dia, modo), sigue = PARTES.find((p) => !parteLista(dia, p, modo));
    cuenta.textContent = dia.hecho ? `Hoy llevas ${plural(van, 'minuto', 'minutos')}. Tu día ya cuenta.` : `Hoy llevas ${van} de ${modo} minutos.`;
    partes.replaceChildren(...PARTES.map((p) => {
      const m = minutos(dia, p, modo), meta = REPARTO[modo][p], lista = m >= meta, marcada = dia.marcadas?.includes(p), { texto, boton, href } = plan.partes[p];
      return h('li.parte', { 'data-tema': TEMA[p], 'data-parte': p },
        h('div.parte-cabeza', {}, h('h3', {}, NOMBRE[p]), h('span.parte-minutos', lista ? { icono: 'acierto' } : {}, h('span', {}, lista && marcada && dia[p] < 60 ? 'Hecho' : `${m} de ${meta} min`))),
        h('span.barrita', { 'aria-hidden': 'true' }, h('i', { style: `transform:scaleX(${Math.min(1, m / meta)})` })),
        h('p', {}, texto),
        h('div.parte-botones', {},
          h(`a.boton${p === sigue && !dia.hecho ? '.principal' : ''}`, { href }, boton, h('span.oculto', {}, `: ${NOMBRE[p]}`)),
          (!lista || marcada) && h('button.enlace', { type: 'button', 'aria-label': marcada ? `Deshacer: ${NOMBRE[p]}` : `Ya lo hice: ${NOMBRE[p]}`, onclick: () => alMarcar(p, !marcada) }, marcada ? 'Deshacer' : 'Ya lo hice')));
    }));
  }

  /** La primera vez que veo el día completo, una celebración breve. */
  function celebrar() {
    if (!dia.hecho || dia.celebrado) return;
    dia = { ...dia, celebrado: true };
    cambiarDia((d) => ({ ...d, celebrado: true })).catch(() => {});
    onda([...cifra.querySelectorAll('.casilla'), ...tira.querySelectorAll('.es-hoy .casilla')]);
    caenHojas(20);
  }

  async function alMarcar(p, si) {
    try { ({ ahora: dia } = await cambiarDia((d, m) => marcar(d, p, si, m))); } catch { return fallo(); }
    pintarRacha();
    pintarPartes();
    partes.querySelector(`[data-parte="${p}"] button`)?.focus({ preventScroll: true });
    celebrar();
  }
  async function alElegir(m) {
    modo = m;
    try {
      await guardar('ajustes', { clave: 'modo', valor: m });
      ({ ahora: dia } = await cambiarDia((d) => revisar(d, m)));
    } catch { fallo(); }
    pintarRacha();
    pintarPartes();
    celebrar();
  }

  function pintarExamen(previo = null) {
    const { toca, proximo } = examen(ultimo.valor, hoy);
    const link = h(`a.boton${toca ? '.principal' : ''}`, { href: EXAMEN, target: '_blank', rel: 'noopener' }, 'Abrir el examen');
    const poner = async (nuevo, antes) => { try { await guardar('ajustes', nuevo); } catch { return fallo(); } ultimo = nuevo; pintarExamen(antes); caja.querySelector('button, a').focus({ preventScroll: true }); };
    caja.classList.toggle('toca', toca);
    caja.replaceChildren(h('h2', {}, toca ? 'Hoy toca examen de práctica' : 'Examen de práctica'),
      h('p', {}, toca ? 'Han pasado dos semanas. Hazlo con calma, cuando tengas un rato libre.' : previo ? `Anotado. El siguiente toca el ${enLetras(proximo)}.` : `El próximo toca el ${enLetras(proximo)}.`),
      h('div.parte-botones', {}, link,
        toca ? h('button.boton', { type: 'button', onclick: () => poner({ clave: 'examen', valor: hoy }, ultimo) }, 'Ya lo hice')
          : previo && h('button.enlace', { type: 'button', onclick: () => poner(previo) }, 'Deshacer')));
  }

  pintarRacha();
  pintarPartes();
  pintarExamen();
  const modos = h('fieldset.opciones.modos', {}, h('legend.oculto', {}, '¿Cuánto tiempo tienes hoy?'),
    MODOS.map(([m, texto]) => h('label', {}, h('input', { type: 'radio', name: 'modo-rutina', value: m, checked: m === modo, onchange: () => alElegir(m) }), h('span', {}, texto))));
  const toca = caja.classList.contains('toca');

  const el = h('div.biblioteca.hoy', {},
    h('header.portada', {},
      h('div.portada-arriba', {}, rotulo('Hoy', 'h1'), botonModo()),
      secciones('#/'),
      h('div.racha-fila', {}, cifra, tira), saludo,
      !guardaDeVerdad && h('p.estado.error', {}, 'Este navegador no deja guardar datos, quizá por el modo privado. Tu avance se perderá al cerrar.'),
      dibujo('sol')),
    h('main.mazos', {},
      toca && caja,
      h('div.rutina-cabeza', {}, h('h2', {}, 'Tu rutina'), modos), cuenta, estado, partes,
      plan.atrasado.length ? [h('h2', {}, 'Pendiente de días anteriores'), h('ul.atrasado', {}, plan.atrasado.map((x) => h('li', {}, h('a', { href: x.href }, h('span', {}, x.texto), h('b', { icono: 'siguiente' }, x.boton)))))] : null,
      !toca && caja,
      await seccionRespaldo()));
  // Si la página amanece abierta, se pone al día al volver a verla
  const amanecio = () => { if (!document.hidden && elDia() !== hoy) location.reload(); };
  document.addEventListener('visibilitychange', amanecio);
  return { el, alMostrar: () => { colorDeBarra(document.body); celebrar(); }, destruir: () => document.removeEventListener('visibilitychange', amanecio) };
}

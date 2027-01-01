import { h, avisar, plural } from './dom.js';
import { ICONOS } from './iconos.js';
import { botonModo, secciones, colorDeBarra } from './apariencia.js';
import { escena } from './escenas.js';
import { crearCasilla } from './casillas.js';
import { todos, leer, guardar, guardaDeVerdad } from './guardado.js';
import { elDia } from './tarjetas.js';
import { PARTES, REPARTO, minutos, total, parteLista, marcar, revisar, racha, semana, mensaje, examen } from './rutina.js';
import { modoActual, leerDia, cambiarDia } from './crono.js';
import { planDeHoy } from './plan.js';
import { caenHojas, desplazamiento, onda } from './movimiento.js';
import { seccionRespaldo } from './vista-respaldo.js';

const EXAMEN = 'https://claude.ai/artifact/VvaNPQPDtvnevL8esXRo3H';
const NOMBRE = { tarjetas: 'Tarjetas', video: 'Video', lectura: 'Lectura' };
const CON = { tarjetas: 'las tarjetas', video: 'el video', lectura: 'la lectura' };
const TEMA = { tarjetas: 'viajes', video: 'sitcoms', lectura: 'industria' };
const MODOS = [[15, '15 minutos'], [30, '30 minutos'], [60, '1 hora']];
const enLetras = (dia) => new Date(`${dia}T12:00`).toLocaleDateString('es', { day: 'numeric', month: 'long' });

export async function vistaHoy() {
  const hoy = elDia();
  let [modo, dia, dias, plan, ultimo] = await Promise.all([modoActual(), leerDia(hoy), todos('dias'), planDeHoy(hoy), leer('ajustes', 'examen')]);
  if (!ultimo) await guardar('ajustes', ultimo = { clave: 'examen', valor: hoy, hecho: false }).catch(() => {});

  const estado = h('p.estado', { role: 'status' });
  const saludo = h('p');
  const titulo = h('h1');
  const botones = h('div.portada-botones');
  const cifra = h('p.racha');
  const tira = h('ol.semana', { 'aria-label': 'Esta semana' });
  const cuenta = h('p.cuenta-dia', { role: 'status' });
  const partes = h('ul.partes');
  const caja = h('section.examen');
  const fallo = () => avisar(estado, 'No se pudo guardar. Revisa que tu navegador tenga espacio libre.', 'error');

  function pintarRacha() {
    const r = racha([...dias.filter((d) => d.dia !== hoy), dia], hoy);
    saludo.textContent = mensaje(r);
    cifra.replaceChildren(h('b', {}, plural(r.actual, 'día seguido', 'días seguidos')), r.mejor > r.actual ? h('small', {}, `Tu mejor racha: ${r.mejor}`) : '');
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
    titulo.replaceChildren(dia.hecho ? 'Día completo' : `${modo === 60 ? '1 hora' : `${modo} minutos`} de inglés`, h('span', {}, dia.hecho ? 'Puedes seguir si quieres' : 'Tarjetas, un video y lectura'));
    botones.replaceChildren(
      sigue && !dia.hecho ? h('a.boton.principal', { href: plan.partes[sigue].href }, van ? 'Seguir' : 'Empezar', h('span.oculto', {}, ` con ${CON[sigue]}`)) : '',
      h('button.boton', { type: 'button', onclick: () => cabeza.scrollIntoView({ behavior: desplazamiento(), block: 'start' }) }, 'Ver mi rutina'));
    partes.replaceChildren(...PARTES.map((p) => {
      const m = minutos(dia, p, modo), meta = REPARTO[modo][p], lista = m >= meta, marcada = dia.marcadas?.includes(p), { texto, boton, href } = plan.partes[p];
      return h('li.parte', { 'data-tema': TEMA[p], 'data-parte': p },
        escena(p), h('div.parte-cuerpo', {},
        h('div.parte-cabeza', {}, h('h3', {}, NOMBRE[p]), h('span.parte-minutos', lista ? { icono: 'acierto' } : {}, h('span', {}, lista && marcada && dia[p] < 60 ? 'Hecho' : `${m} de ${meta} min`))),
        h('span.barrita', { 'aria-hidden': 'true' }, h('i', { style: `transform:scaleX(${Math.min(1, m / meta)})` })),
        h('p', {}, texto),
        h('div.parte-botones', {},
          h(`a.boton${p === sigue && !dia.hecho ? '.principal' : ''}`, { href }, boton, h('span.oculto', {}, `: ${NOMBRE[p]}`)),
          (!lista || marcada) && h('button.enlace', { type: 'button', 'aria-label': marcada ? `Deshacer: ${NOMBRE[p]}` : `Ya lo hice: ${NOMBRE[p]}`, onclick: () => alMarcar(p, !marcada) }, marcada ? 'Deshacer' : 'Ya lo hice'))));
    }));
  }

  /** La primera vez que veo el día completo, una celebración breve. */
  function celebrar() {
    if (!dia.hecho || dia.celebrado) return;
    dia = { ...dia, celebrado: true };
    cambiarDia((d) => ({ ...d, celebrado: true })).catch(() => {});
    onda([...tira.querySelectorAll('.es-hoy .casilla')]);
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

  const cabeza = h('div.rutina-cabeza');
  pintarRacha();
  pintarPartes();
  pintarExamen();
  const modos = h('fieldset.opciones.modos', {}, h('legend.oculto', {}, '¿Cuánto tiempo tienes hoy?'),
    MODOS.map(([m, texto]) => h('label', {}, h('input', { type: 'radio', name: 'modo-rutina', value: m, checked: m === modo, onchange: () => alElegir(m) }), h('span', {}, texto))));
  cabeza.append(h('h2', {}, 'Tu rutina'), modos);
  const toca = caja.classList.contains('toca');

  const el = h('div.biblioteca.hoy.nuevo.entra', {},
    h('header.portada', {},
      h('div.portada-arriba', {}, h('p.marca', {}, escena('marca'), 'Práctica de inglés'), secciones('#/'), botonModo()),
      h('div.portada-centro', {}, escena('portada'),
        h('div.portada-texto', {}, titulo, saludo, botones, h('div.racha-fila', {}, tira, cifra))),
      !guardaDeVerdad && h('p.estado.error', {}, 'Este navegador no deja guardar datos, quizá por el modo privado. Tu avance se perderá al cerrar.')),
    h('main.mazos', {},
      toca && caja,
      cabeza, cuenta, estado, partes,
      plan.atrasado.length ? [h('h2', {}, 'Pendiente de días anteriores'), h('ul.atrasado', {}, plan.atrasado.map((x) => h('li', {}, h('a', { href: x.href }, h('span', {}, x.texto), h('b', { icono: 'siguiente' }, x.boton)))))] : null,
      !toca && caja,
      await seccionRespaldo()));
  // Si la página amanece abierta, se pone al día al volver a verla
  const amanecio = () => { if (!document.hidden && elDia() !== hoy) location.reload(); };
  document.addEventListener('visibilitychange', amanecio);
  return { el, alMostrar: () => { colorDeBarra(el.querySelector('.portada')); celebrar(); setTimeout(() => el.classList.remove('entra'), 900); }, destruir: () => document.removeEventListener('visibilitychange', amanecio) };
}

import { h, avisar } from './dom.js';
import { rotulo } from './apariencia.js';
import { figura } from './figura.js';
import { arrastrar } from './arrastre.js';
import { lanzar, regresar, levantar, despedir } from './movimiento.js';

const LEJOS = 90, RAPIDO = 0.45; // px, px/ms

export function juegoDeslizar({ estado, imagenDe, actual, siguiente, fallo, dominarla, seccion }) {
  const mesa = h('div.mesa');
  const boton = (clase, icono, texto, hacer) => h(`button.boton${clase}`, { type: 'button', icono, onclick: hacer }, h('span', {}, texto));
  const el = h('div.deslizar', {}, mesa,
    h('div.mandos', {},
      h('p.pistas', {}, h('span', {}, '← No la sé'), h('span', {}, 'La sé →')),
      // Solo aparecen al llegar con Tab, para quien no puede deslizar
      h('div.botones-tarjeta', {},
        boton('', 'error', 'No la sé', () => decidir(-1)),
        boton('', 'voltear', 'Voltear', () => voltear()),
        boton('.principal', 'acierto', 'La sé', () => decidir(1))),
      h('div.conocer', {},
        h('button.boton', { type: 'button', title: 'No volver a mostrarla', onclick: () => conocida() }, 'Ya conocida'),
        h('a.boton', { href: `#/tarjetas/${seccion}/conocidas`, title: 'Marcar varias palabras a la vez' }, 'Quitar varias'))));
  let tarjeta = null, apagar = null;

  function crear(p) {
    const frente = h('div.cara.frente', {}, h('strong', {}, p.es), h('small', {}, 'Toca para voltear'));
    const casillas = rotulo(p.en);
    casillas.lang = 'en';
    casillas.style.setProperty('--largo', Math.max(...p.en.split(/[ -]/).map((x) => x.length), 4));
    const reverso = h('div.cara.reverso', { 'aria-hidden': 'true' }, figura(p, imagenDe), casillas, p.frase ? h('p', { lang: 'en' }, p.frase) : null);
    const sellos = [h('span.sello.si', { icono: 'acierto', 'aria-hidden': 'true' }, 'La sé'), h('span.sello.no', { icono: 'error', 'aria-hidden': 'true' }, 'No la sé')];
    const giro = h('div.giro', {}, frente, reverso);
    const t = h('div.tarjeta-palabra', {}, giro, sellos);
    t.giro = giro; t.frente = frente; t.reverso = reverso;
    return t;
  }

  function voltear() {
    if (!tarjeta) return;
    const v = tarjeta.classList.toggle('volteada');
    levantar(tarjeta.giro);
    tarjeta.frente.setAttribute('aria-hidden', v);
    tarjeta.reverso.setAttribute('aria-hidden', !v);
    const p = actual();
    avisar(estado, '');
    estado.append(h('span.oculto', {}, v ? `${p.es}: ${p.en}` : p.es));
  }

  function quitarla() { apagar?.(); tarjeta?.remove(); tarjeta = null; }

  function decidir(lado, desde = {}) {
    if (!tarjeta) return;
    const t = tarjeta, p = actual();
    apagar();
    tarjeta = null;
    t.classList.add('sale');
    t.style.setProperty('--si', lado > 0 ? 1 : 0);
    t.style.setProperty('--no', lado < 0 ? 1 : 0);
    lanzar(t, { ...desde, lado });
    if (lado < 0) { fallo(p.en); avisar(estado, `${p.es}: ${p.en}. Vuelve a salir al final.`); }
    else avisar(estado, '');
    siguiente({ repetir: lado < 0 });
  }

  function conocida() {
    if (!tarjeta) return;
    const t = tarjeta, sello = h('span.sello.ya', { icono: 'acierto', 'aria-hidden': 'true' }, 'Conocida');
    apagar();
    tarjeta = null;
    t.classList.add('sale');
    t.append(sello);
    despedir(t, sello);
    dominarla();
  }

  function mostrar() {
    quitarla();
    mesa.querySelector('.debajo')?.remove();
    if (actual(1)) mesa.prepend(h('div.debajo', { 'aria-hidden': 'true' }));
    const t = (tarjeta = crear(actual()));
    mesa.append(t);
    t.animate({ transform: ['scale(.95) translateY(10px)', 'none'] }, { duration: matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 160, easing: 'ease-out' });
    t.addEventListener('click', (e) => { if (!e.target.closest('a')) voltear(); });
    const mover = ({ dx, dy }) => {
      t.style.transform = `translate(${dx}px, ${dy * 0.35}px) rotate(${dx / 18}deg)`;
      t.style.setProperty('--si', Math.min(1, Math.max(0, dx / LEJOS)));
      t.style.setProperty('--no', Math.min(1, Math.max(0, -dx / LEJOS)));
    };
    const volver = (m) => { t.style.transform = ''; t.style.setProperty('--si', 0); t.style.setProperty('--no', 0); if (m) regresar(t, m); };
    apagar = arrastrar(t, { alMover: mover, alCancelar: () => volver(), alSoltar: ({ dx, dy, vx }) => {
      const lado = Math.sign(dx);
      // Sale si la llevé lejos o la solté con impulso; si iba de regreso, vuelve al centro
      if ((Math.abs(dx) > LEJOS && vx * lado > -RAPIDO) || (vx * lado > RAPIDO && Math.abs(dx) > 24)) { t.style.transform = ''; decidir(lado, { dx, dy: dy * 0.35, vx }); }
      else volver({ dx, dy: dy * 0.35 });
    } });
  }

  mostrar();
  return { el, mostrar, destruir: () => quitarla(), tecla(k) {
    if (k === 'ArrowLeft') decidir(-1);
    else if (k === 'ArrowRight') decidir(1);
    else if (k === ' ' || k === 'ArrowUp' || k === 'ArrowDown') voltear();
    else return false;
    return true;
  } };
}

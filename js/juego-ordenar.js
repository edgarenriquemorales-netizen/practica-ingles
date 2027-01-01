import { h, avisar } from './dom.js';
import { Letras } from './tarjetas.js';
import { separar } from './dictado.js';
import { crearSigno } from './casillas.js';
import { figura } from './figura.js';
import { arrastrar } from './arrastre.js';
import { acomodar, onda, sacudir, voltear } from './movimiento.js';

export function juegoOrdenar({ estado, imagenDe, actual, siguiente, fallo }) {
  const dibujo = h('div.pista-figura');
  const respuesta = h('div.respuesta', { role: 'group', 'aria-label': 'Tu respuesta' });
  const monton = h('div.monton', { role: 'group', 'aria-label': 'Letras revueltas' });
  const ver = h('button.boton', { type: 'button', onclick: () => rendirse() }, 'Ver la respuesta');
  const ayuda = h('button.boton', { type: 'button', onclick: () => enEspanol() }, 'Pista en español');
  const sigue = h('button.boton.principal', { type: 'button', hidden: true, onclick: () => siguiente() }, h('span', {}, 'Siguiente'), h('kbd', {}, 'Enter'));
  const el = h('div.ordenar', {}, dibujo, respuesta, monton, h('div.pie-juego', {}, ayuda, ver, sigue));
  let letras, fichas = [], lugares = [], apagar = [];

  const enEspanol = () => { ayuda.hidden = true; if (!dibujo.querySelector('strong')) dibujo.append(h('strong', {}, actual().es)); };

  /** Pone cada ficha donde dice el modelo; las demás se acomodan solas. */
  function pintar(desde) {
    acomodar(fichas, () => {
      letras.puestas.forEach((f, i) => { if (f !== null) { if (fichas[f].parentElement !== lugares[i]) lugares[i].append(fichas[f]); } });
      letras.sueltas.forEach((f) => { if (fichas[f].parentElement !== monton) monton.append(fichas[f]); });
    }, desde);
    fichas.forEach((b, f) => {
      const i = letras.puestas.indexOf(f);
      b.classList.toggle('revelada', i >= 0 && letras.fijas[i]);
      b.classList.remove('mal');
      b.setAttribute('aria-label', i < 0 ? `Letra ${letras.fichas[f]}` : `Letra ${letras.fichas[f]}, lugar ${i + 1}${letras.fijas[i] ? ', fija' : ''}`);
    });
  }

  function revisar() {
    if (!letras.llena || !sigue.hidden) return;
    const p = actual();
    if (letras.completa) return terminar('¡Bien!', 'acierto');
    fallo(p.en);
    const { malas, dada } = letras.comprobar();
    pintar();
    malas.filter((i) => i !== dada).forEach((i) => { const f = letras.puestas[i]; if (f !== null && letras.fichas[f] !== letras.lugares[i]) { fichas[f].classList.add('mal'); sacudir(fichas[f]); } });
    if (dada >= 0) voltear(fichas[letras.puestas[dada]]);
    if (letras.completa) return terminar('Quedó completa.', '');
    avisar(estado, `Casi: ${malas.length === 1 ? 'una letra no va ahí' : `${malas.length} letras no van ahí`}.${dada >= 0 ? ' Te acomodo una.' : ''}`, 'error');
  }

  function terminar(texto, tipo) {
    const p = actual();
    letras.fijas = letras.fijas.map(() => true);
    fichas.forEach((b) => { b.disabled = true; b.classList.remove('mal'); });
    if (tipo) { onda(letras.puestas.map((f) => fichas[f])); fichas.forEach((b) => { if (!b.classList.contains('revelada')) b.classList.add('bien'); }); }
    enEspanol();
    ver.hidden = true;
    sigue.hidden = false;
    avisar(estado, `${texto} ${p.en}: ${p.es}`, tipo);
    sigue.focus({ preventScroll: true });
  }

  function rendirse() { fallo(actual().en); letras.resolver(); pintar(); terminar('Era', ''); }

  const mover = (hacer, desde) => { if (hacer()) { avisar(estado, ''); pintar(desde); revisar(); return true; } pintar(desde); return false; };

  function crearFicha(letra, f) {
    const tocar = () => mover(() => (letras.puestas.includes(f) ? letras.quitar(f) : letras.poner(f)));
    const b = h('button.casilla.letra', { type: 'button', onclick: tocar }, h('b', {}, letra));
    apagar.push(arrastrar(b, {
      sujetar: true,
      alTocar: tocar,
      puede: () => !b.disabled && !letras.fijas[letras.puestas.indexOf(f)],
      alEmpezar: () => b.classList.add('en-mano'),
      alMover: ({ dx, dy }) => { b.style.transform = `translate(${dx}px, ${dy}px)`; },
      alCancelar: () => { b.classList.remove('en-mano'); b.style.transform = ''; },
      alSoltar({ x, y }) {
        const desde = new Map([[b, b.getBoundingClientRect()]]);
        b.classList.remove('en-mano');
        b.style.transform = '';
        const zona = respuesta.getBoundingClientRect(), montonEn = monton.getBoundingClientRect();
        // Más cerca del montón que de los lugares: regresa al montón
        if (y > Math.max(zona.bottom, (zona.bottom + montonEn.top) / 2)) return mover(() => letras.quitar(f), desde);
        let mejor = -1, min = Infinity;
        lugares.forEach((l, i) => {
          if (letras.fijas[i]) return;
          const r = l.getBoundingClientRect(), d = Math.hypot(x - (r.left + r.width / 2), (y - (r.top + r.height / 2)) * 1.5);
          if (d < min) [mejor, min] = [i, d];
        });
        mover(() => letras.poner(f, mejor), desde);
      },
    }));
    return b;
  }

  function mostrar() {
    apagar.forEach((f) => f());
    apagar = [];
    const p = actual();
    letras = new Letras(p.en);
    ayuda.hidden = ver.hidden = false;
    sigue.hidden = true;
    dibujo.replaceChildren(figura(p, imagenDe, () => { if (actual() === p) enEspanol(); }));
    lugares = [];
    respuesta.replaceChildren(...separar(p.en).map((pal) => h('span.palabra', {}, pal.piezas.map((x) => {
      if (x.tipo !== 'casilla') return crearSigno(x.texto);
      const l = h('span.lugar');
      lugares.push(l);
      return l;
    }))));
    fichas = letras.fichas.map(crearFicha);
    monton.replaceChildren(...fichas);
    avisar(estado, 'Toca o arrastra las letras.');
    pintar();
  }

  mostrar();
  return { el, mostrar, destruir() { apagar.forEach((f) => f()); }, tecla(k) {
    if (!sigue.hidden) { if (k !== 'Enter') return false; siguiente(); return true; }
    if (k === 'Backspace') return mover(() => letras.borrar() >= 0);
    if (/^[\p{L}\p{N}]$/u.test(k)) { mover(() => letras.escribir(k) >= 0); return true; }
    return false;
  } };
}

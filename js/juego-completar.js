import { h, avisar } from './dom.js';
import { ICONOS } from './iconos.js';
import { hueco, opciones } from './tarjetas.js';
import { aparecer, sacudir } from './movimiento.js';

export function juegoCompletar({ grupo, estado, actual, siguiente, fallo }) {
  const frase = h('p.frase-hueco', { lang: 'en' });
  const pista = h('p.pista-es');
  const botones = h('div.opciones-palabra');
  const sigue = h('button.boton.principal', { type: 'button', hidden: true, onclick: () => siguiente() }, h('span', {}, 'Siguiente'), h('kbd', {}, 'Enter'));
  const el = h('div.completar', {}, frase, pista, botones, h('div.pie-juego', {}, sigue));
  let lista = [];

  function elegir(b) {
    if (!b || b.disabled || !sigue.hidden) return;
    const p = actual(), h1 = hueco(p.frase, p.en);
    if (b.dataset.en !== p.en) {
      b.disabled = true;
      b.classList.add('es-mala');
      b.insertAdjacentHTML('afterbegin', ICONOS.error);
      sacudir(b);
      fallo(p.en);
      return avisar(estado, `No es «${b.dataset.en}». Prueba otra.`, 'error');
    }
    b.classList.add('es-correcta');
    b.insertAdjacentHTML('afterbegin', ICONOS.acierto);
    lista.forEach((x) => { x.disabled = true; });
    const lleno = h('b.lleno', {}, h1.palabra);
    frase.querySelector('.vacio').replaceWith(lleno);
    aparecer(lleno);
    avisar(estado, 'Correcto', 'acierto');
    sigue.hidden = false;
    sigue.focus({ preventScroll: true });
  }

  function mostrar() {
    const p = actual(), x = hueco(p.frase, p.en);
    frase.replaceChildren(x.antes, h('span.vacio', { role: 'img', 'aria-label': 'espacio en blanco' }), x.despues);
    pista.replaceChildren('Falta: ', h('b', {}, p.es));
    lista = opciones(p, grupo).map((en, i) => h('button.opcion', { type: 'button', 'data-en': en, onclick: (e) => elegir(e.currentTarget) }, h('span', { lang: 'en' }, en), h('kbd', {}, String(i + 1))));
    botones.replaceChildren(...lista);
    sigue.hidden = true;
    avisar(estado, '');
    aparecer(frase);
  }

  mostrar();
  return { el, mostrar, destruir() {}, tecla(k) {
    if (/^[1-4]$/.test(k)) elegir(lista[k - 1]);
    else if (k === 'Enter' && !sigue.hidden) siguiente();
    else return false;
    return true;
  } };
}

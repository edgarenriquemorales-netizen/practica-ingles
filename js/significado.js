// La tarjetita que dice qué significa una palabra. Aparece sobre los botones y no cierra el teclado.
import { h } from './dom.js';
import { masTraducciones } from './contexto.js';
import { traducir, traducirFrase, otrasTraducciones, limpiar, diccionario } from './traduccion.js';

/** ya(palabra) dice si está guardada; guardarla({ palabra, frase, es }) la guarda. conContexto(palabra, frase, lugar) da el significado dentro de la frase. alCambiar(alto) avisa cuando aparece, cambia de tamaño o se cierra. conFrase (el libro) agrega otras traducciones y el botón para traducir la frase. */
export function crearSignificado({ ya: estaGuardada, guardarla, conFrase = false, conContexto = null, alCambiar = () => {} }) {
  const texto = h('p', { role: 'status' });
  const extra = h('span.significado-extra');
  const el = h('div.significado', { hidden: true }, texto, extra,
    h('button', { type: 'button', icono: 'error', 'aria-label': 'Cerrar el significado', onclick: () => cerrar() }));
  let turno = 0;

  function aparecer() {
    if (!el.hidden) return;
    el.hidden = false;
    // Una frase larga se desplaza dentro de la tarjeta en vez de salirse de la hoja
    texto.style.maxHeight = `${Math.max(44, el.parentElement.offsetTop - 14)}px`;
    el.animate({ opacity: [0, 1] }, { duration: 140 });
  }

  /** sola: nadie la pidió, así que aparece ya traducida. Devuelve false si no se pudo traducir. */
  async function abrirFrase(frase, { sola = false } = {}) {
    const mio = ++turno;
    if (!sola) {
      texto.replaceChildren('Traduciendo…');
      extra.replaceChildren();
      aparecer();
    }
    const es = await traducirFrase(frase);
    if (mio !== turno) return true;
    if (sola && !es) return false;
    extra.replaceChildren();
    texto.replaceChildren(es ?? 'No pude traducir la frase. Revisa tu conexión o inténtalo mañana: el traductor tiene un límite diario.');
    aparecer();
    texto.scrollTop = 0;
    return !!es;
  }

  function cerrar() { turno++; el.hidden = true; }
  // Avisa cuánto mide, para que lo de atrás le haga lugar
  new ResizeObserver(() => alCambiar(el.offsetHeight)).observe(el);

  async function abrir(palabra, frase, lugar) {
    const p = limpiar(palabra), mio = ++turno;
    if (!/\p{L}/u.test(p)) return cerrar(); // los números no se traducen
    const titulo = h('b', { lang: 'en' }, p);
    texto.replaceChildren(titulo, ' Buscando…');
    extra.replaceChildren();
    aparecer();
    const [{ es, general, enFrase }, ya] = await Promise.all([conContexto ? conContexto(p, frase, lugar) : traducir(p).then((x) => ({ es: x })), Promise.resolve(estaGuardada(p)).catch(() => null)]);
    if (mio !== turno) return;
    texto.replaceChildren(titulo, !es ? ' Sin traducción.' : es === p ? ' Se escribe igual en español, o es un nombre.' : ` ${es}`);
    const boton = h('button', { type: 'button', onclick: async () => {
      boton.disabled = true;
      try {
        await guardarla({ palabra: p, frase, es: es ?? '' }); // sin significado, se traduce al practicarla
        boton.textContent = 'Guardada';
      } catch { boton.disabled = false; boton.textContent = 'Reintentar'; }
    } }, ya ? 'Guardada' : 'Guardar');
    boton.disabled = !!ya;
    extra.replaceChildren(...(!es ? [h('a', { href: diccionario(p), target: '_blank', rel: 'noopener' }, 'Diccionario')] : conFrase ? [h('button', { type: 'button', 'aria-label': 'Traducir la frase', onclick: () => abrirFrase(frase) }, 'Frase')] : []), boton);
    if (conContexto && es) {
      if (!enFrase) texto.append(h('small.otras', {}, 'Es su significado literal; no pude ver el de esta frase.'));
      const { literal, otra } = await masTraducciones(p, { es, general, enFrase });
      if (mio !== turno) return;
      if (literal || otra) texto.append(h('small.otras.varias', {}, literal && h('span', {}, `Literal: ${literal}`), otra && h('span', {}, `Otra: ${otra}`)));
    }
    if (!conFrase || !es) return;
    const otras = await otrasTraducciones(p, es);
    if (mio === turno && otras.length) texto.append(h('small.otras', {}, `También: ${otras.join(', ')}`));
  }
  return { el, abrir, abrirFrase, cerrar };
}

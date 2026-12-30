// La tarjetita que dice qué significa una palabra. Aparece sobre los botones y no cierra el teclado.
import { h } from './dom.js';
import { traducir, traducirFrase, limpiar, diccionario } from './traduccion.js';
import { guardar, leer } from './guardado.js';

export function crearSignificado({ video }) {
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

  async function abrirFrase(frase) {
    const mio = ++turno;
    texto.replaceChildren('Traduciendo…');
    extra.replaceChildren();
    aparecer();
    const es = await traducirFrase(frase);
    if (mio !== turno) return;
    texto.replaceChildren(es ?? 'No pude traducir la frase. Revisa tu conexión o inténtalo mañana: el traductor tiene un límite diario.');
    texto.scrollTop = 0;
  }

  function cerrar() { turno++; el.hidden = true; }

  async function abrir(palabra, frase) {
    const p = limpiar(palabra), mio = ++turno;
    if (!/\p{L}/u.test(p)) return cerrar(); // los números no se traducen
    const titulo = h('b', { lang: 'en' }, p);
    texto.replaceChildren(titulo, ' Buscando…');
    extra.replaceChildren();
    aparecer();
    const [es, ya] = await Promise.all([traducir(p), leer('pendientes', p).catch(() => null)]);
    if (mio !== turno) return;
    if (!es) {
      texto.replaceChildren(titulo, ' Sin traducción.');
      return extra.replaceChildren(h('a', { href: diccionario(p), target: '_blank', rel: 'noopener' }, 'Diccionario'));
    }
    texto.replaceChildren(titulo, es === p ? ' Se escribe igual en español, o es un nombre.' : ` ${es}`);
    const boton = h('button', { type: 'button', onclick: async () => {
      boton.disabled = true;
      try {
        await guardar('pendientes', { palabra: p, frase, video, veces: 1, fecha: Date.now(), es });
        boton.textContent = 'Guardada';
      } catch { boton.disabled = false; boton.textContent = 'Reintentar'; }
    } }, ya ? 'Guardada' : 'Guardar');
    boton.disabled = !!ya;
    extra.replaceChildren(boton);
  }
  return { el, abrir, abrirFrase, cerrar };
}

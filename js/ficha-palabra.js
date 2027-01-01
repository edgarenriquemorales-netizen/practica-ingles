// La traducción en grande: la palabra, lo que significa aquí, otras traducciones, la frase del libro y otra en otro contexto.
import { h } from './dom.js';
import { buscarEnFrase, enContexto, otrasDe } from './contexto.js';
import { otroEjemplo } from './ejemplo.js';
import { traducirFrase, limpiar, diccionario } from './traduccion.js';
import { aparecer } from './movimiento.js';

const SIN = 'No pude traducirla. Revisa tu conexión o inténtalo mañana: el traductor tiene un límite diario.';

/** La frase con lo buscado resaltado, sin importar mayúsculas. */
function resaltar(frase, parte) {
  if (!parte) return [frase];
  const i = frase.toLowerCase().search(new RegExp(`(?<![\\p{L}\\p{N}])${parte.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/ /g, '[^\\p{L}\\p{N}]+').replace(/'/g, "['’‘]")}(?![\\p{L}\\p{N}])`, 'u'));
  if (i < 0) return [frase];
  const largo = parte.length;
  return [frase.slice(0, i), h('mark', {}, frase.slice(i, i + largo)), frase.slice(i + largo)];
}

/** ya(palabra) dice si está guardada; guardarla({ palabra, frase, es }); enElLibro(palabra, frase) busca otra frase. */
export function crearFicha({ ya: estaGuardada, guardarla, enElLibro }) {
  const el = h('dialog.nuevo.ficha-palabra', { 'aria-labelledby': 'ficha-titulo', onclose: () => { turno++; }, onclick: (e) => { if (e.target === el) el.close(); } });
  let turno = 0;

  const seccion = (titulo, clase) => {
    const cuerpo = h('div.ficha-cuerpo', {}, h('p.espera', {}, 'Buscando…'));
    return { el: h(`section${clase}`, {}, h('h3', {}, titulo), cuerpo), poner: (...x) => { cuerpo.replaceChildren(...x.flat().filter(Boolean)); } };
  };

  /** { palabra, frase, antes, marcada }: antes es lo que va antes de la palabra en la frase; marcada, la frase con <b>. */
  async function abrir({ palabra, frase, antes, marcada }) {
    const p = limpiar(palabra), mio = ++turno, sigue = () => mio === turno;
    if (!/\p{L}/u.test(p)) return; // los números no se traducen
    const es = h('p.ficha-es', { role: 'status' }, 'Buscando…');
    const nota = h('p.ficha-nota', { hidden: true });
    const otras = seccion('Otras traducciones', '.ficha-otras'), libro = seccion('En el libro', ''), ejemplo = seccion('En otro contexto', '');
    const boton = h('button.boton.principal', { type: 'button', disabled: true }, 'Guardar');
    const cerrar = h('button.boton-solo', { type: 'button', icono: 'error', 'aria-label': 'Cerrar', onclick: () => el.close() });
    const contenido = h('div.ficha-dentro', {},
      h('header', {}, cerrar, h('h2', { id: 'ficha-titulo', lang: 'en' }, p), es, nota),
      h('div.ficha-partes', {}, otras.el, libro.el, ejemplo.el),
      h('footer', {}, h('a.boton', { href: diccionario(p), target: '_blank', rel: 'noopener' }, 'Diccionario'), boton));
    const fraseIngles = (...x) => h('p.ficha-en', { lang: 'en' }, ...x);
    libro.poner(fraseIngles(antes, h('mark', {}, palabra), frase.slice(antes.length + palabra.length)), h('p.espera', {}, 'Traduciendo…'));
    el.replaceChildren(contenido);
    if (!el.open) { el.showModal(); aparecer(el); }
    contenido.scrollTop = 0;

    const significado = enContexto(p, frase, marcada), deLaFrase = traducirFrase(frase);
    const guardada = Promise.resolve(estaGuardada(p)).catch(() => null);

    // Cada parte aparece en cuanto llega; ninguna espera a las demás
    deLaFrase.then(async (t) => {
      const s = (await significado).es;
      if (!sigue()) return;
      libro.poner(libro.el.querySelector('.ficha-en'), h('p', {}, t ? resaltar(t, buscarEnFrase(s, t)) : SIN));
    });
    significado.then(async ({ es: s, general, enFrase }) => {
      const ya = await guardada;
      if (!sigue()) return;
      es.textContent = !s ? 'Sin traducción' : s;
      es.classList.toggle('sin', !s);
      nota.textContent = !s ? 'No la encontré o no hay conexión. Prueba en el diccionario.' : s === p ? 'Se escribe igual en español, o es un nombre.' : !enFrase ? 'Es su significado general; no pude ver el de esta frase.' : '';
      nota.hidden = !nota.textContent;
      boton.textContent = ya ? 'Guardada' : 'Guardar';
      boton.disabled = !!ya;
      boton.onclick = async () => {
        boton.disabled = true;
        try { await guardarla({ palabra: p, frase, es: s ?? '' }); boton.textContent = 'Guardada'; } // sin significado, se traduce al practicarla
        catch { boton.disabled = false; boton.textContent = 'Reintentar'; }
      };
      const lista = s ? await otrasDe(p, { es: s, general }) : [];
      if (!sigue()) return;
      otras.poner(lista.length ? h('ul', {}, lista.map((x) => h('li', {}, x))) : h('p.espera', {}, 'No encontré otras.'));
    });
    otroEjemplo(p, frase, (...x) => (sigue() ? enElLibro(...x) : null)).catch(() => null).then(async (e) => {
      const { es: s, general } = await significado;
      if (!sigue()) return;
      if (!e) return ejemplo.poner(h('p.espera', {}, 'No encontré otra frase con esta palabra.'));
      ejemplo.poner(
        fraseIngles(resaltar(e.en, p)),
        h('p', {}, e.es ? resaltar(e.es, buscarEnFrase([general, s].filter(Boolean).join(' / '), e.es)) : SIN),
        e.enlace ? h('small', {}, 'Frase de ', h('a', { href: e.enlace, target: '_blank', rel: 'noopener' }, e.autor ? `${e.autor} en Tatoeba` : 'Tatoeba'), ', CC BY') : e.pagina ? h('small', {}, `De la página ${e.pagina} de este libro`) : null);
    });
  }
  return { el, abrir, cerrar: () => el.close(), get abierta() { return el.open; } };
}

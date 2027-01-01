import { h, avisar } from './dom.js';
import { idDeYouTube } from './resultados.js';
import { guardar } from './guardado.js';
import { cargarVideos } from './datos.js';

/** Agrega un video mío o cambia uno que no funciona. Devuelve el video guardado, o null si cancelo. */
export async function pedirVideo({ temas, cambiar = null }) {
  const estado = h('p.estado', { role: 'status' });
  const link = h('input', { type: 'url', required: true, placeholder: 'https://www.youtube.com/watch?v=…', autocomplete: 'off' });
  const titulo = h('input', { type: 'text', maxLength: 120, placeholder: 'Si lo dejas vacío, uso el de YouTube' });
  const tema = h('select', {}, temas.map((t) => h('option', { value: t.clave }, t.nombre)));
  const formulario = h('form', { method: 'dialog', novalidate: true },
    h('h2', {}, cambiar ? 'Cambiar este video' : 'Agregar un video'),
    cambiar && h('p', {}, `El nuevo video toma el lugar de «${cambiar.titulo || 'Video sin título'}».`),
    h('label', {}, 'Link de YouTube', link),
    !cambiar && h('label', {}, 'Tema', tema),
    h('label', {}, 'Título (opcional)', titulo),
    estado,
    h('div.acciones-dialogo', {},
      h('button.boton', { type: 'button', onclick: () => dialogo.close() }, 'Cancelar'),
      h('button.boton.principal', { type: 'submit' }, cambiar ? 'Cambiar video' : 'Agregar video')));
  const dialogo = h('dialog.nuevo', {}, formulario);
  let resultado = null;
  formulario.addEventListener('submit', async (e) => {
    e.preventDefault();
    const id = idDeYouTube(link.value);
    if (!id) { avisar(estado, 'Ese no parece un link de YouTube. Cópialo completo desde el botón Compartir.', 'error'); return link.focus(); }
    const { videos } = await cargarVideos();
    const repetido = videos.find((v) => v.id === id);
    if (repetido) return avisar(estado, `Ya tienes ese video: ${repetido.titulo || 'sin título'}.`, 'error');
    resultado = { id, tema: cambiar?.tema ?? tema.value, titulo: titulo.value.trim(), duracion: 0, preguntas: [], mio: true, reemplaza: cambiar ? (cambiar.reemplaza ?? (cambiar.mio ? null : cambiar.id)) : null, fecha: Date.now() };
    try {
      await guardar('videos', resultado);
      dialogo.close();
    } catch { resultado = null; avisar(estado, 'No se pudo guardar. Revisa que tu navegador tenga espacio libre.', 'error'); }
  });
  document.body.append(dialogo);
  dialogo.showModal();
  return new Promise((listo) => dialogo.addEventListener('close', () => { dialogo.remove(); listo(resultado); }));
}

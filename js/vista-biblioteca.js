import { h } from './dom.js';
import { cargarVideos, estadoDe, miniatura, duracion } from './datos.js';
import { botonModo, rotulo, secciones, colorDeBarra, dibujo } from './apariencia.js';
import { pedirVideo } from './dialogo-video.js';
import { guardaDeVerdad } from './guardado.js';

function situacion({ frases, enCurso, mejor }) {
  if (enCurso && frases) return `Frase ${enCurso.n + 1} de ${frases.length}`;
  if (mejor >= 0) return `Tu mejor resultado: ${mejor}%`;
  return frases ? 'Listo para practicar' : 'Falta la transcripción';
}

function tarjeta(v, estado) {
  const imagen = h('img', { src: miniatura(v.id), alt: '', loading: 'lazy', width: 320, height: 180, onerror: (e) => e.target.classList.add('sin-imagen') });
  const total = estado.frases?.length;
  return h('a.tarjeta', { href: `#/video/${v.id}`, 'data-id': v.id },
    h('span.miniatura', {}, imagen, v.duracion ? h('span.duracion', {}, duracion(v.duracion)) : null),
    estado.enCurso && total ? h('span.barrita', {}, h('i', { style: `transform:scaleX(${estado.enCurso.n / total})` })) : null,
    h('strong', {}, v.titulo || 'Video sin título'),
    h('span.situacion', {}, situacion(estado)));
}

export async function vistaBiblioteca() {
  const { temas, videos } = await cargarVideos();
  const estados = new Map(await Promise.all(videos.map(async (v) => [v.id, await estadoDe(v)])));
  const ultimo = videos.filter((v) => estados.get(v.id).enCurso && estados.get(v.id).frases)
    .sort((a, b) => estados.get(b.id).enCurso.fecha - estados.get(a.id).enCurso.fecha)[0];

  const agregar = h('button.boton', { type: 'button', icono: 'mas', onclick: async () => {
    const nuevo = await pedirVideo({ temas });
    if (nuevo) location.hash = `#/video/${nuevo.id}`;
  } }, h('span', {}, 'Agregar un video'));

  const el = h('div.biblioteca', {},
    h('header.portada', {},
      h('div.portada-arriba', {}, rotulo('Videos', 'h1'), botonModo()),
      secciones('#/videos'),
      h('p', {}, ultimo ? 'Sigue donde te quedaste.' : 'Elige un video y escribe lo que oyes.'),
      h('div.portada-botones', {},
        ultimo && h('a.boton.principal', { href: `#/video/${ultimo.id}` }, `Seguir con ${ultimo.titulo || 'tu video'}`),
        agregar),
      !guardaDeVerdad && h('p.estado.error', {}, 'Este navegador no deja guardar datos, quizá por el modo privado. Tu avance se perderá al cerrar.'),
      dibujo('sol')),
    h('main', {}, temas.map((t) => h('section.banda', { 'data-tema': t.clave },
      h('h2', {}, t.nombre),
      h('div.fila', {}, videos.filter((v) => v.tema === t.clave).map((v) => tarjeta(v, estados.get(v.id))))))));
  return { el, alMostrar: () => colorDeBarra(document.body), destruir() {} };
}

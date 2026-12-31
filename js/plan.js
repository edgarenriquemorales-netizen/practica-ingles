// Decide qué me toca hoy en cada parte y qué dejé pendiente de días anteriores.
import { todos } from './guardado.js';
import { cargarVideos, estadoDe } from './datos.js';
import { misPalabras, leerProgreso, palabrasDe, SECCIONES, nombreDe } from './mazos.js';
import { estadoDeNiveles, pendientes, completada, elDia } from './tarjetas.js';
import { plural } from './dom.js';

const grupoEn = (s) => (SECCIONES[s] ? `palabras ${nombreDe(s).toLowerCase()}` : nombreDe(s).replace('N', 'n'));
const grupoDe = (s) => (SECCIONES[s] ? `un grupo de ${grupoEn(s)}` : `un grupo del ${grupoEn(s)}`);

async function deTarjetas(hoy) {
  const [progreso, lista, grupos] = await Promise.all([leerProgreso(), misPalabras(), todos('grupos')]);
  const propias = await Promise.all(Object.keys(SECCIONES).map(async (s) => ({ s, palabras: await palabrasDe(s) })));
  const abiertos = estadoDeNiveles(lista, progreso).filter((n) => n.abierto && !n.completo).map((n) => ({ s: n.nivel, palabras: n.palabras }));
  const secciones = [...propias, ...abiertos].map((x) => ({ ...x, tocan: pendientes(x.palabras, progreso, hoy).length, quedan: x.palabras.filter((p) => !completada(progreso.get(p.en))).length }));
  const viva = new Set(secciones.filter((x) => x.palabras.length).map((x) => x.s));
  const aMedias = grupos.filter((g) => viva.has(g.seccion)).sort((a, b) => (b.fecha ?? 0) - (a.fecha ?? 0))
    .map((g) => ({ s: g.seccion, texto: `Termina ${grupoDe(g.seccion).replace('un', 'tu')}`, boton: 'Seguir', viejo: elDia(new Date(g.fecha ?? 0)) !== hoy }));
  const enGrupo = new Set(aMedias.map((g) => g.s));
  const repasos = secciones.filter((x) => x.tocan && !enGrupo.has(x.s)).map((x) => ({ s: x.s, texto: `Repasa ${SECCIONES[x.s] ? `${plural(x.tocan, 'palabra', 'palabras')} ${nombreDe(x.s).toLowerCase()}` : `${plural(x.tocan, 'palabra', 'palabras')} de ${x.s}`}`, boton: 'Repasar', viejo: true }));
  const nuevas = [...secciones].filter((x) => x.quedan && !enGrupo.has(x.s)).map((x) => ({ s: x.s, texto: `Aprende ${grupoDe(x.s)}`, boton: 'Empezar' }));
  const todas = [...aMedias, ...repasos, ...nuevas].map((x) => ({ ...x, href: `#/tarjetas/${x.s}` }));
  return [todas[0] ?? { texto: 'Completaste todas tus palabras. Guarda nuevas desde el libro o los videos.', boton: 'Ver tarjetas', href: '#/tarjetas' }, todas.slice(1)];
}

async function deVideos(hoy) {
  const { videos } = await cargarVideos();
  const con = await Promise.all(videos.map(async (v) => ({ v, e: await estadoDe(v) })));
  const nombre = (v) => `«${v.titulo || 'Video sin título'}»`;
  const enCurso = con.filter(({ e }) => e.enCurso && e.frases).sort((a, b) => b.e.enCurso.fecha - a.e.enCurso.fecha)
    .map(({ v, e }) => ({ texto: `Sigue con ${nombre(v)}, frase ${e.enCurso.n + 1} de ${e.frases.length}`, boton: 'Seguir', href: `#/video/${v.id}`, viejo: elDia(new Date(e.enCurso.fecha)) !== hoy }));
  if (enCurso.length) return [enCurso[0], enCurso.slice(1)];
  const listo = con.find(({ e }) => e.frases && e.mejor < 0);
  if (listo) return [{ texto: `Escribe lo que oyes en ${nombre(listo.v)}`, boton: 'Empezar', href: `#/video/${listo.v.id}` }, []];
  const falta = con.filter(({ e }) => !e.frases).sort((a, b) => (a.v.duracion || 1e6) - (b.v.duracion || 1e6))[0];
  if (falta) return [{ texto: `Pega la transcripción de ${nombre(falta.v)} y empieza`, boton: 'Abrir', href: `#/video/${falta.v.id}` }, []];
  const flojo = con.sort((a, b) => a.e.mejor - b.e.mejor)[0];
  return [flojo ? { texto: `Mejora tu ${flojo.e.mejor}% en ${nombre(flojo.v)}`, boton: 'Repetir', href: `#/video/${flojo.v.id}` } : { texto: 'Agrega un video para practicar.', boton: 'Ver videos', href: '#/videos' }, []];
}

async function deLectura() {
  const l = (await todos('libros')).sort((a, b) => b.fecha - a.fecha)[0];
  return [l ? { texto: `Sigue con «${l.nombre}», página ${l.pagina} de ${l.paginas}`, boton: 'Leer', href: `#/libro/${l.id}` } : { texto: 'Carga un libro en PDF. Si lees en papel, márcalo aquí al terminar.', boton: 'Cargar', href: '#/libro' }, []];
}

/** { partes: { tarjetas, video, lectura }, atrasado: [{ texto, boton, href }] } */
export async function planDeHoy(hoy = elDia()) {
  const [t, v, l] = await Promise.all([deTarjetas(hoy), deVideos(hoy), deLectura()]);
  return { partes: { tarjetas: t[0], video: v[0], lectura: l[0] }, atrasado: [...t[1], ...v[1]].filter((x) => x.viejo) };
}

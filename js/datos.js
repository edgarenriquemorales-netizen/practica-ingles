// Junta los videos de videos.json con los que agregué o cambié en este navegador.
import { leer, todos, guardar, quitar } from './guardado.js';
import { aReloj } from './transcripcion.js';

let original;
export async function cargarVideos() {
  if (!original) {
    const r = await fetch('videos.json');
    if (!r.ok) throw new Error(`videos.json: ${r.status}`);
    original = await r.json();
  }
  const mios = (await todos('videos')).sort((a, b) => a.fecha - b.fecha);
  const cambios = new Map(mios.filter((v) => v.reemplaza).map((v) => [v.reemplaza, v]));
  const videos = original.videos.map((v) => cambios.get(v.id) ?? v).concat(mios.filter((v) => !v.reemplaza));
  return { temas: original.temas, videos };
}

export const claveAvance = (video, modo) => `${video}:${modo}`;

export async function estadoDe(video) {
  const [frases, todas, algunas] = await Promise.all([leer('frases', video.id), leer('avances', claveAvance(video.id, 'todas')), leer('avances', claveAvance(video.id, 'algunas'))]);
  const enCurso = [todas, algunas].filter((a) => a && !a.terminado && (a.n > 0 || a.actual)).sort((a, b) => b.fecha - a.fecha)[0];
  const mejor = Math.max(-1, ...[todas, algunas].map((a) => a?.mejor ?? -1));
  return { frases: frases?.frases, enCurso, mejor };
}

export const miniatura = (id) => `https://i.ytimg.com/vi/${id}/mqdefault.jpg`;
export const enYouTube = (id) => `https://www.youtube.com/watch?v=${id}`;
export const duracion = (s) => (s ? aReloj(s) : '');

export async function borrarVideo(id) {
  await quitar('videos', id);
  await quitar('frases', id);
  for (const m of ['todas', 'algunas']) await quitar('avances', claveAvance(id, m));
}
export { guardar, leer };

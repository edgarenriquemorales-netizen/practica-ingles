import { h, avisar } from './dom.js';
import { cargarVideos, claveAvance, miniatura, enYouTube, borrarVideo } from './datos.js';
import { leer, guardar, quitar } from './guardado.js';
import { botonModo, colorDeBarra, dibujo } from './apariencia.js';
import { Reproductor } from './reproductor.js';
import { vistaPegar, vistaRevisar } from './vista-transcripcion.js';
import { vistaDictado } from './vista-dictado.js';
import { vistaResultados } from './vista-resultados.js';
import { porcentaje } from './resultados.js';
import { pedirVideo } from './dialogo-video.js';
import { pedirCorreo } from './dialogo-correo.js';
import { traducirVideo } from './contexto.js';
import { correo } from './traduccion.js';
import { avisoFlotante } from './flotante.js';
import { cambiarVista } from './movimiento.js';

export async function vistaVideo(id) {
  const { temas, videos } = await cargarVideos();
  const video = videos.find((v) => v.id === id);
  if (!video) return { el: h('div.vacia', {}, h('h1', {}, 'No encontré ese video'), h('p', {}, 'Quizá lo cambiaste o lo quitaste.'), h('a.boton.principal', { href: '#/videos' }, 'Ver mis videos')), destruir() {} };

  let frases = (await leer('frases', id))?.frases ?? null;
  const avances = { todas: await leer('avances', claveAvance(id, 'todas')), algunas: await leer('avances', claveAvance(id, 'algunas')) };
  let modo = (avances.algunas?.fecha ?? 0) > (avances.todas?.fecha ?? 0) ? 'algunas' : 'todas';
  let hija = null, reproductor = null, duracionReal = 0, usado = false;

  const nuevoAvance = (m) => ({ clave: claveAvance(id, m), video: id, modo: m, n: 0, actual: null, fichas: [], segundos: 0, terminado: false, mejor: avances[m]?.mejor ?? -1, fecha: Date.now() });

  // Partes fijas
  const titulo = h('h1', {}, video.titulo || 'Video sin título');
  const cuenta = h('p');
  const barra = h('i');
  const caja = h('div.reproductor');
  const tapa = h('div.video-aviso', { hidden: true });
  const marco = h('div.video', {}, h('img', { src: miniatura(id), alt: '', onerror: (e) => e.target.remove() }), caja, tapa);
  const opcionModo = (valor, texto) => h('label', {}, h('input', { type: 'radio', name: 'tapar', value: valor, checked: modo === valor, onchange: () => { cerrarHija(); modo = valor; practicar({ sonido: true }); } }), h('span', {}, texto));
  const modos = h('fieldset.opciones', {}, h('legend.oculto', {}, 'Qué escribes'), opcionModo('todas', 'Frase completa'), opcionModo('algunas', 'Palabras tapadas'));
  const lista = h('div.menu-lista');
  const menu = h('details.menu', {}, h('summary.boton-banda', {}, 'Opciones'), lista);
  const hoja = h('main.hoja');
  const el = h('div.app.nuevo', { 'data-tema': video.tema },
    h('header.barra', {}, h('a.boton-banda', { href: '#/videos', icono: 'atras' }, 'Videos'), h('div.barra-derecha', {}, menu, botonModo())),
    h('section.escenario', { 'aria-label': 'Video' }, h('div.franjas'), dibujo('sol'), marco,
      h('div.ficha', {}, titulo, cuenta, modos), h('div.avance', { 'aria-hidden': 'true' }, barra)),
    hoja);

  function pintarMenu(estado) {
    const accion = (texto, hacer) => h('button', { type: 'button', onclick: () => { menu.open = false; hacer(); } }, texto);
    lista.replaceChildren(...[
      estado === 'dictado' && accion('Ajustar frases', () => ajustar()),
      (estado === 'dictado' || estado === 'resultado') && accion('Empezar de nuevo', () => { cerrarHija(); avances[modo] = nuevoAvance(modo); practicar({ sonido: true }); }),
      frases && estado !== 'pegar' && accion('Pegar otra transcripción', () => pegar()),
      accion('Límite del traductor', pedirCorreo),
      accion('Cambiar video', cambiar),
      video.mio && accion(video.reemplaza ? 'Volver al video original' : 'Quitar video', quitarlo),
    ].filter(Boolean));
  }
  document.addEventListener('pointerdown', cerrarMenu);
  function cerrarMenu(e) { if (menu.open && !menu.contains(e.target)) menu.open = false; }
  menu.addEventListener('keydown', (e) => { if (e.key === 'Escape') { menu.open = false; menu.firstChild.focus(); } });

  async function cambiar() {
    const nuevo = await pedirVideo({ temas, cambiar: video });
    if (!nuevo) return;
    // Uno mío se sustituye; uno de la biblioteca queda guardado por si quiero volver
    if (video.mio) { cerrarHija(); hija = null; await borrarVideo(id); }
    location.hash = `#/video/${nuevo.id}`;
  }
  async function quitarlo() {
    const pregunta = video.reemplaza ? '¿Volver al video original? Se borran la transcripción y el avance de este.' : '¿Quitar este video? Se borran también su transcripción y tu avance.';
    if (!confirm(pregunta)) return;
    hija = null;
    await borrarVideo(id);
    location.hash = '#/videos';
  }

  function cerrarHija() {
    hija?.destruir?.();
    hija = null;
    reproductor?.detener();
  }
  function mostrar(estado, contenido) {
    el.dataset.estado = estado;
    modos.hidden = estado !== 'dictado' && estado !== 'resultado';
    if (estado !== 'dictado') cuenta.textContent = '';
    hoja.replaceChildren(contenido);
    hoja.scrollTop = 0;
    pintarMenu(estado);
  }
  const tocar = (f, velocidad = 1) => { usado = true; reproductor?.tocar(f.inicio, f.fin, velocidad); };

  /** Traduce todas las frases mientras practico. Si se acaba el límite, sigue la próxima vez que abra el video. */
  let ronda = 0;
  async function traducirTodo({ avisar: cuenta = false } = {}) {
    const mia = ++ronda;
    const { hechas, total } = await traducirVideo(frases, () => mia === ronda);
    if (!cuenta || mia !== ronda) return;
    if (hechas === total) avisoFlotante(`Traduje las ${total} frases del video.`);
    else avisoFlotante(`Traduje ${hechas} de ${total} frases. Sigo otro día${correo() ? '' : ', o pon tu correo en Opciones > Límite del traductor'}.`, 'aviso');
  }

  function pegar() {
    cerrarHija();
    mostrar('pegar', vistaPegar(video, { duracion: () => duracionReal || video.duracion, cancelar: frases && (() => continuar()), alLeer: (f, avisos) => revisar(f, avisos) }));
  }
  function revisar(nuevas, avisos) {
    mostrar('revisar', vistaRevisar(nuevas, { avisos, tocar, volver: pegar, alGuardar: async (f) => {
      if (!(await guardarFrases(f))) return;
      for (const m of ['todas', 'algunas']) { avances[m] = null; await quitar('avances', claveAvance(id, m)); }
      practicar({ sonido: true });
      traducirTodo({ avisar: true });
    } }));
  }
  function ajustar() {
    cerrarHija();
    mostrar('revisar', vistaRevisar(frases, { ajustar: avances[modo]?.n ?? 0, tocar, volver: () => practicar({}), alGuardar: async (f) => {
      const antes = frases;
      if (!(await guardarFrases(f))) return;
      // Si quité frases, busco dónde quedó cada una para no perder el avance
      for (const m of ['todas', 'algunas']) {
        const a = avances[m];
        if (!a || a.terminado || antes.length === f.length) continue;
        const lugar = f.findIndex((x) => x.inicio >= antes[a.n].inicio);
        a.fichas = f.map((x) => a.fichas[antes.findIndex((y) => y.texto === x.texto && Math.abs(y.inicio - x.inicio) < 3)]);
        a.n = lugar < 0 ? f.length - 1 : lugar;
        a.fichas.length = a.n;
        await guardar('avances', a);
      }
      practicar({});
    } }));
  }
  async function guardarFrases(f) {
    try { await guardar('frases', { video: id, frases: f }); } catch {
      const e = hoja.querySelector('.estado');
      if (e) avisar(e, 'No se pudo guardar. Revisa que tu navegador tenga espacio libre.', 'error');
      return false;
    }
    reproductor?.detener();
    frases = f;
    return true;
  }

  function alPasar(hechas) {
    cuenta.textContent = `Frase ${avances[modo].n + 1} de ${frases.length}`;
    barra.style.transform = `scaleX(${Math.max(0.008, hechas / frases.length)})`;
  }
  function practicar({ sonido = false }) {
    const avance = (avances[modo] ??= nuevoAvance(modo));
    if (avance.terminado) return resultado({});
    avance.n = Math.min(avance.n, frases.length - 1);
    const guardarAvance = () => {
      avance.fecha = Date.now();
      guardar('avances', avance).catch(() => hija?.decir?.('No se pudo guardar tu avance. Revisa que tu navegador tenga espacio libre.', 'error'));
    };
    const v = vistaDictado({ video: video.id, frases, tapar: modo === 'algunas', avance, tocar, alPasar, alCambiar: guardarAvance, alTerminar: () => {
      avance.terminado = true;
      avance.mejor = Math.max(avance.mejor, porcentaje(avance.fichas.filter(Boolean)));
      v.soltar();
      hija = null;
      reproductor?.detener();
      guardarAvance();
      cambiarVista(() => resultado({ celebrar: true }), 'avanza');
    } });
    mostrar('dictado', v.el);
    hija = v;
    if (el.isConnected) v.empezar({ sonido });
  }
  function resultado({ celebrar = false }) {
    const r = vistaResultados({ video, frases, avance: avances[modo], repetir: () => { avances[modo] = nuevoAvance(modo); practicar({ sonido: true }); } });
    barra.style.transform = 'none';
    mostrar('resultado', r.el);
    hija = null;
    if (el.isConnected) requestAnimationFrame(() => r.empezar({ celebrar }));
    else pendiente = () => r.empezar({ celebrar });
  }
  let pendiente = null;
  const continuar = () => (frases ? practicar({}) : pegar());

  function abrirReproductor() {
    tapa.hidden = true;
    caja.replaceChildren();
    reproductor = new Reproductor(caja, id, {
      alListo: async (dato) => {
        duracionReal = dato.duracion;
        if (video.mio && ((!video.titulo && dato.titulo) || !video.duracion)) {
          video.titulo ||= dato.titulo;
          video.duracion ||= Math.round(dato.duracion);
          titulo.textContent = video.titulo || 'Video sin título';
          await guardar('videos', video).catch(() => {});
        }
      },
      alEstado: (e) => {
        if (e === 'bloqueado') {
          const texto = 'Toca el video una vez para activarlo.';
          hija?.decir ? hija.decir(texto) : hoja.querySelector('.estado') && avisar(hoja.querySelector('.estado'), texto);
        }
      },
      alError: (mensaje, codigo) => {
        tapa.replaceChildren(h('p', {}, mensaje), h('div', {},
          codigo === 'red' && h('button.boton', { type: 'button', onclick: () => { reproductor.destruir(); abrirReproductor(); } }, 'Reintentar'),
          h('a.boton', { href: enYouTube(id), target: '_blank', rel: 'noopener' }, 'Ver en YouTube'),
          codigo !== 'red' && h('button.boton', { type: 'button', onclick: cambiar }, 'Cambiar video')));
        tapa.hidden = false;
      },
    });
  }

  continuar();
  if (frases) traducirTodo();
  return {
    el,
    alMostrar({ gesto }) {
      colorDeBarra(el.querySelector('.barra'));
      abrirReproductor();
      hija?.empezar?.({ sonido: gesto });
      pendiente?.();
      if (!usado && hija?.decir && !gesto) hija.decir('Pulsa Repetir para oír la frase.');
    },
    destruir() {
      ronda++;
      cerrarHija();
      reproductor?.destruir();
      document.removeEventListener('pointerdown', cerrarMenu);
    },
  };
}

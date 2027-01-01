// Un grupo de hasta diez palabras: deslizar, completar la frase y ordenar las letras.
import { h, avisar, plural } from './dom.js';
import { ICONOS } from './iconos.js';
import { botonModo, rotulo, colorDeBarra, dibujo } from './apariencia.js';
import { elDia, elegirGrupo, cerrarGrupo, dominar, nueva, completada, estadoDeNiveles, reemplazo, hueco, revolver, NIVELES } from './tarjetas.js';
import { palabrasDe, leerProgreso, completarSignificados, misPalabras, nombreDe, temaDe, existe, imagenDe, SECCIONES } from './mazos.js';
import { guardar, leer, quitar } from './guardado.js';
import { caenHojas, aparecer } from './movimiento.js';
import { puntos } from './vista-tarjetas.js';
import { juegoDeslizar } from './juego-deslizar.js';
import { juegoCompletar } from './juego-completar.js';
import { juegoOrdenar } from './juego-ordenar.js';

const FASES = ['deslizar', 'completar', 'ordenar'];
const JUEGOS = { deslizar: juegoDeslizar, completar: juegoCompletar, ordenar: juegoOrdenar };
const TITULOS = { deslizar: '¿Cómo se dice en inglés?', completar: 'Completa la frase', ordenar: 'Ordena las letras' };

const aviso = (titulo, texto, ...botones) => ({ el: h('div.vacia.nuevo', {}, h('h1', {}, titulo), h('p', {}, texto), h('div.portada-botones', {}, botones, h('a.boton', { href: '#/tarjetas' }, 'Volver a las tarjetas'))), destruir() {} });

export async function vistaGrupo(seccion) {
  if (!existe(seccion)) return aviso('No encontré esas tarjetas', 'Elige una sección de la lista.');
  const [progreso, lista] = await Promise.all([leerProgreso(), misPalabras()]);
  if (NIVELES.includes(seccion)) {
    const niveles = estadoDeNiveles(lista, progreso), i = NIVELES.indexOf(seccion);
    if (!niveles[i].abierto) return aviso(`El nivel ${seccion} sigue cerrado`, `Se abre cuando completes las palabras de ${NIVELES[i - 1]}.`);
  }
  const palabras = await palabrasDe(seccion);
  if (!palabras.length) return aviso('Aquí no hay palabras todavía', seccion === 'libro' ? 'Abre tu libro, toca una palabra y pulsa Guardar.' : 'En un dictado, toca una palabra ya escrita y pulsa Guardar.');

  let grupo = await leer('grupos', seccion);
  const vivas = new Map(palabras.map((p) => [p.en, p]));
  if (grupo) {
    // Si quité alguna palabra mientras tanto, el grupo sigue sin ella
    grupo.palabras = grupo.palabras.filter((p) => vivas.has(p.en)).map((p) => vivas.get(p.en));
    grupo.cola = grupo.cola.filter((en) => vivas.has(en));
    if (!grupo.palabras.length) grupo = null;
  }

  async function nuevoGrupo() {
    const elegidas = elegirGrupo(palabras, progreso, elDia());
    if (elegidas.some((p) => !p.es)) await completarSignificados(seccion, elegidas);
    const sirven = elegidas.filter((p) => p.es);
    if (!sirven.length) return null;
    const g = { seccion, palabras: sirven, sinTraducir: elegidas.length - sirven.length, fase: 'deslizar', cola: sirven.map((p) => p.en), fallos: [], dominadas: [] };
    await guardar('grupos', g);
    return g;
  }
  if (!grupo) {
    if (palabras.every((p) => completada(progreso.get(p.en)))) return aviso('Ya completaste todas', 'Las cinco veces que hacían falta. Guarda palabras nuevas para seguir.');
    grupo = await nuevoGrupo();
    if (!grupo) return aviso('No pude traducir tus palabras', 'Revisa tu conexión, o espera a mañana si se acabó el límite del traductor. También puedes escribir tú el significado en «Ver y corregir mis palabras».');
  }

  const cuerpo = h('div.juego');
  const titulo = h('h1');
  const estado = h('p.estado', { role: 'status' });
  const cuenta = h('p.cuenta');
  const barra = h('i');
  const pasos = h('ol.pasos', { 'aria-label': 'Actividades' }, ['Deslizar', 'Completar', 'Ordenar'].map((t) => h('li', {}, t)));
  const el = h('div.sesion.nuevo', { 'data-tema': temaDe(seccion) },
    h('header.sesion-cabeza', {},
      h('div.barra', {}, h('a.boton-banda', { href: '#/tarjetas', icono: 'atras' }, 'Tarjetas'), h('p.donde', {}, nombreDe(seccion)), h('div.barra-derecha', {}, botonModo())),
      pasos, h('div.avance', { 'aria-hidden': 'true' }, barra)),
    h('main.sesion-cuerpo', {}, h('div.sesion-titulo', {}, titulo, cuenta), cuerpo, estado));

  let juego = null, vivo = true, escribiendo = Promise.resolve();
  const guardarGrupo = () => { grupo.fecha = Date.now(); const copia = structuredClone(grupo); return (escribiendo = escribiendo.then(() => guardar('grupos', copia)).catch(() => avisar(estado, 'No se pudo guardar tu avance. Revisa que tu navegador tenga espacio libre.', 'error'))); };
  const quedan = () => grupo.palabras.filter((p) => !grupo.dominadas.includes(p.en));
  const colaPara = (fase) => revolver(quedan().filter((p) => fase !== 'completar' || (quedan().length > 1 && hueco(p.frase, p.en))).map((p) => p.en));

  function abrirFase() {
    juego?.destruir();
    while (!grupo.cola.length && grupo.fase !== 'fin') {
      grupo.fase = FASES[FASES.indexOf(grupo.fase) + 1] ?? 'fin';
      if (grupo.fase !== 'fin') grupo.cola = colaPara(grupo.fase);
      grupo.total = grupo.cola.length;
    }
    if (grupo.fase === 'fin') return terminar();
    guardarGrupo();
    titulo.textContent = TITULOS[grupo.fase];
    [...pasos.children].forEach((li, i) => { const k = FASES.indexOf(grupo.fase); li.className = i < k ? 'hecho' : ''; i === k ? li.setAttribute('aria-current', 'step') : li.removeAttribute('aria-current'); });
    avisar(estado, grupo.sinTraducir && grupo.fase === 'deslizar' ? `No pude traducir ${plural(grupo.sinTraducir, 'palabra', 'palabras')}; saldrán otro día.` : '');
    juego = JUEGOS[grupo.fase]({ grupo: quedan(), estado, imagenDe, actual, siguiente, fallo, dominarla, seccion });
    cuerpo.replaceChildren(juego.el);
    aparecer(juego.el);
    contar();
    juego.empezar?.();
  }

  function contar() {
    const total = grupo.total || grupo.palabras.length, van = Math.max(0, total - grupo.cola.length);
    cuenta.textContent = grupo.cola.length ? `${plural(grupo.cola.length, 'falta', 'faltan')}` : '';
    barra.style.transform = `scaleX(${(FASES.indexOf(grupo.fase) + Math.min(1, van / total)) / 3})`;
  }

  const actual = (k = 0) => { const en = grupo.cola[k]; return grupo.palabras.find((p) => p.en === en); };
  const fallo = (en) => { if (!grupo.fallos.includes(en)) grupo.fallos.push(en); guardarGrupo(); };
  /** Pasa a la que sigue. repetir = vuelve a salir al final. */
  function siguiente({ repetir = false } = {}) {
    const en = grupo.cola.shift();
    if (repetir) grupo.cola.push(en);
    if (!grupo.cola.length) return abrirFase();
    guardarGrupo();
    contar();
    juego.mostrar();
  }

  async function dominarla() {
    const p = actual(), antes = progreso.get(p.en) ?? nueva(p.en);
    progreso.set(p.en, dominar(antes, elDia()));
    grupo.dominadas.push(p.en);
    guardar('progreso', progreso.get(p.en)).catch(() => {});
    const fase = grupo.fase, otra = reemplazo(palabras, grupo, progreso, elDia());
    if (otra) { grupo.palabras.push(otra); grupo.cola.push(otra.en); }
    siguiente();
    if (!vivo || !juego) return;
    avisar(estado, `«${p.en}» ya es conocida. ${otra ? 'Entró otra en su lugar. ' : ''}`, 'acierto');
    if (grupo.fase === fase) estado.append(h('button.enlace', { type: 'button', onclick: () => {
      progreso.set(p.en, antes);
      guardar('progreso', antes);
      grupo.dominadas = grupo.dominadas.filter((x) => x !== p.en);
      // La que entró sale, si todavía no la practiqué
      if (otra && grupo.cola.includes(otra.en) && !grupo.fallos.includes(otra.en)) { grupo.palabras = grupo.palabras.filter((x) => x.en !== otra.en); grupo.cola = grupo.cola.filter((x) => x !== otra.en); }
      grupo.cola = [p.en, ...grupo.cola.filter((x) => x !== p.en)];
      guardarGrupo();
      contar();
      juego.mostrar();
      avisar(estado, `«${p.en}» sigue en práctica.`);
    } }, 'Deshacer'));
  }

  async function terminar() {
    juego = null;
    avisar(estado, '');
    const hoy = elDia();
    const abiertos = (m) => estadoDeNiveles(lista, m).filter((n) => n.abierto).length;
    const completos = (m) => estadoDeNiveles(lista, m).filter((n) => n.completo).length;
    const antesDe = new Map(progreso);
    for (const en of grupo.dominadas) antesDe.delete(en);
    const cambios = cerrarGrupo(grupo, progreso, hoy);
    for (const c of cambios) progreso.set(c.despues.palabra, c.despues);
    const nivelNuevo = completos(progreso) > completos(antesDe) && NIVELES.includes(seccion) ? NIVELES[abiertos(progreso) - 1] : null;
    const terminoTodo = completos(progreso) === NIVELES.length && completos(antesDe) < NIVELES.length;
    try {
      await escribiendo;
      for (const c of cambios) await guardar('progreso', c.despues);
      await quitar('grupos', seccion);
    } catch { avisar(estado, 'No se pudo guardar tu avance. Revisa que tu navegador tenga espacio libre.', 'error'); }
    if (!vivo) return;
    const bien = cambios.filter((c) => !c.despues.ultimaMal).length;
    [...pasos.children].forEach((li) => { li.className = 'hecho'; li.removeAttribute('aria-current'); });
    barra.style.transform = 'scaleX(1)';
    titulo.textContent = nivelNuevo && nivelNuevo !== seccion ? `Se abrió el nivel ${nivelNuevo}` : terminoTodo ? 'Completaste todos los niveles' : 'Grupo terminado';
    cuenta.textContent = '';
    const fila = (p, icono, texto, escalon) => {
      const li = h('li', {}, h('span.como', {}), h('b', { lang: 'en' }, p.en), h('span.es', {}, p.es), h('span.puntos', { 'aria-hidden': 'true' }, puntos(escalon)), h('span.cambio', {}, texto));
      li.firstChild.innerHTML = ICONOS[icono];
      return li;
    };
    const otro = palabras.some((p) => !completada(progreso.get(p.en)));
    const resumen = h('div.resumen', {}, dibujo('hojas'),
      nivelNuevo && nivelNuevo !== seccion ? h('div.nivel-abierto', { 'data-tema': temaDe(nivelNuevo) }, rotulo(nivelNuevo)) : null,
      cambios.length ? h('p.marcador', {}, rotulo(String(bien)), h('span', {}, `de ${plural(cambios.length, 'palabra', 'palabras')} sin fallar`)) : null,
      h('ul.cambios', {},
        cambios.map(({ palabra, antes, despues }) => {
          const d = despues.escalon - antes.escalon;
          return fila(palabra, d > 0 ? 'sube' : d < 0 ? 'baja' : 'igual', completada(despues) ? 'Completada' : d > 0 ? 'Subió' : d < 0 ? 'Bajó' : despues.ultimaMal ? 'Se queda' : 'Ya subió hoy', despues.escalon);
        }),
        grupo.palabras.filter((p) => grupo.dominadas.includes(p.en)).map((p) => fila(p, 'acierto', 'Completada', 5))),
      h('div.acciones-panel', {},
        nivelNuevo && nivelNuevo !== seccion ? h('a.boton.principal', { href: `#/tarjetas/${nivelNuevo}` }, `Empezar ${nivelNuevo}`)
          : otro && h('button.boton.principal', { type: 'button', onclick: async (e) => {
            e.target.disabled = true;
            const g = await nuevoGrupo();
            if (!vivo) return;
            if (!g) { e.target.disabled = false; return avisar(estado, 'No pude traducir las palabras que faltan. Revisa tu conexión.', 'error'); }
            grupo = g;
            abrirFase();
          } }, 'Otro grupo'),
        h('a.boton', { href: '#/tarjetas' }, 'Volver a las tarjetas')));
    cuerpo.replaceChildren(resumen);
    aparecer(resumen);
    scrollTo(0, 0);
    if (nivelNuevo || terminoTodo) caenHojas(24);
  }

  // Un solo lugar atiende el teclado, para que cada actividad use sus teclas
  const teclas = (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || !juego || document.querySelector('dialog[open]')) return;
    const enBoton = document.activeElement?.closest?.('button, a, summary');
    if (enBoton && (e.key === 'Enter' || e.key === ' ') && el.contains(enBoton)) return;
    if (juego.tecla(e.key)) e.preventDefault();
  };
  document.addEventListener('keydown', teclas);
  if (SECCIONES[seccion]) (async () => { for (const p of quedan()) if (vivo) await imagenDe(p); })(); // de una en una, para no saturar el servicio
  grupo.total ??= grupo.palabras.length;
  abrirFase();
  return {
    el,
    alMostrar: () => { colorDeBarra(el.querySelector('.sesion-cabeza')); juego?.empezar?.(); },
    async destruir() { vivo = false; juego?.destruir(); document.removeEventListener('keydown', teclas); await escribiendo; },
  };
}

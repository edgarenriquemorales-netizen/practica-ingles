import { h, avisar, plural } from './dom.js';
import { leer, dividir, pareceIngles, aReloj, redondo } from './transcripcion.js';
import { enYouTube } from './datos.js';

const PRIMERAS = 6;

/** Paso 1: pegar. alLeer(frases, avisos) */
export function vistaPegar(video, { duracion, alLeer, cancelar }) {
  const estado = h('p.estado', { role: 'status' });
  const texto = h('textarea', { rows: 7, spellcheck: false, 'aria-label': 'Transcripción', placeholder: '0:00\nHey, what are you doing?\n0:03\nNothing, just waiting.' });
  const procesar = () => {
    if (!texto.value.trim()) { avisar(estado, 'Primero pega la transcripción en el cuadro.', 'error'); return texto.focus(); }
    const partes = leer(texto.value);
    if (!partes.length) return avisar(estado, 'No encontré tiempos como 0:14. Copia la transcripción con los tiempos visibles.', 'error');
    const dura = duracion();
    const avisos = [];
    if (!pareceIngles(partes.map((p) => p.texto).join(' '))) avisos.push('Este texto no parece inglés. En YouTube, cambia el idioma de la transcripción y vuelve a copiarla.');
    if (dura && partes.at(-1).inicio > dura + 5) avisos.push(`El texto llega hasta ${aReloj(partes.at(-1).inicio)}, pero el video dura ${aReloj(dura)}. Quizá es de otro video.`);
    alLeer(dividir(partes, { duracion: avisos.length ? 0 : dura }), avisos);
  };
  return h('div.panel.pegar', {},
    h('h2', {}, 'Pega la transcripción'),
    h('p', {}, 'Solo se hace una vez por video y se queda en este navegador.'),
    h('ol', {},
      h('li', {}, 'En la computadora, ', h('a', { href: enYouTube(video.id), target: '_blank', rel: 'noopener' }, 'abre el video en YouTube'), '.'),
      h('li', {}, 'Abre la descripción, pulsa «Mostrar transcripción» y elige inglés.'),
      h('li', {}, 'Selecciona todo el texto con sus tiempos, cópialo y pégalo aquí.')),
    texto, estado,
    h('div.acciones-panel', {},
      h('button.boton.principal', { type: 'button', onclick: procesar }, 'Leer transcripción'),
      cancelar && h('button.boton', { type: 'button', onclick: cancelar }, 'Cancelar')));
}

const conDecimas = (s) => `${aReloj(s)}.${Math.floor(redondo(s) * 10) % 10}`;

/** Paso 2: revisar y corregir. alGuardar(frases) */
export function vistaRevisar(frasesOriginales, { avisos = [], ajustar = null, tocar, alGuardar, volver }) {
  let frases = frasesOriginales.map((f) => ({ ...f }));
  const lista = h('ol.revision');
  const estado = h('p.estado', { role: 'status' });
  const guardar = h('button.boton.principal', { type: 'button', onclick: () => {
    const vacia = frases.findIndex((f) => !/[\p{L}\p{N}]/u.test(f.texto));
    if (!frases.length) return avisar(estado, 'No queda ninguna frase. Vuelve a pegar la transcripción.', 'error');
    if (vacia >= 0) { mostrar(vacia); return avisar(estado, `La frase ${vacia + 1} está vacía. Escríbela o quítala.`, 'error'); }
    alGuardar(frases.map((f) => ({ ...f, texto: f.texto.replace(/\s+/g, ' ').trim() })));
  } }, ajustar === null ? 'Guardar y empezar' : 'Guardar cambios');

  function fila(f) {
    const tiempo = (campo, nombre) => {
      const valor = h('output', {}, conDecimas(f[campo]));
      const mover = (paso) => {
        const nuevo = redondo(Math.max(0, f[campo] + paso));
        if (campo === 'inicio' ? nuevo > f.fin - 0.5 : nuevo < f.inicio + 0.5) return;
        f[campo] = nuevo;
        valor.textContent = conDecimas(nuevo);
        tocar(f);
      };
      return h('span.tiempo', { role: 'group', 'aria-label': nombre },
        h('button', { type: 'button', 'aria-label': `${nombre}: medio segundo antes`, onclick: () => mover(-0.5) }, '−'), valor,
        h('button', { type: 'button', 'aria-label': `${nombre}: medio segundo después`, onclick: () => mover(0.5) }, '+'));
    };
    const texto = h('textarea', { rows: 1, value: f.texto, spellcheck: false, 'aria-label': 'Texto de la frase', oninput: () => { f.texto = texto.value; } });
    const el = h('li', {},
      h('button.boton.oir', { type: 'button', icono: 'oir', 'aria-label': 'Oír la frase', onclick: () => tocar(f) }),
      texto,
      h('div.controles', {}, tiempo('inicio', 'Inicio'), h('span', { 'aria-hidden': 'true' }, '→'), tiempo('fin', 'Final')),
      h('button.quitar', { type: 'button', icono: 'borrar', 'aria-label': 'Quitar la frase', onclick: () => {
          const i = frases.indexOf(f);
          frases.splice(i, 1);
          el.remove();
          contar();
          avisar(estado, `Quité la frase ${i + 1}. No cambia nada hasta que guardes.`);
        } }));
    return el;
  }

  const titulo = h('h2');
  const contar = () => { titulo.textContent = ajustar === null ? `¿Se leyó bien? Son ${plural(frases.length, 'frase', 'frases')}` : 'Ajustar frases'; };
  const resto = h('button.boton', { type: 'button', onclick: () => mostrarTodas() }, `Mostrar las ${frases.length} frases`);
  const mostrarTodas = () => {
    lista.replaceChildren(...frases.map(fila));
    resto.remove();
  };
  const mostrar = (i) => { if (resto.isConnected) mostrarTodas(); lista.children[i]?.querySelector('textarea').focus(); };

  contar();
  lista.append(...frases.slice(0, PRIMERAS).map(fila));
  if (ajustar !== null) queueMicrotask(() => { mostrarTodas(); requestAnimationFrame(() => lista.children[ajustar]?.scrollIntoView({ block: 'center' })); });
  return h('div.panel.revisar', {},
    titulo,
    avisos.map((a) => h('p.aviso', { icono: 'aviso' }, a)),
    h('p', {}, ajustar === null ? 'Oye las primeras y corrige el texto si hace falta. Con − y + mueves dónde empieza y termina el audio.' : 'Corrige el texto. Con − y + mueves dónde empieza y termina el audio.'),
    lista,
    ajustar === null && frases.length > PRIMERAS && resto,
    h('div.acciones-panel.pegadas', {}, estado, guardar, h('button.boton', { type: 'button', onclick: volver }, ajustar === null ? 'Volver a pegar' : 'Cancelar')));
}

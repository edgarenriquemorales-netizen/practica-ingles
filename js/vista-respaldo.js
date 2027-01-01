import { h, avisar, plural } from './dom.js';
import { crearRespaldo, leerRespaldo, aplicarRespaldo } from './respaldo.js';
import { leer, guardar, todos } from './guardado.js';
import { elDia } from './tarjetas.js';

const fechaLarga = (d) => (isNaN(d) ? 'fecha desconocida' : d.toLocaleDateString('es', { day: 'numeric', month: 'long', year: 'numeric' }));
const peso = (b) => (b > 1e6 ? `${(b / 1e6).toFixed(1)} MB` : `${Math.max(1, Math.round(b / 1e3))} KB`);

function contenido({ progreso, frases, libros, dias, vocablos, pendientes }) {
  const partes = [[progreso.length, 'palabra practicada', 'palabras practicadas'], [vocablos.length + pendientes.length, 'palabra guardada', 'palabras guardadas'], [frases.length, 'transcripción', 'transcripciones'], [libros.length, 'libro', 'libros'], [dias.length, 'día de rutina', 'días de rutina']];
  return partes.filter(([n]) => n).map(([n, uno, varios]) => plural(n, uno, varios)).join(', ') || 'nada guardado todavía';
}

/** Enseña qué trae el archivo y pregunta cómo meterlo. true si se cargó. */
function confirmar(respaldo) {
  const estado = h('p.estado', { role: 'status' });
  let cargado = false, seguro = false;
  const aplicar = async (reemplazar) => {
    botones.forEach((b) => { b.disabled = true; });
    avisar(estado, 'Cargando…');
    try { await aplicarRespaldo(respaldo, { reemplazar }); cargado = true; dialogo.close(); } catch {
      botones.forEach((b) => { b.disabled = false; });
      avisar(estado, 'No se pudo cargar, y lo de este navegador quedó igual. Libera espacio e inténtalo otra vez.', 'error');
    }
  };
  const cancelar = h('button.boton', { type: 'button', onclick: () => dialogo.close() }, 'Cancelar');
  const reemplazar = h('button.boton', { type: 'button', onclick: () => {
    if (seguro) return aplicar(true);
    seguro = true;
    reemplazar.textContent = 'Sí, borrar y reemplazar';
    avisar(estado, 'Se borra lo que tienes en este navegador y queda solo lo del respaldo.', 'aviso');
  } }, 'Reemplazar todo');
  const juntar = h('button.boton.principal', { type: 'button', onclick: () => aplicar(false) }, 'Juntar');
  const botones = [cancelar, reemplazar, juntar];
  const dialogo = h('dialog.nuevo', {}, h('form', { method: 'dialog' },
    h('h2', {}, 'Cargar respaldo'),
    h('p', {}, `Es del ${fechaLarga(respaldo.fecha)} y trae ${contenido(respaldo.datos)}.`),
    h('p', {}, 'Al juntarlo con lo de este navegador, en cada palabra, video y libro se queda lo más reciente.'),
    estado, h('div.acciones-dialogo', {}, botones)));
  document.body.append(dialogo);
  dialogo.showModal();
  juntar.focus();
  return new Promise((listo) => dialogo.addEventListener('close', () => { dialogo.remove(); listo(cargado); }));
}

export async function seccionRespaldo() {
  const [ultimo, libros] = await Promise.all([leer('ajustes', 'respaldo'), todos('libros')]);
  const estado = h('p.estado', { role: 'status' });
  const cuando = h('p', {}, ultimo ? `Tu último respaldo es del ${fechaLarga(new Date(ultimo.valor))}.` : 'Tu avance vive solo en este navegador. Descarga un archivo para no perderlo o para pasarlo a tu celular.');
  const conLibros = h('input', { type: 'checkbox', checked: true });
  const descargar = h('button.boton', { type: 'button', onclick: async () => {
    descargar.disabled = true;
    avisar(estado, 'Preparando el archivo…');
    try {
      const blob = await crearRespaldo({ conLibros: conLibros.checked }), url = URL.createObjectURL(blob), nombre = `respaldo-ingles-${elDia()}.json`;
      h('a', { href: url, download: nombre }).click();
      setTimeout(() => URL.revokeObjectURL(url), 60000);
      await guardar('ajustes', { clave: 'respaldo', valor: Date.now() }).catch(() => {});
      cuando.textContent = 'Tu último respaldo es de hoy.';
      avisar(estado, `Descargué «${nombre}» (${peso(blob.size)}). Pásalo a tu otro equipo y cárgalo ahí.`, 'acierto');
    } catch (e) { console.error(e); avisar(estado, libros.length ? 'No se pudo preparar. Prueba sin incluir los libros.' : 'No se pudo preparar. Recarga la página e inténtalo otra vez.', 'error'); }
    descargar.disabled = false;
  } }, 'Descargar respaldo');
  const archivo = h('input.archivo', { type: 'file', accept: '.json,application/json', tabIndex: -1, 'aria-label': 'Elegir un respaldo', onchange: async () => {
    const f = archivo.files[0];
    archivo.value = '';
    if (!f) return;
    avisar(estado, 'Leyendo el respaldo…');
    let r;
    try { r = leerRespaldo(await f.text()); } catch (e) { return avisar(estado, e.message, 'error'); }
    avisar(estado, '');
    if (await confirmar(r)) { sessionStorage.setItem('cargado', '1'); location.reload(); } else cargar.focus();
  } });
  const cargar = h('button.boton', { type: 'button', onclick: () => archivo.click() }, 'Cargar respaldo');
  if (sessionStorage.getItem('cargado')) { sessionStorage.removeItem('cargado'); avisar(estado, 'Respaldo cargado. Todo tu avance está aquí.', 'acierto'); }
  return h('section.respaldo', {}, h('h2', {}, 'Respaldo'), cuando,
    libros.length ? h('label.casillero', {}, conLibros, `Incluir mis libros (${peso(libros.reduce((s, l) => s + (l.archivo?.size ?? 0), 0))})`) : null,
    h('div.parte-botones', {}, descargar, cargar, archivo), estado,
    h('p.nota', {}, 'El archivo trae tus transcripciones, así que no lo publiques. El correo del traductor no se incluye.'));
}

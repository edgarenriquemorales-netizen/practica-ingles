import { h, avisar } from './dom.js';
import { cabecera, colorDeBarra } from './apariencia.js';
import { escena } from './escenas.js';
import { guardar, todos, quitar } from './guardado.js';

export async function vistaLibros() {
  const libros = (await todos('libros')).sort((a, b) => b.fecha - a.fecha);
  const estado = h('p.estado', { role: 'status' });
  const archivo = h('input.archivo', { type: 'file', accept: 'application/pdf,.pdf', 'aria-label': 'Elegir un PDF', onchange: () => { if (archivo.files[0]) cargar(archivo.files[0]); archivo.value = ''; } });

  async function cargar(f) {
    avisar(estado, `Abriendo «${f.name}»…`);
    let pdf;
    try {
      const { abrirPdf } = await import('./pdf.js');
      pdf = await abrirPdf(f);
      const nombre = await pdf.titulo();
      const id = crypto.randomUUID?.() ?? String(Date.now());
      const limpio = f.name.replace(/\.pdf$/i, '').replace(/[_]+/g, ' ').trim();
      try {
        await guardar('libros', { id, nombre: nombre.length > 3 && !/untitled|microsoft word|\.\w{2,4}$/i.test(nombre) ? nombre : limpio, archivo: new Blob([await f.arrayBuffer()], { type: 'application/pdf' }), paginas: pdf.paginas, pagina: 1, parrafo: 0, fecha: Date.now() });
      } catch { throw new Error('No cupo en este navegador. Libera espacio o carga un PDF más ligero.'); }
      location.hash = `#/libro/${id}`;
    } catch (e) { avisar(estado, e.message, 'error'); } finally { pdf?.cerrar(); }
  }

  const fila = (l) => {
    const li = h('li.libro', {}, h('span.lomo', { 'aria-hidden': 'true' }, escena('lectura')),
      h('a', { href: `#/libro/${l.id}` }, h('strong', {}, l.nombre), h('span', {}, `Página ${l.pagina} de ${l.paginas}`), h('span.barrita', { 'aria-hidden': 'true' }, h('i', { style: `transform:scaleX(${l.pagina / l.paginas})` }))),
      h('button.boton-solo', { type: 'button', icono: 'borrar', 'aria-label': `Quitar ${l.nombre}`, onclick: async () => {
        if (!confirm(`¿Quitar «${l.nombre}» de este navegador? Las palabras que guardaste se quedan en tus tarjetas.`)) return;
        await quitar('libros', l.id);
        li.remove();
        avisar(estado, `Quité «${l.nombre}».`);
        boton.focus();
      } }));
    return li;
  };
  const boton = h(`button.boton${libros.length ? '' : '.principal'}`, { type: 'button', icono: 'mas', onclick: () => archivo.click() }, h('span', {}, 'Cargar un PDF'));
  const el = h('div.biblioteca.nuevo.entra', {},
    h('header.portada.breve', {},
      cabecera('#/libro'),
      h('div.portada-centro', {}, escena('libros'), h('div.portada-texto', {},
        h('h1', {}, 'Libro', h('span', {}, libros.length ? 'Sigue donde te quedaste' : 'Lee y toca lo que no conozcas')),
        h('div.portada-botones', {}, libros[0] && h('a.boton.principal', { href: `#/libro/${libros[0].id}` }, `Seguir con ${libros[0].nombre}`), boton, archivo),
        estado))),
    h('main.mazos', {}, libros.length ? [h('h2', {}, 'Mis libros'), h('ul.libros', {}, libros.map(fila))] : null, h('p.nota', {}, 'El PDF se queda en este navegador. No se sube a ningún lado. Los ejemplos al tocar una palabra son de la comunidad de ', h('a', { href: 'https://tatoeba.org/es', target: '_blank', rel: 'noopener' }, 'Tatoeba'), ' (CC BY).')));
  return { el, alMostrar: () => { colorDeBarra(el.querySelector('.portada')); setTimeout(() => el.classList.remove('entra'), 900); }, destruir() {} };
}

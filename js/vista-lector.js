import { h, avisar } from './dom.js';
import { botonModo, colorDeBarra } from './apariencia.js';
import { crearSignificado } from './significado.js';
import { oraciones, trocear } from './texto-pdf.js';
import { guardar, leer } from './guardado.js';
import { abrirPdf } from './pdf.js';
import { aparecer } from './movimiento.js';

const LETRAS = [17, 19, 21, 24, 28];

export async function vistaLector(id) {
  const libro = await leer('libros', id);
  const vacia = (titulo, texto) => ({ el: h('div.vacia.nuevo', {}, h('h1', {}, titulo), h('p', {}, texto), h('a.boton.principal', { href: '#/libro' }, 'Volver a mis libros')), destruir() {} });
  if (!libro) return vacia('No encontré ese libro', 'Quizá lo quitaste o está en otro navegador. Cárgalo de nuevo.');
  let pdf;
  try { pdf = await abrirPdf(libro.archivo); } catch (e) { return vacia('No se pudo abrir el libro', e.message); }

  let original = false, vivo = true, turno = 0, plazo;
  let letra = Math.min(LETRAS.length - 1, Math.max(0, Number(localStorage.getItem('letra-libro') ?? 1) || 0));

  const significado = crearSignificado({
    conFrase: true,
    ya: (p) => leer('vocablos', p),
    guardarla: (x) => guardar('vocablos', { ...x, libro: id, pagina: libro.pagina, fecha: Date.now() }),
  });
  const texto = h('article.pagina', { lang: 'en' });
  const numero = h('input', { type: 'number', min: 1, max: libro.paginas, inputMode: 'numeric', 'aria-label': `Página, de ${libro.paginas}`, onchange: () => ir(Number(numero.value)) });
  const antes = h('button.boton', { type: 'button', icono: 'atras', 'aria-label': 'Página anterior', onclick: () => ir(libro.pagina - 1) });
  const despues = h('button.boton', { type: 'button', icono: 'siguiente', 'aria-label': 'Página siguiente', onclick: () => ir(libro.pagina + 1) });
  const estado = h('p.estado', { role: 'status' });
  const barra = h('i');
  const cambiarLetra = (d) => { letra = Math.min(LETRAS.length - 1, Math.max(0, letra + d)); try { localStorage.setItem('letra-libro', letra); } catch { /* sin permiso */ } ponerLetra(); };
  const menos = h('button.boton-banda', { type: 'button', 'aria-label': 'Letra más chica', onclick: () => cambiarLetra(-1) }, 'A−');
  const mas = h('button.boton-banda', { type: 'button', 'aria-label': 'Letra más grande', onclick: () => cambiarLetra(1) }, 'A+');
  const comoEs = h('button.boton', { type: 'button', 'aria-pressed': 'false', onclick: () => { original = !original; comoEs.setAttribute('aria-pressed', original); mostrar(); } }, 'Ver original');
  const el = h('div.lector.nuevo', {},
    h('header.barra', {}, h('a.boton-banda', { href: '#/libro', icono: 'atras' }, 'Libros'), h('h1', {}, libro.nombre), h('div.barra-derecha', {}, menos, mas, botonModo())),
    h('main', {}, texto, estado),
    h('footer.lector-pie', {}, significado.el, h('div.avance', { 'aria-hidden': 'true' }, barra), h('div.lector-botones', {}, antes, h('label', {}, numero, h('span', { 'aria-hidden': 'true' }, `de ${libro.paginas}`)), despues, comoEs)));

  function ponerLetra() {
    el.style.setProperty('--letra', `${LETRAS[letra]}px`);
    menos.disabled = letra === 0;
    mas.disabled = letra === LETRAS.length - 1;
  }
  const guardarLugar = () => { clearTimeout(plazo); libro.fecha = Date.now(); return guardar('libros', libro).catch(() => avisar(estado, 'No se pudo guardar tu página. Revisa que tu navegador tenga espacio libre.', 'error')); };

  function ir(n) {
    if (!Number.isInteger(n) || n < 1 || n > libro.paginas) { numero.value = libro.pagina; return; }
    if (n === libro.pagina) return;
    const lado = Math.sign(n - libro.pagina);
    libro.pagina = n;
    libro.parrafo = 0;
    guardarLugar();
    mostrar(lado);
  }

  async function mostrar(lado = 0) {
    const mio = ++turno, n = libro.pagina;
    significado.cerrar();
    numero.value = n;
    antes.disabled = n <= 1;
    despues.disabled = n >= libro.paginas;
    barra.style.transform = `scaleX(${n / libro.paginas})`;
    avisar(estado, '');
    let contenido;
    try {
      if (original) {
        const lienzo = h('canvas', { role: 'img', 'aria-label': `Página ${n} como imagen` });
        await pdf.dibujar(n, lienzo, Math.min(900, document.documentElement.clientWidth - 16));
        contenido = [lienzo];
      } else {
        const ps = await pdf.texto(n);
        contenido = ps.length ? ps.map((p, i) => h(p.titulo ? 'h2' : 'p', { 'data-p': i }, oraciones(p.texto).map((o) => h('span.oracion', {}, trocear(o).map((t) => (t.palabra ? h('span.pal', { role: 'button', tabIndex: -1 }, t.texto) : t.texto))))))
          : [h('p.sin-texto', { lang: 'es' }, 'Esta página no tiene texto que se pueda tocar: puede ser una imagen o estar en blanco. Pulsa «Ver original» para verla.')];
      }
    } catch (e) { console.error(e); contenido = [h('p.sin-texto', { lang: 'es' }, 'No se pudo leer esta página. Prueba con «Ver original» o pasa a la siguiente.')]; }
    if (!vivo || mio !== turno) return;
    texto.classList.toggle('es-imagen', original);
    texto.replaceChildren(...contenido);
    const primera = texto.querySelector('.pal');
    if (primera) primera.tabIndex = 0;
    if (lado) { scrollTo(0, 0); if (matchMedia('(prefers-reduced-motion: reduce)').matches) aparecer(texto); else texto.animate({ transform: [`translateX(${lado * 40}px)`, 'none'], opacity: [0, 1] }, { duration: 240, easing: 'cubic-bezier(.2,.7,.2,1)' }); }
    else lugar();
  }

  /** Vuelve al párrafo donde iba. */
  function lugar() {
    if (!el.isConnected || original) return;
    const p = libro.parrafo && texto.querySelector(`[data-p="${libro.parrafo}"]`);
    if (p) scrollTo(0, p.getBoundingClientRect().top + scrollY - cabeza() - 8);
  }
  const cabeza = () => { const b = el.querySelector('.barra'); return getComputedStyle(b).position === 'sticky' ? b.offsetHeight : 0; };

  function tocar(pal) {
    texto.querySelector('.pal.tocada')?.classList.remove('tocada');
    texto.querySelectorAll('.pal[tabindex="0"]').forEach((x) => { x.tabIndex = -1; });
    pal.tabIndex = 0;
    pal.classList.add('tocada');
    significado.abrir(pal.textContent, pal.closest('.oracion').textContent.replace(/\s+/g, ' ').trim());
    destapar();
  }
  // El significado no tapa la palabra que se tocó, aunque crezca al llegar la traducción
  const destapar = () => {
    const pal = !significado.el.hidden && texto.querySelector('.pal.tocada');
    const sobra = pal ? pal.getBoundingClientRect().bottom + 10 - significado.el.getBoundingClientRect().top : 0;
    if (sobra > 0) scrollBy({ top: sobra, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  };
  const tapa = new ResizeObserver(destapar);
  tapa.observe(significado.el);
  texto.addEventListener('click', (e) => { const p = e.target.closest('.pal'); if (p) tocar(p); else significado.cerrar(); });

  const teclas = (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || e.target.tagName === 'INPUT') return;
    const pal = document.activeElement?.classList.contains('pal') ? document.activeElement : null;
    const flecha = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
    if (pal && flecha) {
      const todas = [...texto.querySelectorAll('.pal')], otra = todas[todas.indexOf(pal) + flecha];
      if (otra) { pal.tabIndex = -1; otra.tabIndex = 0; otra.focus(); }
    } else if (pal && (e.key === 'Enter' || e.key === ' ')) tocar(pal);
    else if (e.key === 'Escape') significado.cerrar();
    else if (flecha) ir(libro.pagina + flecha);
    else return;
    e.preventDefault();
  };
  const alBajar = () => {
    clearTimeout(plazo);
    plazo = setTimeout(() => {
      if (original || !el.isConnected) return;
      const p = [...texto.querySelectorAll('[data-p]')].find((x) => x.getBoundingClientRect().bottom > cabeza() + 12);
      const k = Number(p?.dataset.p ?? 0);
      if (k !== libro.parrafo) { libro.parrafo = k; guardarLugar(); }
    }, 300);
  };
  document.addEventListener('keydown', teclas);
  ponerLetra();
  await mostrar();
  return {
    el,
    alMostrar() { colorDeBarra(el.querySelector('.barra')); lugar(); window.addEventListener('scroll', alBajar, { passive: true }); },
    async destruir() { vivo = false; tapa.disconnect(); window.removeEventListener('scroll', alBajar); document.removeEventListener('keydown', teclas); await guardarLugar(); pdf.cerrar(); },
  };
}

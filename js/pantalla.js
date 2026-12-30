// Ajusta la página al espacio que de verdad se ve cuando sale el teclado del celular.

/** Avisa con el evento «pantalla» en window. */
export function seguirPantalla() {
  const raiz = document.documentElement;
  const vv = window.visualViewport;
  const tactil = matchMedia('(pointer: coarse)').matches;
  const mayor = {}; // el alto sin teclado, para cada ancho
  const medir = () => {
    const alto = vv ? vv.height : window.innerHeight;
    if (vv && vv.scale > 1.05) return; // con zoom de dedos no se toca nada
    raiz.style.setProperty('--alto', `${alto}px`);
    raiz.style.setProperty('--arriba', `${vv ? vv.offsetTop : 0}px`);
    const ancho = window.innerWidth;
    mayor[ancho] = Math.max(mayor[ancho] ?? 0, alto);
    const escribiendo = /^(INPUT|TEXTAREA)$/.test(document.activeElement?.tagName);
    const conTeclado = tactil && escribiendo && alto < mayor[ancho] * 0.85;
    const compacto = (tactil || ancho < 900) && (alto < 560 || conTeclado);
    raiz.classList.toggle('compacto', compacto);
    raiz.classList.toggle('de-lado', compacto && ancho >= 600 && ancho > alto * 1.3);
    window.dispatchEvent(new Event('pantalla'));
  };
  vv?.addEventListener('resize', medir);
  vv?.addEventListener('scroll', medir);
  window.addEventListener('resize', medir);
  // Algunos teclados avisan antes de terminar de abrirse
  for (const e of ['focusin', 'focusout']) document.addEventListener(e, () => [120, 400, 800].forEach((t) => setTimeout(medir, t)));
  medir();
}

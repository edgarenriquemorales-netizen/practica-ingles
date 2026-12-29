// Ajusta la página al espacio que de verdad se ve cuando sale el teclado del celular.

/** Avisa con el evento «pantalla» en window. */
export function seguirPantalla() {
  const raiz = document.documentElement;
  const vv = window.visualViewport;
  const medir = () => {
    const alto = vv ? vv.height : window.innerHeight;
    if (vv && vv.scale > 1.05) return; // con zoom de dedos no se toca nada
    raiz.style.setProperty('--alto', `${alto}px`);
    raiz.style.setProperty('--arriba', `${vv ? vv.offsetTop : 0}px`);
    raiz.classList.toggle('compacto', alto < 560);
    window.dispatchEvent(new Event('pantalla'));
  };
  vv?.addEventListener('resize', medir);
  vv?.addEventListener('scroll', medir);
  window.addEventListener('resize', medir);
  medir();
}

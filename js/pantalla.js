// Ajusta la página al espacio que de verdad se ve cuando sale el teclado del celular.

export function seguirPantalla(alCambiar) {
  const raiz = document.documentElement;
  const vv = window.visualViewport;
  const medir = () => {
    const alto = vv ? vv.height : window.innerHeight;
    if (vv && vv.scale > 1.05) return; // con zoom de dedos no se toca nada
    raiz.style.setProperty('--alto', `${alto}px`);
    raiz.style.setProperty('--arriba', `${vv ? vv.offsetTop : 0}px`);
    raiz.classList.toggle('compacto', alto < 560);
    alCambiar();
  };
  vv?.addEventListener('resize', medir);
  vv?.addEventListener('scroll', medir);
  window.addEventListener('resize', medir);
  medir();
}

// Arrastrar con el dedo o el ratón, o tocar sin mover.
// El toque se atiende al soltar: después de un arrastre, el navegador a veces no manda el clic siguiente.

/** alTocar(), alMover({ dx, dy }), alSoltar({ dx, dy, vx, vy, x, y }), alCancelar(). Devuelve la función que lo apaga. */
export function arrastrar(el, { puede = () => true, sujetar = false, alTocar, alEmpezar, alMover, alSoltar, alCancelar }) {
  const fin = new AbortController(), { signal } = fin;
  let g = null;
  el.addEventListener('pointerdown', (e) => {
    if (e.button || g || !puede() || e.target.closest('a')) return;
    // Si el elemento se está acomodando, el toque sigue siendo suyo aunque se mueva bajo el dedo
    if (sujetar) el.setPointerCapture(e.pointerId);
    g = { id: e.pointerId, x: e.clientX, y: e.clientY, movio: false, rastro: [[e.timeStamp, e.clientX, e.clientY]] };
  }, { signal });
  // Se escucha en la ventana: soltar fuera del elemento también termina el gesto
  window.addEventListener('pointermove', (e) => {
    if (e.pointerId !== g?.id) return;
    const dx = e.clientX - g.x, dy = e.clientY - g.y;
    if (!g.movio) {
      if (Math.hypot(dx, dy) < 7) return;
      g.movio = true;
      el.setPointerCapture(e.pointerId);
      alEmpezar?.();
    }
    g.rastro.push([e.timeStamp, e.clientX, e.clientY]);
    while (g.rastro.length > 2 && e.timeStamp - g.rastro[0][0] > 90) g.rastro.shift();
    alMover({ dx, dy });
  }, { signal });
  const soltar = (e, cancelado) => {
    if (e.pointerId !== g?.id) return;
    const { movio, x, y, rastro } = g;
    g = null;
    if (!movio && cancelado) return;
    // El clic que sigue al gesto no cuenta: ya se atendió
    const tragar = (c) => { c.stopPropagation(); c.preventDefault(); };
    el.addEventListener('click', tragar, { capture: true, once: true });
    setTimeout(() => el.removeEventListener('click', tragar, true), 300);
    if (!movio) return alTocar();
    if (cancelado) return alCancelar();
    const [t0, x0, y0] = rastro[0], dt = e.timeStamp - t0, rapidez = (d) => (dt > 0 && dt < 250 ? d / dt : 0);
    alSoltar({ dx: e.clientX - x, dy: e.clientY - y, vx: rapidez(e.clientX - x0), vy: rapidez(e.clientY - y0), x: e.clientX, y: e.clientY });
  };
  window.addEventListener('pointerup', (e) => soltar(e, false), { signal });
  window.addEventListener('pointercancel', (e) => soltar(e, true), { signal });
  return () => fin.abort();
}

import { h } from './dom.js';
import { aparecer } from './movimiento.js';

/** Un aviso breve arriba. No detiene nada ni tapa los toques. */
export function avisoFlotante(texto, icono = 'acierto') {
  document.querySelector('.flotante')?.remove();
  const el = h('p.flotante.nuevo', { role: 'status', icono }, texto);
  document.body.append(el);
  aparecer(el);
  setTimeout(() => el.remove(), 5000);
}

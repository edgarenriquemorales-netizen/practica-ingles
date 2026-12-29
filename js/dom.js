import { ICONOS } from './iconos.js';

/** h('p.clase', { onclick, icono }, hijos…). El texto siempre entra como texto, nunca como HTML. */
export function h(etiqueta, props = {}, ...hijos) {
  const [nombre, ...clases] = etiqueta.split('.');
  const el = document.createElement(nombre);
  if (clases.length) el.className = clases.join(' ');
  for (const [k, v] of Object.entries(props ?? {})) {
    if (v === null || v === undefined || v === false) continue;
    if (k === 'icono') el.insertAdjacentHTML('afterbegin', ICONOS[v]);
    else if (k === 'style') el.style.cssText = v;
    else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k in el && !k.startsWith('aria')) el[k] = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  el.append(...hijos.flat().filter((x) => x !== null && x !== undefined && x !== false));
  return el;
}

export const plural = (k, uno, varios) => `${k} ${k === 1 ? uno : varios}`;

export function avisar(el, texto, tipo = '') {
  el.className = `estado ${tipo}`;
  el.innerHTML = ICONOS[tipo] ?? '';
  el.append(texto);
}

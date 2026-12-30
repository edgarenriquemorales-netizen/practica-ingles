import { h } from './dom.js';

/** El dibujo de una palabra: su emoji, o una foto libre con su crédito. siNoHay() si no se encontró. */
export function figura(p, imagenDe, siNoHay) {
  const caja = h('span.figura');
  if (p.emoji) { caja.append(h('span.emoji', { 'aria-hidden': 'true' }, p.emoji)); return caja; }
  imagenDe(p).then((i) => {
    if (!i) return siNoHay?.();
    const img = h('img', { src: i.url, alt: '', referrerPolicy: 'no-referrer', onerror: () => { caja.replaceChildren(); siNoHay?.(); } });
    caja.append(img, h('small', {}, 'Foto: ', i.enlace ? h('a', { href: i.enlace, target: '_blank', rel: 'noopener', onclick: (e) => e.stopPropagation() }, i.autor) : i.autor, `, ${[i.licencia, i.sitio].filter(Boolean).join(', ')}`));
  });
  return caja;
}

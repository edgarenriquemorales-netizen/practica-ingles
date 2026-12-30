// Dibuja una frase del dictado como casillas y la mantiene al día.

const PALOMA = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 12.5l4 4 8-9"/></svg>';

export function crearCasilla(letra = '') {
  const el = document.createElement('span');
  el.className = 'casilla';
  if (letra) el.append(Object.assign(document.createElement('b'), { textContent: letra }));
  return el;
}

export function crearSigno(texto) {
  return Object.assign(document.createElement('span'), { className: 'signo', textContent: texto });
}

export class VistaFrase {
  constructor(dictado) {
    this.d = dictado;
    this.casillas = [];
    this.el = document.createElement('div');
    this.el.className = 'frase';
    this.palabras = dictado.palabras.map((p) => {
      const el = document.createElement('span');
      el.className = 'palabra';
      el.setAttribute('aria-hidden', 'true'); // el campo de texto describe la posición
      if (p.dada) {
        el.classList.add('dada');
        el.textContent = p.texto;
      } else {
        for (const pieza of p.piezas) {
          const hijo = pieza.tipo === 'casilla' ? crearCasilla() : crearSigno(pieza.texto);
          if (pieza.tipo === 'casilla') {
            hijo.dataset.i = pieza.i;
            this.casillas[pieza.i] = hijo;
          }
          el.append(hijo);
        }
      }
      this.el.append(el);
      return el;
    });
  }

  /** Tamaño de casilla para que la palabra más larga quepa en un renglón. */
  ajustar(ancho, maximo) {
    const largo = Math.max(1, ...this.d.palabras.map((p) => {
      if (p.dada) return p.texto.length * 0.45;
      return p.piezas.reduce((s, x) => s + (x.tipo === 'casilla' ? 1 : 0.42) + 0.11, 0.15);
    }));
    this.el.style.setProperty('--c', `${Math.floor(Math.min(maximo, ancho / largo) * 2) / 2}px`);
  }

  pintar() {
    this.d.casillas.forEach((c, i) => {
      const el = this.casillas[i];
      if (!el) return;
      const antes = el.textContent;
      if (antes !== c.escrita) el.replaceChildren(...(c.escrita ? [Object.assign(document.createElement('b'), { textContent: c.escrita })] : []));
      const lista = this.d.palabras[c.palabra].lista;
      el.classList.toggle('escrita', !!c.escrita);
      el.classList.toggle('mal', c.marca === 'mal');
      el.classList.toggle('revelada', c.revelada);
      el.classList.toggle('bien', lista && !c.revelada);
      el.classList.toggle('activa', i === this.d.cursor && !this.d.completa);
    });
    this.d.palabras.forEach((p, n) => {
      // Una palabra ya escrita se puede tocar para ver qué significa
      const el = this.palabras[n];
      if (p.lista && /\p{L}/u.test(p.texto) && !el.dataset.palabra) {
        el.dataset.palabra = n;
        el.tabIndex = 0;
        el.setAttribute('role', 'button');
        el.setAttribute('aria-label', `Qué significa ${p.texto}`);
        el.removeAttribute('aria-hidden');
      }
      if (p.lista && !p.dada && p.casillas.length && !this.palabras[n].querySelector('.paloma')) {
        this.palabras[n].append(Object.assign(document.createElement('span'), { className: 'paloma', innerHTML: PALOMA }));
      }
    });
  }

  /** La casilla corregible más cercana a un punto de la pantalla. */
  cercana(x, y) {
    let mejor = -1, min = Infinity;
    this.casillas.forEach((el, i) => {
      if (this.d.casillas[i].fija) return;
      const r = el.getBoundingClientRect();
      const dx = Math.max(r.left - x, 0, x - r.right), dy = Math.max(r.top - y, 0, y - r.bottom);
      const dist = dx * dx + dy * dy * 4;
      if (dist < min) [mejor, min] = [i, dist];
    });
    return mejor;
  }
}

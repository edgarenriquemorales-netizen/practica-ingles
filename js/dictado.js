// Lógica del dictado, sin nada visual: separa la frase, recibe letras, califica y revela.

const ES_LETRA = /[\p{L}\p{N}]/u;

/** Separa una frase en palabras hechas de casillas (letras y dígitos) y signos fijos. */
export function separar(frase) {
  return frase
    .normalize('NFC')
    .replace(/\s*(—|–|--)\s*/g, '$1 ') // después de un guion largo sí se puede cambiar de línea
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((texto) => ({
      texto,
      piezas: [...texto].map((c) => ({ tipo: ES_LETRA.test(c) ? 'casilla' : 'signo', texto: c })),
    }));
}

const simple = (c) => c.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

/** Compara sin importar mayúsculas ni acentos (café = cafe). */
export const coincide = (a, b) => simple(a) === simple(b);

export class Dictado {
  /** tapadas: índices de las palabras que se escriben. null = todas. */
  constructor(frase, { tapadas = null, azar = Math.random } = {}) {
    this.azar = azar;
    this.fallos = 0;
    this.casillas = [];
    this.palabras = separar(frase).map((p, n) => {
      const casillas = [];
      const dada = tapadas !== null && !tapadas.includes(n);
      for (const pieza of p.piezas) {
        if (pieza.tipo !== 'casilla') continue;
        pieza.i = this.casillas.length;
        casillas.push(pieza.i);
        this.casillas.push({
          palabra: n,
          esperada: pieza.texto,
          escrita: dada ? pieza.texto : '',
          fija: dada,
          revelada: false,
          marca: '', // '', 'bien' o 'mal' desde la última revisión
        });
      }
      return { ...p, casillas, dada, lista: dada || casillas.length === 0, fallos: 0, reveladas: 0 };
    });
    this.cursor = Math.max(0, this.casillas.findIndex((c) => !c.fija));
    this.alFinal = false;
    this.ultima = null; // casilla recién escrita: Borrar vuelve a ella
    this.tapadas = tapadas;
    this.frase = frase;
  }

  /** Lo necesario para seguir después donde se quedó. */
  exportar() {
    return {
      frase: this.frase, tapadas: this.tapadas, fallos: this.fallos, cursor: this.cursor, alFinal: this.alFinal,
      casillas: this.casillas.map((c) => [c.escrita, c.fija ? 1 : 0, c.revelada ? 1 : 0, c.marca]),
      palabras: this.palabras.map((p) => [p.lista ? 1 : 0, p.fallos, p.reveladas]),
    };
  }

  /** Devuelve null si la frase cambió desde que se guardó. */
  static restaurar(dato, frase) {
    if (!dato || dato.frase !== frase) return null;
    const d = new Dictado(frase, { tapadas: dato.tapadas });
    if (d.casillas.length !== dato.casillas.length) return null;
    dato.casillas.forEach(([escrita, fija, revelada, marca], i) => Object.assign(d.casillas[i], { escrita, fija: !!fija, revelada: !!revelada, marca }));
    dato.palabras.forEach(([lista, fallos, reveladas], i) => Object.assign(d.palabras[i], { lista: !!lista, fallos, reveladas }));
    return Object.assign(d, { fallos: dato.fallos, cursor: dato.cursor, alFinal: dato.alFinal });
  }

  /** Palabras en las que hubo fallos o letras reveladas. */
  get falladas() {
    return this.palabras.filter((p) => p.fallos || p.reveladas).map((p) => ({ palabra: p.texto, veces: p.fallos + p.reveladas }));
  }

  get completa() {
    return this.palabras.every((p) => p.lista);
  }

  #pendiente = (i) => !this.casillas[i].fija && this.casillas[i].marca !== 'bien';

  #buscar(desde, paso, cumple) {
    for (let i = desde + paso; i >= 0 && i < this.casillas.length; i += paso) if (cumple(i)) return i;
    return -1;
  }

  escribir(letra) {
    const c = this.casillas[this.cursor];
    if (!ES_LETRA.test(letra) || this.completa || this.alFinal || !c || c.fija) return -1;
    const escrita = this.cursor;
    c.escrita = letra;
    c.marca = '';
    this.ultima = escrita;
    let sig = this.#buscar(escrita, 1, this.#pendiente);
    if (sig < 0) sig = this.casillas.findIndex((x, i) => this.#pendiente(i) && !x.escrita);
    if (sig < 0) this.alFinal = true;
    else this.cursor = sig;
    return escrita;
  }

  borrar() {
    if (this.completa) return -1;
    let i = this.cursor;
    if (this.ultima !== null) i = this.ultima;
    else if (!this.casillas[i].escrita) i = this.#buscar(i, -1, this.#pendiente);
    this.ultima = null;
    if (i < 0) return -1;
    this.casillas[i].escrita = '';
    this.casillas[i].marca = '';
    this.cursor = i;
    this.alFinal = false;
    return i;
  }

  /** Espacio salta a la palabra siguiente, salvo que ya estemos al principio de una. */
  espacio() {
    const actual = this.casillas[this.cursor];
    if (!actual || this.alFinal) return;
    const antes = this.palabras[actual.palabra].casillas.filter((i) => i < this.cursor && !this.casillas[i].fija);
    if (antes.length === 0) return;
    const i = this.#buscar(this.cursor, 1, (j) => this.#pendiente(j) && this.casillas[j].palabra !== actual.palabra);
    if (i >= 0) this.irA(i);
  }

  mover(paso) {
    const i = this.#buscar(this.cursor, paso, (j) => !this.casillas[j].fija);
    if (i >= 0) this.irA(i);
  }

  irA(i) {
    if (!this.casillas[i] || this.casillas[i].fija) return false;
    this.cursor = i;
    this.alFinal = false;
    this.ultima = null;
    return true;
  }

  #cerrarSiEstaBien(p) {
    if (p.lista || !p.casillas.every((i) => coincide(this.casillas[i].escrita, this.casillas[i].esperada))) return false;
    p.lista = true;
    for (const i of p.casillas) {
      const c = this.casillas[i];
      Object.assign(c, { fija: true, marca: '', escrita: c.esperada });
    }
    return true;
  }

  /** Califica. A partir del segundo fallo revela una letra. contar=false no suma fallos. */
  comprobar({ contar = true } = {}) {
    if (this.completa) return { tipo: 'completa', nuevas: [], malas: [], faltan: 0, revelada: -1 };
    if (!this.casillas.some((c) => !c.fija && c.escrita)) {
      const intacta = this.fallos === 0;
      if (intacta) return { tipo: 'vacia', nuevas: [], malas: [], faltan: 0, revelada: -1 };
    }
    const nuevas = [];
    this.palabras.forEach((p, n) => {
      if (p.lista) return;
      if (this.#cerrarSiEstaBien(p)) return nuevas.push(n);
      if (contar) p.fallos++;
      for (const i of p.casillas) {
        const c = this.casillas[i];
        if (!c.fija) c.marca = !c.escrita ? '' : coincide(c.escrita, c.esperada) ? 'bien' : 'mal';
      }
    });
    let revelada = -1;
    if (!this.completa && contar && ++this.fallos >= 2) revelada = this.revelar(nuevas);
    const malas = this.casillas.flatMap((c, i) => (c.marca === 'mal' ? [i] : []));
    const faltan = this.casillas.filter((c) => !c.escrita).length;
    this.#alPrimero();
    return { tipo: this.completa ? 'completa' : 'fallo', nuevas, malas, faltan, revelada };
  }

  #alPrimero() {
    const i = this.casillas.findIndex((c, j) => this.#pendiente(j));
    if (i >= 0) this.irA(i);
  }

  /** Revela al azar una letra que falta o está mal. Devuelve su casilla, o -1. */
  revelar(nuevas = []) {
    const faltan = this.casillas.flatMap((c, i) => (!c.fija && !coincide(c.escrita || ' ', c.esperada) ? [i] : []));
    if (!faltan.length) return -1;
    const i = faltan[Math.floor(this.azar() * faltan.length)];
    const c = this.casillas[i];
    const p = this.palabras[c.palabra];
    Object.assign(c, { escrita: c.esperada, fija: true, revelada: true, marca: '' });
    p.reveladas++;
    if (this.#cerrarSiEstaBien(p)) nuevas.push(c.palabra);
    if (this.casillas[this.cursor].fija) this.#alPrimero();
    return i;
  }

  /** Escribe la palabra donde está el cursor y pasa a la siguiente. Cuenta como fallada. */
  saltar() {
    const n = this.casillas[this.cursor]?.palabra;
    const p = this.palabras[n];
    if (this.completa || !p || p.lista) return null;
    const puestas = p.casillas.filter((i) => !this.casillas[i].fija && !coincide(this.casillas[i].escrita || ' ', this.casillas[i].esperada));
    for (const i of p.casillas) Object.assign(this.casillas[i], { escrita: this.casillas[i].esperada, fija: true, marca: '' });
    for (const i of puestas) this.casillas[i].revelada = true;
    p.fallos++;
    p.lista = true;
    const sigue = (i) => this.#pendiente(i) && !this.casillas[i].escrita;
    let i = this.#buscar(this.cursor, 1, sigue);
    if (i < 0) i = this.casillas.findIndex((_, j) => sigue(j));
    if (i >= 0) this.irA(i);
    else this.#alPrimero();
    return { palabra: n, puestas };
  }

  /** Palabras que salieron bien a la primera, sin letras reveladas. */
  get aLaPrimera() {
    const mias = this.palabras.filter((p) => !p.dada && p.casillas.length);
    return { bien: mias.filter((p) => p.lista && !p.fallos && !p.reveladas).length, total: mias.length };
  }
}

/** Elige qué palabras tapar: cerca del 40 %, de preferencia largas y sin tapar dos seguidas. */
export function elegirTapadas(frase, azar = Math.random) {
  const palabras = separar(frase).map((p, i) => ({ i, letras: p.piezas.filter((x) => x.tipo === 'casilla').length })).filter((p) => p.letras);
  const cuantas = Math.max(1, Math.round(palabras.length * 0.4));
  const orden = palabras.map((p) => ({ ...p, peso: Math.min(p.letras, 6) + azar() * 4 })).sort((a, b) => b.peso - a.peso);
  const elegidas = [];
  for (const p of orden) if (elegidas.length < cuantas && !elegidas.some((i) => Math.abs(i - p.i) === 1)) elegidas.push(p.i);
  return elegidas.sort((a, b) => a - b);
}

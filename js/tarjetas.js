// Lógica de las tarjetas, sin nada visual: escalones, grupos, niveles, huecos y letras revueltas.

export const ESCALONES = 5;
export const MAX_GRUPO = 10;
export const NIVELES = ['A1', 'A2', 'B1', 'B2', 'C1'];

/** El día según mi reloj, no el de Londres: «2026-12-30». */
export const elDia = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const diasEntre = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5);

/** Lo que sé de una palabra. subio: último día en que subió; visto: último día en que la practiqué. */
export const nueva = (palabra) => ({ palabra, escalon: 0, subio: '', visto: '', fallos: 0, ultimaMal: false });

/** Acertar sube un escalón, pero solo uno por día. */
export function acertar(p, hoy) {
  const sube = p.escalon < ESCALONES && p.subio !== hoy;
  return { ...p, escalon: p.escalon + (sube ? 1 : 0), subio: sube ? hoy : p.subio, visto: hoy, ultimaMal: false };
}
export const fallar = (p, hoy) => ({ ...p, escalon: Math.max(0, p.escalon - 1), visto: hoy, fallos: p.fallos + 1, ultimaMal: true });
/** «Ya conocida». */
export const dominar = (p, hoy) => ({ ...p, escalon: ESCALONES, visto: hoy, ultimaMal: false });
export const completada = (p) => (p?.escalon ?? 0) >= ESCALONES;

export function revolver(lista, azar = Math.random) {
  const r = [...lista];
  for (let i = r.length - 1; i > 0; i--) {
    const j = Math.floor(azar() * (i + 1));
    [r[i], r[j]] = [r[j], r[i]];
  }
  return r;
}

/** Cuántas tocan hoy: las que empecé, no he completado y no he visto hoy. */
export const pendientes = (palabras, progreso, hoy) => palabras.filter((p) => { const x = progreso.get(p.en); return x?.visto && x.visto !== hoy && !completada(x); });

/**
 * Elige el grupo siguiente. Primero lo que ya empecé: lo que fallé y lo que llevo más días sin ver sale antes.
 * Deja lugar para palabras nuevas, y si hoy ya vi todo lo repite.
 */
export function elegirGrupo(palabras, progreso, hoy, { max = MAX_GRUPO, repasos = 6, azar = Math.random } = {}) {
  const de = (p) => progreso.get(p.en) ?? nueva(p.en);
  const vivas = palabras.filter((p) => !completada(de(p)));
  const urgencia = (p) => { const x = de(p); return diasEntre(x.visto, hoy) + (x.ultimaMal ? 3 : 0) + (ESCALONES - x.escalon) * 0.5 + azar() * 0.4; };
  const porUrgencia = (l) => l.map((p) => [p, urgencia(p)]).sort((a, b) => b[1] - a[1]).map(([p]) => p);
  const tocan = porUrgencia(pendientes(vivas, progreso, hoy));
  const sinVer = vivas.filter((p) => !de(p).visto);
  const deHoy = porUrgencia(vivas.filter((p) => de(p).visto === hoy));
  const grupo = tocan.splice(0, repasos);
  for (const fuente of [sinVer, tocan, deHoy]) grupo.push(...fuente.splice(0, max - grupo.length));
  return revolver(grupo, azar);
}

/** Cada nivel se abre al completar el anterior. */
export function estadoDeNiveles(lista, progreso) {
  let abierto = true;
  return NIVELES.map((nivel) => {
    const palabras = lista.filter((p) => p.nivel === nivel);
    const listas = palabras.filter((p) => completada(progreso.get(p.en))).length;
    const e = { nivel, palabras, listas, abierto, completo: palabras.length > 0 && listas === palabras.length };
    abierto &&= e.completo;
    return e;
  });
}

const escapar = (t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
/** Parte la frase donde va la palabra. Con «cold» y «colder», la terminación se queda en la frase. */
export function hueco(frase, palabra) {
  if (!frase) return null;
  const f = frase.replace(/[’‘]/g, "'");
  const patron = escapar(palabra).replace(/\s+/g, '\\s+');
  const m = f.match(new RegExp(`(?<![\\p{L}\\p{N}'])${patron}(?![\\p{L}\\p{N}])`, 'iu')) ?? f.match(new RegExp(`(?<![\\p{L}\\p{N}'])${patron}(?=\\p{L}{1,3}(?!\\p{L}))`, 'iu'));
  if (!m || m[0].length === f.trim().replace(/[^\p{L}\p{N}]+$/u, '').length) return null; // una palabra sola no es frase
  return { antes: frase.slice(0, m.index), palabra: frase.slice(m.index, m.index + m[0].length), despues: frase.slice(m.index + m[0].length) };
}

/** La palabra correcta y hasta tres más del mismo grupo. */
export function opciones(correcta, grupo, { cuantas = 4, azar = Math.random } = {}) {
  const otras = [...new Set(grupo.filter((p) => p.en !== correcta.en && p.es !== correcta.es).map((p) => p.en))];
  return revolver([correcta.en, ...revolver(otras, azar).slice(0, cuantas - 1)], azar);
}

/** Letras revueltas: { lugares: letra correcta de cada lugar, fichas: letras en desorden, puestas: ficha en cada lugar }. */
export class Letras {
  constructor(palabra, { azar = Math.random } = {}) {
    this.azar = azar;
    this.lugares = [...palabra.normalize('NFC')].filter((c) => /[\p{L}\p{N}]/u.test(c)).map((c) => c.toLowerCase());
    let f = this.lugares;
    for (let k = 0; k < 12 && f.join('') === this.lugares.join(''); k++) f = revolver(this.lugares, azar);
    this.fichas = f;
    this.puestas = this.lugares.map(() => null);
    this.fijas = this.lugares.map(() => false);
    this.fallos = 0;
  }

  get llena() { return this.puestas.every((x) => x !== null); }
  get completa() { return this.llena && this.puestas.every((x, i) => this.fichas[x] === this.lugares[i]); }
  get sueltas() { return this.fichas.map((_, i) => i).filter((i) => !this.puestas.includes(i)); }

  /** Pone una ficha en un lugar (o en el primero vacío). La que estaba ahí hace sitio. */
  poner(ficha, lugar = this.puestas.indexOf(null)) {
    const antes = this.puestas.indexOf(ficha);
    if (lugar < 0 || this.fijas[lugar] || (antes >= 0 && this.fijas[antes]) || antes === lugar) return false;
    if (antes >= 0) this.puestas[antes] = null;
    const estaba = this.puestas[lugar];
    this.puestas[lugar] = ficha;
    if (estaba === null) return true;
    if (antes >= 0) this.puestas[antes] = estaba; // venía de otro lugar: se cambian
    else {
      const libre = (paso) => { for (let i = lugar + paso; i >= 0 && i < this.puestas.length; i += paso) if (this.puestas[i] === null) return i; return -1; };
      const paso = libre(1) >= 0 ? 1 : -1, hasta = libre(paso);
      if (hasta >= 0) {
        // Se recorren hasta el hueco más cercano, saltando las fijas
        let mano = estaba;
        for (let i = lugar + paso; mano !== null; i += paso) if (!this.fijas[i]) [mano, this.puestas[i]] = [this.puestas[i], mano];
      }
    }
    return true;
  }

  quitar(ficha) {
    const i = this.puestas.indexOf(ficha);
    if (i < 0 || this.fijas[i]) return false;
    this.puestas[i] = null;
    return true;
  }

  escribir(letra) {
    const f = this.sueltas.find((i) => this.fichas[i] === letra.toLowerCase());
    return f !== undefined && this.poner(f) ? f : -1;
  }

  borrar() {
    const i = this.puestas.findLastIndex((x, k) => x !== null && !this.fijas[k]);
    if (i < 0) return -1;
    const f = this.puestas[i];
    this.puestas[i] = null;
    return f;
  }

  /** Con todas puestas: fija las correctas, devuelve los lugares malos y, desde el segundo fallo, acomoda una letra. */
  comprobar() {
    const malas = this.puestas.flatMap((x, i) => (this.fichas[x] !== this.lugares[i] ? [i] : []));
    if (!malas.length) return { malas, dada: -1 };
    this.fallos++;
    const dada = this.fallos >= 2 ? this.dar(malas[Math.floor(this.azar() * malas.length)]) : -1;
    return { malas, dada };
  }

  /** Acomoda la letra correcta en un lugar y la fija. */
  dar(lugar) {
    const f = this.fichas.findIndex((c, i) => { const p = this.puestas.indexOf(i); return c === this.lugares[lugar] && !(p >= 0 && (this.fijas[p] || this.lugares[p] === c)); });
    const buena = f >= 0 ? f : this.puestas[lugar];
    this.poner(buena, lugar);
    this.fijas[lugar] = true;
    return lugar;
  }

  resolver() { this.lugares.forEach((_, i) => { if (this.fichas[this.puestas[i]] !== this.lugares[i]) this.dar(i); this.fijas[i] = true; }); }
}

/** Cierra un grupo: una palabra acierta si no falló en ninguna de las tres actividades. */
export function cerrarGrupo(grupo, progreso, hoy) {
  return grupo.palabras.filter((p) => !grupo.dominadas.includes(p.en)).map((p) => {
    const antes = progreso.get(p.en) ?? nueva(p.en);
    const despues = grupo.fallos.includes(p.en) ? fallar(antes, hoy) : acertar(antes, hoy);
    return { palabra: p, antes, despues };
  });
}

/** La palabra que entra al grupo cuando una sale por conocida. undefined si no queda ninguna. */
export function reemplazo(palabras, grupo, progreso, hoy, azar = Math.random) {
  const dentro = new Set(grupo.palabras.map((p) => p.en));
  return elegirGrupo(palabras.filter((p) => p.es && !dentro.has(p.en)), progreso, hoy, { max: 1, repasos: 1, azar })[0];
}

/** El grupo sin esas palabras, o null si se queda vacío. */
export function sinPalabras(grupo, fuera) {
  const g = { ...grupo, palabras: grupo.palabras.filter((p) => !fuera.has(p.en)), cola: grupo.cola.filter((en) => !fuera.has(en)), fallos: grupo.fallos.filter((en) => !fuera.has(en)) };
  g.total = Math.max(g.cola.length, (grupo.total ?? grupo.palabras.length) - (grupo.cola.length - g.cola.length));
  return g.palabras.some((p) => !g.dominadas.includes(p.en)) ? g : null;
}

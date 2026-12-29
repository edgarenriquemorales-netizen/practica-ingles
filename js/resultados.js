// Cuentas del final: porcentaje, palabras falladas y velocidad.

/** ficha de una frase: { bien, total, falladas: [{ palabra, veces }], segundos } */
export const ANIMALES = [
  { clave: 'tortuga', nombre: 'Tortuga', emoji: '🐢', hasta: Infinity },
  { clave: 'pato', nombre: 'Pato', emoji: '🦆', hasta: 4.2 },
  { clave: 'conejo', nombre: 'Conejo', emoji: '🐇', hasta: 2.7 },
  { clave: 'caballo', nombre: 'Caballo', emoji: '🐎', hasta: 1.7 },
  { clave: 'guepardo', nombre: 'Guepardo', emoji: '🐆', hasta: 1 },
];

/** El tiempo se compara con lo que toma oír la frase (4 s) y escribir cada palabra (1 s). */
export function velocidad(fichas) {
  if (!fichas.length) return { animal: ANIMALES[0], porFrase: 0, avance: 0 };
  const suma = (f) => fichas.reduce((s, x) => s + f(x), 0);
  const razon = suma((x) => x.segundos) / suma((x) => 4 + x.total);
  const animal = ANIMALES.findLast((a) => razon <= a.hasta);
  // 0 = salida, 1 = meta. Cada animal ocupa un quinto de la pista.
  const k = ANIMALES.indexOf(animal);
  const lento = k === 0 ? 7 : ANIMALES[k].hasta, rapido = ANIMALES[k + 1]?.hasta ?? 0.4;
  const dentro = Math.min(1, Math.max(0, (lento - razon) / (lento - rapido)));
  return { animal, porFrase: suma((x) => x.segundos) / fichas.length, avance: (k + dentro) / ANIMALES.length };
}

export function porcentaje(fichas) {
  const total = fichas.reduce((s, x) => s + x.total, 0);
  return total ? Math.round((fichas.reduce((s, x) => s + x.bien, 0) / total) * 100) : 0;
}

/** Quita los signos de los extremos: «"Don't,» → don't. */
export const palabraLimpia = (t) => t.toLowerCase().replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '');

export function masFalladas(fichas, cuantas = 10) {
  const mapa = new Map();
  fichas.forEach((f, frase) => f.falladas.forEach(({ palabra, veces }) => {
    const p = palabraLimpia(palabra);
    if (!/\p{L}/u.test(p)) return; // los números no van a las tarjetas
    const x = mapa.get(p) ?? { palabra: p, veces: 0, frase };
    x.veces += veces;
    mapa.set(p, x);
  }));
  return [...mapa.values()].sort((a, b) => b.veces - a.veces).slice(0, cuantas);
}

/** Acepta links normales, cortos, de Shorts y de la app. */
export function idDeYouTube(link) {
  const t = link.trim();
  if (/^[\w-]{11}$/.test(t)) return t;
  return t.match(/(?:youtu\.be\/|youtube(?:-nocookie)?\.com\/(?:watch\?(?:[^#]*&)?v=|shorts\/|embed\/|live\/))([\w-]{11})(?![\w-])/)?.[1] ?? null;
}

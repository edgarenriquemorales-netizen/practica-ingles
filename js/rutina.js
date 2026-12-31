// Lógica de la rutina, sin nada visual: minutos por parte, racha, semana y examen de práctica.

export const PARTES = ['tarjetas', 'video', 'lectura'];
/** Minutos de cada parte según el modo. Son una guía: el día cuenta al juntar el total, en la parte que sea. */
export const REPARTO = {
  15: { tarjetas: 5, video: 5, lectura: 5 },
  30: { tarjetas: 8, video: 12, lectura: 10 },
  60: { tarjetas: 15, video: 25, lectura: 20 },
};
export const CADA_EXAMEN = 14;

const aFecha = (dia) => new Date(`${dia}T12:00:00Z`);
export const masDias = (dia, n) => new Date(aFecha(dia).getTime() + n * 864e5).toISOString().slice(0, 10);
export const diasEntre = (a, b) => Math.round((aFecha(b) - aFecha(a)) / 864e5);

/** segundos: lo que practiqué aquí; marcadas: las partes que hice por fuera y di por hechas. */
export const nuevoDia = (dia) => ({ dia, tarjetas: 0, video: 0, lectura: 0, marcadas: [], hecho: false });

export function minutos(d, parte, modo) {
  const van = Math.floor((d[parte] ?? 0) / 60);
  return d.marcadas?.includes(parte) ? Math.max(van, REPARTO[modo][parte]) : van;
}
export const total = (d, modo) => PARTES.reduce((s, p) => s + minutos(d, p, modo), 0);
export const parteLista = (d, parte, modo) => minutos(d, parte, modo) >= REPARTO[modo][parte];
/** Un día cumplido sigue cumplido aunque después elija un modo más largo. */
export const revisar = (d, modo) => ({ ...d, hecho: d.hecho || total(d, modo) >= modo });

export const sumar = (d, parte, segundos, modo) => revisar({ ...d, [parte]: (d[parte] ?? 0) + segundos }, modo);
export function marcar(d, parte, si, modo) {
  const marcadas = (d.marcadas ?? []).filter((p) => p !== parte);
  return revisar({ ...d, marcadas: si ? [...marcadas, parte] : marcadas, hecho: si ? d.hecho : false }, modo);
}

/** Días seguidos. Hoy no rompe la racha mientras no termine el día. */
export function racha(dias, hoy) {
  const hechos = new Set(dias.filter((d) => d.hecho).map((d) => d.dia));
  let actual = 0;
  for (let d = hechos.has(hoy) ? hoy : masDias(hoy, -1); hechos.has(d); d = masDias(d, -1)) actual++;
  let mejor = 0, van = 0, previo = '';
  for (const d of [...hechos].sort()) { van = previo && diasEntre(previo, d) === 1 ? van + 1 : 1; mejor = Math.max(mejor, van); previo = d; }
  return { actual, mejor, hoy: hechos.has(hoy), alguna: hechos.size > 0 };
}

const NOMBRES = ['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo'];
export function semana(dias, hoy) {
  const hechos = new Set(dias.filter((d) => d.hecho).map((d) => d.dia));
  const lunes = masDias(hoy, -((aFecha(hoy).getUTCDay() + 6) % 7));
  return NOMBRES.map((nombre, i) => { const dia = masDias(lunes, i); return { dia, nombre, letra: 'LMXJVSD'[i], hecho: hechos.has(dia), hoy: dia === hoy }; });
}

export function mensaje(r) {
  if (r.hoy) return r.actual > 1 && r.actual === r.mejor ? 'Día completo. Es tu racha más larga.' : 'Día completo. Lo demás es extra.';
  if (r.actual) return 'Hoy la racha sigue con cualquier modo.';
  if (r.alguna) return 'Qué bueno verte otra vez. Tus palabras te esperaron; empieza con 15 minutos.';
  return 'Elige cuánto tiempo tienes y empieza por donde quieras.';
}

/** desde: el último examen, o el día en que empecé. */
export function examen(desde, hoy) {
  const proximo = masDias(desde, CADA_EXAMEN);
  return { proximo, toca: proximo <= hoy };
}

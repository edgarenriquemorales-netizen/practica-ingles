import test from 'node:test';
import assert from 'node:assert/strict';
import { REPARTO, PARTES, nuevoDia, sumar, marcar, racha, semana, mensaje, examen, masDias, parteLista } from '../js/rutina.js';
import { leerRespaldo, mezclar } from '../js/respaldo.js';

const hechos = (...ds) => ds.map((dia) => ({ dia, hecho: true }));

test('el reparto suma el modo, y la hora va 15, 25 y 20', () => {
  for (const [modo, r] of Object.entries(REPARTO)) assert.equal(PARTES.reduce((s, p) => s + r[p], 0), Number(modo));
  assert.deepEqual(REPARTO[60], { tarjetas: 15, video: 25, lectura: 20 });
});
test('el día cuenta al juntar los minutos del modo, en la parte que sea', () => {
  let d = sumar(nuevoDia('2026-01-05'), 'video', 14 * 60 + 59, 15);
  assert.equal(d.hecho, false);
  d = sumar(d, 'video', 1, 15);
  assert.equal(d.hecho, true);
  assert.equal(parteLista(d, 'lectura', 15), false);
  assert.equal(sumar(d, 'video', 1, 60).hecho, true, 'subir de modo no quita lo cumplido');
});
test('lo que hago por fuera se marca y se puede deshacer', () => {
  let d = PARTES.reduce((x, p) => marcar(x, p, true, 30), nuevoDia('2026-01-05'));
  assert.equal(d.hecho, true);
  d = marcar(d, 'lectura', false, 30);
  assert.equal(d.hecho, false);
  assert.deepEqual(d.marcadas, ['tarjetas', 'video']);
});
test('la racha cruza meses y no se rompe mientras el día sigue', () => {
  const dias = hechos('2026-02-27', '2026-02-28', '2026-03-01');
  assert.equal(racha(dias, '2026-03-01').actual, 3);
  assert.equal(racha(dias, '2026-03-02').actual, 3);
  assert.deepEqual(racha(dias, '2026-03-03'), { actual: 0, mejor: 3, hoy: false, alguna: true });
  assert.equal(racha([], '2026-03-03').actual, 0);
});
test('perder un día no trae regaños', () => {
  const m = mensaje(racha(hechos('2026-01-01'), '2026-01-09'));
  assert.match(m, /Qué bueno verte/);
  assert.doesNotMatch(m, /perdiste|fallaste|no cumpliste/i);
});
test('la semana empieza en lunes', () => {
  const s = semana(hechos('2026-12-28'), '2026-12-31'); // jueves
  assert.equal(s[0].dia, '2026-12-28');
  assert.equal(s[0].hecho, true);
  assert.equal(s.findIndex((d) => d.hoy), 3);
  assert.equal(semana([], '2027-01-03')[6].hoy, true);
});
test('el examen toca cada dos semanas', () => {
  assert.deepEqual(examen('2026-12-31', '2027-01-13'), { proximo: '2027-01-14', toca: false });
  assert.equal(examen('2026-12-31', '2027-01-14').toca, true);
  assert.equal(masDias('2028-02-28', 1), '2028-02-29');
});
test('el respaldo se revisa antes de usarlo', () => {
  assert.throws(() => leerRespaldo('hola'), /no es un respaldo/);
  assert.throws(() => leerRespaldo('{"app":"otra"}'), /no es un respaldo/);
  assert.throws(() => leerRespaldo('{"app":"dictado","version":9,"datos":{}}'), /más nueva/);
  const r = leerRespaldo(JSON.stringify({ app: 'dictado', version: 1, datos: { progreso: [{ palabra: 'cat' }, { x: 1 }, null], raro: [1], imagenes: [{ palabra: 'a', url: 'https://a.b/c', enlace: 'javascript:alert(1)' }] } }));
  assert.deepEqual(r.datos.progreso, [{ palabra: 'cat' }]);
  assert.deepEqual(r.datos.imagenes, []);
  assert.equal('raro' in r.datos, false);
});
test('al juntar dos navegadores gana lo más reciente', () => {
  assert.equal(mezclar('progreso', { visto: '2026-01-02', escalon: 1 }, { visto: '2026-01-01', escalon: 4 }).escalon, 1);
  assert.equal(mezclar('progreso', { visto: '2026-01-02', escalon: 1 }, { visto: '2026-01-02', escalon: 2 }).escalon, 2);
  assert.deepEqual(mezclar('avances', { fecha: 2, n: 5, mejor: 60 }, { fecha: 1, n: 9, mejor: 90 }), { fecha: 2, n: 5, mejor: 90 });
  const d = mezclar('dias', { dia: 'x', tarjetas: 100, video: 0, lectura: 5, hecho: false }, { dia: 'x', tarjetas: 50, video: 70, lectura: 0, marcadas: ['video'], hecho: true });
  assert.deepEqual([d.tarjetas, d.video, d.lectura, d.hecho, d.marcadas], [100, 70, 5, true, ['video']]);
});

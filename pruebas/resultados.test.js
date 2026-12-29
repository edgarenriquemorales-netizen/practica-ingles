import test from 'node:test';
import assert from 'node:assert/strict';
import { velocidad, porcentaje, masFalladas, idDeYouTube } from '../js/resultados.js';
import { Dictado, elegirTapadas } from '../js/dictado.js';

const ficha = (segundos, extra = {}) => ({ bien: 6, total: 8, falladas: [], segundos, ...extra });

test('el animal depende del tiempo por frase', () => {
  const de = (s) => velocidad([ficha(s), ficha(s)]).animal.clave;
  assert.deepEqual([10, 18, 30, 45, 90].map(de), ['guepardo', 'caballo', 'conejo', 'pato', 'tortuga']);
  const avances = [200, 60, 45, 30, 18, 10, 2].map((s) => velocidad([ficha(s)]).avance);
  assert.deepEqual(avances, [...avances].sort((a, b) => a - b));
  assert.ok(avances.every((a) => a >= 0 && a <= 1));
});

test('porcentaje y palabras más falladas', () => {
  const f = [ficha(1, { falladas: [{ palabra: '"Don\'t,', veces: 1 }, { palabra: '5:30', veces: 4 }] }), ficha(1, { falladas: [{ palabra: "don't", veces: 2 }, { palabra: 'Well-known.', veces: 1 }] })];
  assert.equal(porcentaje(f), 75);
  assert.equal(porcentaje([]), 0);
  assert.deepEqual(masFalladas(f), [{ palabra: "don't", veces: 3, frase: 0 }, { palabra: 'well-known', veces: 1, frase: 1 }]);
});

test('reconoce los links de YouTube', () => {
  const id = 'F-MBW4fLHoI';
  for (const l of [id, `https://www.youtube.com/watch?v=${id}`, `https://m.youtube.com/watch?app=desktop&v=${id}&t=3s`, `https://youtu.be/${id}?si=abc`, `https://youtube.com/shorts/${id}`]) assert.equal(idDeYouTube(l), id, l);
  assert.equal(idDeYouTube('https://vimeo.com/123'), null);
});

test('el dictado se guarda y se restaura igual', () => {
  const d = new Dictado("Don't stop now", { tapadas: [0, 2] });
  for (const c of 'dontnxw') d.escribir(c);
  d.comprobar(); d.comprobar();
  const copia = Dictado.restaurar(JSON.parse(JSON.stringify(d.exportar())), "Don't stop now");
  assert.deepEqual(copia.exportar(), d.exportar());
  assert.deepEqual(d.falladas, [{ palabra: 'now', veces: 3 }]);
  assert.equal(Dictado.restaurar(d.exportar(), 'Otra frase'), null);
});

test('tapa algunas palabras, nunca dos seguidas', () => {
  for (let k = 0; k < 50; k++) {
    const t = elegirTapadas('She told me that the old printer — was never coming back to life.');
    assert.ok(t.length >= 3 && t.length <= 5);
    assert.ok(t.every((x, i) => !i || x - t[i - 1] > 1));
  }
  assert.deepEqual(elegirTapadas('Hello!'), [0]);
});

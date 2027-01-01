import test from 'node:test';
import assert from 'node:assert/strict';
import { leerEjemplo, sirve } from '../js/ejemplo.js';
import { partir } from '../js/traduccion.js';

const s = (id, text, es, mas = {}) => ({ id, text, lang: 'eng', owner: 'ana', translations: [{ lang: 'spa', text: es }], ...mas });

test('el ejemplo trae la palabra exacta y no repite la frase del libro', () => {
  const r = { data: [s(1, 'Tom shrugs his shoulders.', 'x'), s(2, 'He shrugged and left.', 'x'), s(3, 'She just shrugged at me.', 'Ella solo se encogió de hombros.')] };
  assert.deepEqual(leerEjemplo(r, 'shrugged', '“He shrugged, and left!”'), { en: 'She just shrugged at me.', es: 'Ella solo se encogió de hombros.', autor: 'ana', enlace: 'https://tatoeba.org/es/sentences/show/3' });
});
test('sin traducción al español o con una respuesta rara no hay ejemplo', () => {
  assert.equal(leerEjemplo({ data: [s(1, 'He just shrugged again.', '', {})] }, 'shrugged'), null);
  for (const r of [null, {}, { data: 'x' }, { data: [{}] }]) assert.equal(leerEjemplo(r, 'a'), null);
});
test('acepta las traducciones agrupadas', () => {
  assert.equal(leerEjemplo({ data: [s(1, 'He just shrugged again.', '', { translations: [[{ lang: 'spa', text: 'Sí.' }], []] })] }, 'shrugged').es, 'Sí.');
});
test('una frase muy corta o muy larga no sirve', () => {
  assert.ok(!sirve('He shrugged.', 'shrugged'));
  assert.ok(!sirve('word '.repeat(30) + 'shrugged', 'shrugged'));
});
test('una frase larga se parte sin perder palabras', () => {
  const f = 'One two three, four five six; seven eight nine ten eleven twelve thirteen';
  const partes = partir(f, 30);
  assert.ok(partes.length > 1 && partes.every((x) => x.length <= 30));
  assert.equal(partes.join(' '), f);
  assert.deepEqual(partir('Hi there.'), ['Hi there.']);
});

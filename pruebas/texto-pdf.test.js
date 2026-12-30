import test from 'node:test';
import assert from 'node:assert/strict';
import { parrafos, oraciones, trocear } from '../js/texto-pdf.js';

const r = (texto, x, y, ancho = 300, alto = 10) => ({ texto, x, y, ancho, alto });

test('une renglones, separa párrafos y quita el número de página', () => {
  const p = parrafos([
    r('Chapter One', 50, 700, 120, 18),
    r('It was a cold morning and the of-', 50, 660), r('ﬁce was empty. Nobody came', 50, 646), r('that day.', 50, 632, 60),
    r('Then the phone rang and she', 62, 618, 288), r('picked it up.', 50, 604, 80),
    r('12', 200, 40, 10),
  ]);
  assert.deepEqual(p, [
    { texto: 'Chapter One', titulo: true },
    { texto: 'It was a cold morning and the office was empty. Nobody came that day.', titulo: false },
    { texto: 'Then the phone rang and she picked it up.', titulo: false },
  ]);
  assert.deepEqual(parrafos([]), []);
});

test('une palabras partidas en varios pedazos dentro del renglón', () => {
  assert.equal(parrafos([r('W', 50, 100, 9), r('ait', 59.2, 100, 14), r('here', 77, 100, 20)])[0].texto, 'Wait here');
});

test('la frase de cada palabra', () => {
  assert.deepEqual(oraciones('Mr. Smith left. “Why?” she asked. It cost 3.50 dollars!'), ['Mr. Smith left. ', '“Why?” ', 'she asked. ', 'It cost 3.50 dollars!']);
  const t = "I don't know, well-known: 5";
  assert.equal(trocear(t).map((x) => x.texto).join(''), t);
  assert.deepEqual(trocear(t).filter((x) => x.palabra).map((x) => x.texto), ['I', "don't", 'know', 'well-known']);
});

test('quita el número de página aunque el PDF lo escriba primero', () => {
  assert.deepEqual(parrafos([r('7', 200, 20, 8), r('Chapter 1', 50, 500, 80, 18), r('It was cold.', 50, 470)]).map((p) => p.texto), ['Chapter 1', 'It was cold.']);
});

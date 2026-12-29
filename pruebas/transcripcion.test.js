import test from 'node:test';
import assert from 'node:assert/strict';
import { leer, dividir, limpiar, pareceIngles, aReloj } from '../js/transcripcion.js';

test('lee el tiempo en la misma línea o en la anterior', () => {
  const esperado = [{ inicio: 0, texto: 'Hello there.' }, { inicio: 14, texto: 'How are you?' }, { inicio: 3725, texto: 'Fine.' }];
  assert.deepEqual(leer('0:00 Hello there.\n0:14 How are you?\n1:02:05 Fine.'), esperado);
  assert.deepEqual(leer('0:00\nHello there.\n0:14\nHow are\nyou?\n1:02:05\nFine.'), esperado);
  assert.deepEqual(leer('0:00 Hello there. 0:14 How are you? 1:02:05 Fine.'), esperado);
});

test('una hora dicha en el video no se confunde con un tiempo', () => {
  assert.deepEqual(leer('0:02\nLunch is at\n0:05\n5:30 is fine\n0:09\nOkay'), [
    { inicio: 2, texto: 'Lunch is at' }, { inicio: 5, texto: '5:30 is fine' }, { inicio: 9, texto: 'Okay' }]);
});

test('quita el tiempo leído en voz alta, pero no un texto parecido', () => {
  assert.deepEqual(leer('0:14\n14 seconds\nHello\n1:03\n1 minuto y 3 segundos\nBye'), [{ inicio: 14, texto: 'Hello' }, { inicio: 63, texto: 'Bye' }]);
  assert.deepEqual(leer('0:1414 secondsHello\n0:2020 secondsBye'), [{ inicio: 14, texto: 'Hello' }, { inicio: 20, texto: 'Bye' }]);
  assert.equal(leer('0:14\n5 minutes later\n0:20\nBye')[0].texto, '5 minutes later');
});

test('quita marcas y nombres de quien habla', () => {
  assert.equal(limpiar('>> [Music] JANE: It’s  (laughs) me !'), "It's me!");
  assert.equal(leer('0:00\n[Music]\n0:05\nHi').length, 1);
});

test('divide por puntuación y nunca pasa de 13 palabras', () => {
  const f = dividir(leer('0:00 The robot moved slowly. It picked up a red box, and then it\n0:06 stopped in the middle of the floor because the battery was empty again.\n0:12 Nobody noticed.'), { duracion: 15 });
  assert.equal(f[0].texto, 'The robot moved slowly.');
  assert.ok(f.every((x) => x.texto.split(' ').length <= 13), JSON.stringify(f));
  assert.equal(f.map((x) => x.texto).join(' ').split(' ').length, 28);
  assert.ok(f.every((x, i) => x.fin > x.inicio && (!i || x.inicio >= f[i - 1].inicio)));
  assert.ok(f.at(-1).fin <= 15);
});

test('sin puntuación también divide, sin perder palabras', () => {
  const texto = Array.from({ length: 12 }, (_, i) => `0:${String(i * 3).padStart(2, '0')}\nso we went to the old market near station ${i}`).join('\n');
  const f = dividir(leer(texto));
  assert.ok(f.every((x) => { const n = x.texto.split(' ').length; return n <= 13 && n >= 3; }));
  assert.equal(f.flatMap((x) => x.texto.split(' ')).length, 120);
});

test('no corta en abreviaturas y respeta las pausas largas', () => {
  assert.equal(dividir(leer('0:00 Dr. Lee lives in the U.S. with Mr. Park.')).length, 1);
  const f = dividir(leer('0:00 Wait for me\n0:20 I am here now'), { duracion: 24 });
  assert.equal(f.length, 2);
  assert.ok(f[0].fin < 6, 'no espera en silencio hasta la frase siguiente');
});

test('distingue inglés de español', () => {
  assert.ok(pareceIngles('What do you think of this new office? It is not that bad.'));
  assert.ok(!pareceIngles('Creo que esto es lo mejor que he visto en la oficina, pero no me gusta.'));
  assert.equal(aReloj(65.9), '1:05');
});

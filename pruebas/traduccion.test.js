import test from 'node:test';
import assert from 'node:assert/strict';
import { limpiar, leerRespuesta } from '../js/traduccion.js';

test('la palabra se limpia antes de buscarla', () => {
  assert.equal(limpiar('“Don’t,”'), "don't");
});

test('solo se acepta una traducción de verdad', () => {
  const r = (translatedText, responseStatus = 200) => leerRespuesta({ responseData: { translatedText }, responseStatus });
  assert.equal(r('Asiento.'), 'asiento');
  assert.equal(r('Asiento', '200'), 'asiento');
  assert.equal(r('MYMEMORY WARNING: YOU USED ALL AVAILABLE FREE TRANSLATIONS FOR TODAY'), null);
  assert.equal(r('x', 429), null);
  assert.equal(leerRespuesta({}), null);
});

test('una frase conserva mayúsculas y punto final', () => {
  const r = { responseData: { translatedText: '¿Está ocupado, Jim? No.' }, responseStatus: 200 };
  assert.equal(leerRespuesta(r, { frase: true }), '¿Está ocupado, Jim? No.');
});

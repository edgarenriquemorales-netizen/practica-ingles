import test from 'node:test';
import assert from 'node:assert/strict';
import { buscarEnFrase, marcar, elegirOtra } from '../js/contexto.js';
import { leerMarcada } from '../js/traduccion.js';

test('encuentra en la frase traducida el significado que ya conozco', () => {
  assert.equal(buscarEnFrase('asiento', '¿Está ocupado este asiento?'), 'asiento');
  assert.equal(buscarEnFrase('tomar / llevar', 'Siempre lleva un paraguas.'), 'lleva');
  assert.equal(buscarEnFrase('frío', 'El agua está muy fría.'), null, 'mejor preguntar que adivinar con palabras cortas');
  assert.equal(buscarEnFrase('por favor', 'Un café, por favor.'), 'por favor');
  assert.equal(buscarEnFrase('izquierda', 'Se fue de la oficina temprano.'), null);
  assert.equal(buscarEnFrase('él', 'El libro es de él.'), 'él');
  assert.equal(buscarEnFrase(null, 'Hola'), null);
});
test('marca solo la palabra, sin sus signos', () => {
  assert.equal(marcar('He left the office, right?', 1), 'He <b>left</b> the office, right?');
  assert.equal(marcar('He left the office, right?', 4), 'He left the office, <b>right</b>?');
  assert.equal(marcar('"Don\'t go"', 0), '"<b>Don\'t</b> go"');
  assert.equal(marcar('Hi', 5), null);
});
test('lee la palabra marcada de la respuesta', () => {
  const r = (translatedText, responseStatus = 200) => leerMarcada({ responseData: { translatedText }, responseStatus });
  assert.equal(r('Se <b>fue de</b> la oficina pronto.'), 'fue de');
  assert.equal(r('Se &lt;b&gt;Fue&lt;/b&gt; pronto.'), 'fue');
  assert.equal(r('Se fue pronto.'), null);
  assert.equal(r('<b>Se fue de la oficina pronto</b>'), null);
  assert.equal(r('x', 429), null);
});
test('la segunda traducción es otra palabra, no la misma con otra terminación', () => {
  assert.equal(elegirOtra('fue de', ['izquierda']), 'izquierda');
  assert.equal(elegirOtra('lleva', ['llevar', 'tomar']), 'tomar');
  assert.equal(elegirOtra('frío', ['fría', 'resfriado']), 'resfriado');
  assert.equal(elegirOtra('soporto', ['soportar', 'pararse']), 'pararse');
  assert.equal(elegirOtra('oficina', ['oficina']), null);
});

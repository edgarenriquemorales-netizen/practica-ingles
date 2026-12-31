import test from 'node:test';
import assert from 'node:assert/strict';
import { direccion, limpiar, leerRespuesta, leerOtras } from '../js/traduccion.js';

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

test('el correo solo se manda si lo puse', () => {
  assert.equal(new URL(direccion('a & b')).searchParams.get('de'), null);
  const p = new URL(direccion('a & b', 'yo+x@ejemplo.com')).searchParams;
  assert.deepEqual([p.get('q'), p.get('langpair'), p.get('de')], ['a & b', 'en|es', 'yo+x@ejemplo.com']);
});

test('otras traducciones: solo de la misma palabra, sin repetir ni basura', () => {
  const m = (segment, translation, quality = 74, match = 1) => ({ segment, translation, quality, match });
  const r = { responseStatus: 200, responseData: { translatedText: 'Luz' }, matches: [
    m('light', 'Luz.'), m('light', 'Ligero', 70), m('Light', 'claro', 80), m('light', 'ligero'), m('light bulb', 'foco', 90, 0.8),
    m('light', '<b>luz</b>'), m('light', 'una luz que se ve de lejos'), m('light', 'light'), m('light', 'encender (algo)', 60), m('light', 'leve', 50)] };
  assert.deepEqual(leerOtras(r, 'light', 'luz'), ['claro', 'ligero', 'encender']);
  assert.deepEqual(leerOtras({ responseStatus: 429 }, 'light', 'luz'), []);
  assert.deepEqual(leerOtras({ responseStatus: 200 }, 'light', 'luz'), []);
});

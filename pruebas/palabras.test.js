import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const palabras = JSON.parse(readFileSync(new URL('../palabras.json', import.meta.url)));

test('la lista tiene 1,059 palabras completas, sin repetir y en orden de nivel', () => {
  assert.equal(palabras.length, 1059);
  assert.equal(new Set(palabras.map((p) => p.en)).size, 1059);
  for (const p of palabras) for (const k of ['nivel', 'en', 'es', 'emoji', 'frase']) assert.ok(p[k], `${p.en}: falta ${k}`);
  const niveles = palabras.map((p) => p.nivel);
  assert.deepEqual(niveles, [...niveles].sort());
  assert.deepEqual([...new Set(niveles)], ['A1', 'A2', 'B1', 'B2', 'C1']);
});

test('cada frase contiene su palabra, para el ejercicio de completar', () => {
  assert.deepEqual(palabras.filter((p) => !p.frase.toLowerCase().includes(p.en.toLowerCase())).map((p) => p.en), []);
});

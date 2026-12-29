// Un solo campo invisible recibe el teclado, también el del celular.
// Los teclados de Android no avisan qué tecla se pulsó, así que se compara el texto antes y después.

const RELLENO = '••••••••'; // da algo que borrar cuando la casilla está vacía

export function diferencia(antes, ahora) {
  let k = 0;
  while (k < antes.length && k < ahora.length && antes[k] === ahora[k]) k++;
  return { borradas: antes.length - k, texto: ahora.slice(k) };
}

export function conectarEntrada(campo, { escribir, borrar, espacio, tecla }) {
  let antes = RELLENO;
  const reiniciar = () => {
    campo.value = antes = RELLENO;
    campo.setSelectionRange(RELLENO.length, RELLENO.length);
  };

  campo.addEventListener('input', (e) => {
    const { borradas, texto } = diferencia(antes, campo.value);
    antes = campo.value;
    // Si el corrector cambia una palabra entera por otra, no se le hace caso.
    const corrector = borradas > 0 && texto.length > 0 && (borradas > 1 || e.inputType === 'insertReplacementText');
    if (!corrector) {
      for (let i = 0; i < borradas; i++) borrar();
      for (const c of texto) /\s/.test(c) ? espacio() : escribir(c);
    }
    if (!e.isComposing || corrector || campo.value.length < 3) reiniciar();
  });
  campo.addEventListener('compositionend', reiniciar);
  campo.addEventListener('focus', reiniciar);
  campo.addEventListener('keydown', (e) => {
    if (e.isComposing && e.key !== 'Enter') return;
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (tecla(e.key)) e.preventDefault();
  });
  return { reiniciar };
}

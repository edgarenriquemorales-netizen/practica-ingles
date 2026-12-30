const svg = (d) => `<svg class="icono" viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;

export const ICONOS = {
  acierto: svg('<path d="M4 13l5 5L20 6"/>'),
  error: svg('<path d="M6 6l12 12M18 6L6 18"/>'),
  aviso: svg('<path d="M12 4v10M12 19v.1"/>'),
  luna: svg('<path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5z"/>'),
  sol: svg('<circle cx="12" cy="12" r="4.5"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.4 1.4M17.6 17.6L19 19M5 19l1.4-1.4M17.6 6.4L19 5"/>'),
  atras: svg('<path d="M15 5l-7 7 7 7"/>'),
  mas: svg('<path d="M12 5v14M5 12h14"/>'),
  repetir: svg('<path d="M4 12a8 8 0 1 0 2.6-5.9M4 4v4.5h4.5"/>'),
  lento: svg('<path d="M4.5 15a6.5 6.5 0 0 1 13 0zM17.5 13.5c.4-2 1-3 2.3-3s1.7 1.2 1.2 2.5S19 15 17.5 15M7 15v3M15 15v3"/>'),
  traducir: svg('<path d="M3 6h10M8 3.5V6M11 6c-.8 4-3.6 7-7.5 8.5M5.5 9c1.2 2.5 3.5 4.5 6 5.5M12 20.5l4.5-10.5L21 20.5M13.5 17h6"/>'),
  saltar: svg('<path d="M5 5l9 7-9 7zM19 5v14"/>'),
  voltear: svg('<path d="M4 9a8.5 8.5 0 0 1 15-2M20 15a8.5 8.5 0 0 1-15 2M19.5 3v4.5H15M4.5 21v-4.5H9"/>'),
  candado: svg('<path d="M6 11h12v9H6zM8.5 11V8a3.5 3.5 0 0 1 7 0v3"/>'),
  borrar: svg('<path d="M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13"/>'),
  sube: svg('<path d="M12 20V5M6 11l6-6 6 6"/>'),
  baja: svg('<path d="M12 4v15M6 13l6 6 6-6"/>'),
  igual: svg('<path d="M6 12h12"/>'),
  siguiente: svg('<path d="M9 5l7 7-7 7"/>'),
  oir: svg('<path d="M8 5l11 7-11 7z"/>'),
};

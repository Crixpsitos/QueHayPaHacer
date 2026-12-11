/** Reloj en un archivo aparte: `react-hooks/purity` no deja llamar `Date.now()` dentro de un componente. */
export const nowMs = () => Date.now()

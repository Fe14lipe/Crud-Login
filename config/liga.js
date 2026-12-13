// Nombre de la liga del escenario ACADÉMICO. Configurable; no se equipara a ninguna otra liga ni a una fuente web.
// Para cambiarlo: variable de entorno LIGA_NOMBRE (por ejemplo en .env).
module.exports = {
  nombre: process.env.LIGA_NOMBRE || 'Liga Barrial de Pumas',
  pais: 'Ecuador',
  // Todo lo generado por el simulador es ficticio y se etiqueta así en la interfaz
  etiquetaSimulado: 'Datos simulados (ficticios)',
};

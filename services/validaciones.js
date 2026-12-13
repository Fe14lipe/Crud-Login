// Validaciones de los formularios de cuenta. Se ejecutan SIEMPRE en el servidor; el navegador solo ayuda.
const validator = require('validator');
const { edadEn } = require('./edad');
const { validarClave } = require('./password');

const GRUPOS = ['POR', 'DEF', 'MED', 'DEL'];
const TERMINOS_VERSION = '2026-12';
const NOMBRE = /^[\p{L}\p{M}]+(?:[ '’-][\p{L}\p{M}]+)*$/u;

const texto = (v) => (typeof v === 'string' ? v.trim().replace(/ {2,}/g, ' ') : '');
const hoy = () => new Date().toLocaleDateString('en-CA'); // AAAA-MM-DD local

function nombre(v) {
  if (typeof v !== 'string' || /\p{Cc}/u.test(v)) return null;
  const t = texto(v).normalize('NFC');
  return t.length >= 2 && t.length <= 60 && NOMBRE.test(t) ? t : null;
}
const correo = (v) => {
  const t = texto(v).toLowerCase();
  return t.length <= 120 && validator.isEmail(t) ? t : null;
};
const edadDe = (fecha) => { try { return edadEn(String(fecha), hoy()); } catch { return null; } };
const entero = (v, min, max) => (/^\d{1,4}$/.test(String(v)) && Number(v) >= min && Number(v) <= max ? Number(v) : null);

function registro(c) {
  const campos = {}, datos = { rol: c.rol };
  const poner = (campo, valor, mensaje) => { if (!valor) campos[campo] = mensaje; return valor; };
  if (c.rol !== 'ojeador') return { datos, campos: { rol: 'Solo los ojeadores crean cuenta' } };
  datos.nombres = poner('nombres', nombre(c.nombres), 'Solo letras, espacios, apóstrofes y guiones (2 a 60)');
  datos.apellidos = poner('apellidos', nombre(c.apellidos), 'Solo letras, espacios, apóstrofes y guiones (2 a 60)');
  datos.email = poner('email', correo(c.email), 'Correo inválido');
  const errClave = validarClave(c.password, datos.email ?? '');
  if (errClave) campos.password = errClave; else datos.password = c.password; // tal cual, sin recortar
  if (c.password !== c.confirmacion) campos.confirmacion = 'Las contraseñas no coinciden';
  if (c.terminos !== true) campos.terminos = 'Debes aceptar los términos';

  const edad = edadDe(c.fecha_nacimiento);
  const [min, max] = [18, 80];
  if (edad === null) campos.fecha_nacimiento = 'Fecha inválida o futura';
  else if (edad < min || edad > max) campos.fecha_nacimiento = `La edad debe estar entre ${min} y ${max} años`;
  datos.fechaNacimiento = c.fecha_nacimiento; datos.edad = edad;

  datos.experiencia = entero(c.experiencia, 0, 60);
  if (datos.experiencia === null) campos.experiencia = 'Años enteros, desde 0';
  else if (edad !== null && datos.experiencia > Math.max(0, edad - 18)) campos.experiencia = 'La experiencia no es coherente con tu edad';
  datos.clubId = c.club_id ? entero(c.club_id, 1, 9999) : null;
  if (c.club_id && !datos.clubId) campos.club_id = 'Club inválido';
  datos.organizacion = texto(c.organizacion).slice(0, 80);
  datos.cargo = poner('cargo', texto(c.cargo).slice(0, 80), 'Indica tu cargo');
  datos.zona = poner('zona', texto(c.zona).slice(0, 80), 'Indica la zona de observación');
  datos.posiciones = Array.isArray(c.posiciones) ? [...new Set(c.posiciones)] : [];
  if (!datos.posiciones.length || datos.posiciones.some((p) => !GRUPOS.includes(p))) campos.posiciones = 'Elige al menos una posición';
  datos.edadMin = entero(c.edad_min, 14, 60); datos.edadMax = entero(c.edad_max, 14, 60);
  if (datos.edadMin === null || datos.edadMax === null || datos.edadMin > datos.edadMax) campos.edad_min = 'Rango de 14 a 60, mínimo menor o igual al máximo';
  datos.formacion = texto(c.formacion).slice(0, 200);
  datos.acreditacion = texto(c.acreditacion).slice(0, 40);
  datos.entidadEmisora = texto(c.entidad_emisora).slice(0, 80);
  if (datos.acreditacion && !datos.entidadEmisora) campos.entidad_emisora = 'Indica quién emitió la acreditación';
  datos.evidencia = texto(c.evidencia).slice(0, 500);
  return { datos, campos };
}

module.exports = { registro, nombre, correo, edadDe, TERMINOS_VERSION };

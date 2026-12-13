// Envío de correos. Con RESEND_API_KEY y MAIL_FROM se envían por la API de Resend; sin ellas NO se envía nada:
// cada mensaje queda como archivo en correo-local/ (buzón de desarrollo, fuera de Git).
const fs = require('fs');
const path = require('path');

const real = () => Boolean(process.env.RESEND_API_KEY && process.env.MAIL_FROM);
const buzon = () => process.env.MAIL_DIR || path.join(__dirname, '..', 'correo-local');
const urlBase = () => (process.env.APP_URL || process.env.RENDER_EXTERNAL_URL || `http://localhost:${process.env.PORT || 3000}`).replace(/\/$/, '');

async function enviar(para, asunto, texto) {
  if (real()) {
    const r = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, 'Content-Type': 'application/json', 'User-Agent': 'peloteros/1.0' },
      body: JSON.stringify({ from: process.env.MAIL_FROM, to: [para], subject: asunto, text: texto }),
    });
    if (!r.ok) throw new Error(`Resend respondió ${r.status}`);
    return;
  }
  if (process.env.NODE_ENV === 'production') throw new Error('Sin proveedor de correo (RESEND_API_KEY y MAIL_FROM)');
  fs.mkdirSync(buzon(), { recursive: true });
  const archivo = `${Date.now()}-${para.replace(/[^a-z0-9@.+-]/gi, '_')}.txt`;
  fs.writeFileSync(path.join(buzon(), archivo), `Para: ${para}\nAsunto: ${asunto}\n\n${texto}\n`);
  console.log(`Correo de prueba (no enviado) en correo-local/${archivo}`);
}

module.exports = { enviar, urlBase, real };

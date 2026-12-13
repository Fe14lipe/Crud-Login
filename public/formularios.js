// Comportamiento común de los formularios: mostrar contraseña, estado de carga, sin envíos dobles y errores junto a cada campo.
(() => {
  document.querySelectorAll('input[type=password]').forEach((input) => {
    const b = Object.assign(document.createElement('button'), { type: 'button', className: 'ver-clave', textContent: 'Mostrar contraseña' });
    b.addEventListener('click', () => {
      const oculta = input.type === 'password';
      input.type = oculta ? 'text' : 'password';
      b.textContent = oculta ? 'Ocultar contraseña' : 'Mostrar contraseña';
    });
    input.closest('.campo').after(b);
  });

  const limpiar = (form) => {
    form.querySelectorAll('.error-campo').forEach((e) => e.remove());
    form.querySelectorAll('[aria-invalid]').forEach((e) => e.removeAttribute('aria-invalid'));
  };

  // Pone cada mensaje bajo su campo; devuelve el primer elemento marcado
  function marcar(form, campos = {}) {
    let primero;
    for (const [nombre, texto] of Object.entries(campos)) {
      const el = form.querySelector(`[name="${nombre}"]`);
      if (!el) continue;
      el.setAttribute('aria-invalid', 'true');
      const marco = el.closest('.campo, .casilla, fieldset');
      marco.after(Object.assign(document.createElement('span'), { className: 'error-campo', textContent: texto }));
      primero ??= el;
    }
    return primero;
  }

  // `cuerpo()` arma el JSON; `listo(datos)` se llama si salió bien. Los valores escritos nunca se borran ante un error.
  function enviar(form, url, cuerpo, listo, alFallar) {
    const boton = form.querySelector('[type=submit]');
    const mensaje = form.querySelector('.mensaje');
    let ocupado = false;
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (ocupado) return;
      if (form.antesDeEnviar && !form.antesDeEnviar()) return;
      ocupado = true;
      const texto = boton.textContent;
      boton.disabled = true; boton.textContent = 'Un momento…';
      limpiar(form); mensaje.textContent = ''; mensaje.classList.remove('ok');
      try {
        const res = await fetch(url(), { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(cuerpo()) });
        const datos = await res.json();
        if (res.ok) listo(datos);
        else {
          mensaje.textContent = datos.error;
          const el = marcar(form, datos.campos);
          if (el) { alFallar?.(el); el.focus(); }
        }
      } catch { mensaje.textContent = 'No se pudo conectar con el servidor. Inténtalo de nuevo.'; }
      ocupado = false; boton.disabled = false; boton.textContent = texto;
    });
  }

  window.Formularios = { enviar, marcar, limpiar };
})();

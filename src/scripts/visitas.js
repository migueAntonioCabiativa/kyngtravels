// Cuenta la visita de esta página. Recargar o volver en la misma pestaña antes de 30 minutos no suma otra.
const pagina = location.pathname.replace(/\/(index\.html)?$/, '') || '/', clave = `visita:${pagina}`;
const contar = () => {
  try {
    if (Date.now() - Number(sessionStorage.getItem(clave)) < 18e5) return;
    sessionStorage.setItem(clave, String(Date.now()));
  } catch { /* sin almacenamiento, se cuenta igual */ }
  fetch('/api/v1/visits', { method: 'POST', keepalive: true, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ page: pagina }) }).catch(() => {});
};
if (document.prerendering) document.addEventListener('prerenderingchange', contar, { once: true });
else contar();

// La sesión vive en una cookie HttpOnly que el navegador no deja leer. Aquí solo se guarda
// una marca para que la web muestre "Mi portal" en vez de "Iniciar sesión".
const MARCA = 'kyng_in';

export const isAuthenticated = (): boolean => localStorage.getItem(MARCA) === '1';
export const markSession = (activa: boolean): void => {
  if (activa) localStorage.setItem(MARCA, '1');
  else localStorage.removeItem(MARCA);
};

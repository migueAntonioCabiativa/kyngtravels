import { useEffect, useState } from 'react';
import { ArrowLeft, Eye, EyeOff, LogIn, MailOpen } from 'lucide-react';
import { get, post } from './api';
import { markSession } from '../lib/auth';
import { Button, Field } from './ui';

export default function Login() {
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [wait, setWait] = useState(0);
  const [failures, setFailures] = useState(0);

  // Si ya hay sesión, entra directo.
  useEffect(() => {
    fetch('/api/v1/auth/me').then((r) => (r.ok ? location.replace('/dashboard') : markSession(false))).catch(() => {});
  }, []);
  useEffect(() => {
    if (!wait) return;
    const t = setTimeout(() => setWait(wait - 1), 1000);
    return () => clearTimeout(t);
  }, [wait]);

  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    setError('');
    // Pausa corta tras 3 fallos (solo comodidad: la protección real está en el servidor).
    if (failures >= 3) await new Promise((r) => setTimeout(r, 1500));
    try {
      await post('auth/login', { identifier, password });
      markSession(true);
      location.assign('/dashboard');
    } catch (e) {
      if (e.status === 429) setWait(e.details?.retryAfter ?? 60);
      else if (e.code === 'APPLICATION_ACCESS_DENIED') location.assign('/dashboard#/sin-acceso');
      setError(e.message);
      setFailures(failures + 1);
      setBusy(false);
    }
  }

  return (
    <form className="acceso" onSubmit={submit}>
      <p className="antetitulo">Bienvenido</p>
      <h1>Inicia sesión</h1>
      {error && <p className="alerta" role="alert">{error}{wait > 0 && ` Reintenta en ${Math.floor(wait / 60)}:${String(wait % 60).padStart(2, '0')}.`}</p>}
      <Field label="Usuario o correo">
        <input value={identifier} onChange={(e) => setIdentifier(e.target.value)} autoComplete="username" required maxLength={150} />
      </Field>
      <Field label="Contraseña">
        <span className="con-boton">
          <input type={show ? 'text' : 'password'} value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" required maxLength={256} />
          <Button icon={show ? EyeOff : Eye} variant="icono" aria-label={show ? 'Ocultar contraseña' : 'Ver contraseña'} onClick={() => setShow(!show)} />
        </span>
      </Field>
      <Button type="submit" icon={LogIn} variant="lima" busy={busy} disabled={wait > 0}>Entrar</Button>
      <Button icon={MailOpen} href="/accept-invitation">¿Te invitaron? Acepta tu invitación</Button>
      <Button icon={ArrowLeft} href="/" variant="texto">Volver al inicio</Button>
    </form>
  );
}

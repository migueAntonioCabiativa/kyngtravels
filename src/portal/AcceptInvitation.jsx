import { useState } from 'react';
import { Check, KeyRound, LogIn, ArrowLeft, ClipboardPaste } from 'lucide-react';
import { post } from './api';
import { Button, Field } from './ui';

// El código llega en el fragmento (#), que no viaja a ningún servidor; se lee y se borra de la dirección.
const readToken = (text) => (text.match(/token=([\w-]+)/)?.[1] ?? text.trim()).slice(0, 200);
const initial = (() => {
  if (typeof location === 'undefined' || !location.hash.includes('token=')) return '';
  const token = readToken(location.hash);
  history.replaceState(null, '', location.pathname);
  return token;
})();

export default function AcceptInvitation() {
  const [token, setToken] = useState(initial);
  const [pasted, setPasted] = useState('');
  const [password, setPassword] = useState('');
  const [repeat, setRepeat] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);

  const strength = [password.length >= 12, password.length >= 16, /\s|[^\p{L}\p{N}]/u.test(password), /\p{N}/u.test(password) && /\p{L}/u.test(password)].filter(Boolean).length;
  const valid = password.length >= 12 && password.length <= 256 && password === repeat;

  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      await post('invitations/accept', { token, password });
      setDone(true);
    } catch (e) {
      setError(e.message);
      if (e.code === 'INVALID_INVITATION') setToken('');
    }
    setBusy(false);
  }

  if (done) return (
    <div className="acceso">
      <h1>¡Listo!</h1>
      <p>Tu contraseña quedó creada.</p>
      <Button icon={LogIn} variant="lima" href="/login">Ir a iniciar sesión</Button>
    </div>
  );

  return (
    <form className="acceso" onSubmit={token ? submit : (e) => { e.preventDefault(); setToken(readToken(pasted)); setError(''); }}>
      <p className="antetitulo">Invitación</p>
      <h1>Aceptar invitación</h1>
      {error && <p className="alerta" role="alert">{error}</p>}
      {token ? (
        <>
          <Field label="Contraseña nueva" hint="Mínimo 12 caracteres. Una frase larga es lo mejor. No uses tu usuario ni tu correo.">
            <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" required minLength={12} maxLength={256} />
          </Field>
          <meter className="fortaleza" min="0" max="4" low="2" high="3" optimum="4" value={strength}>{strength} de 4</meter>
          <Field label="Repite la contraseña" error={repeat && repeat !== password ? 'No coinciden' : ''}>
            <input type="password" value={repeat} onChange={(e) => setRepeat(e.target.value)} autoComplete="new-password" required />
          </Field>
          <Button type="submit" icon={KeyRound} variant="lima" busy={busy} disabled={!valid}>Crear contraseña</Button>
        </>
      ) : (
        <>
          <Field label="Pega el enlace o el código de tu invitación">
            <input value={pasted} onChange={(e) => setPasted(e.target.value)} required />
          </Field>
          <Button type="submit" icon={ClipboardPaste} variant="lima">Continuar</Button>
        </>
      )}
      <Button icon={ArrowLeft} href="/login" variant="texto">Volver a iniciar sesión</Button>
    </form>
  );
}

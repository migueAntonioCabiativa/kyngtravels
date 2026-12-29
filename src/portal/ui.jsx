import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { AlertTriangle, Check, Inbox, LoaderCircle, RotateCw, X } from 'lucide-react';

/** Todos los botones llevan icono. */
export function Button({ icon: Icon, variant = 'borde', busy, children, className = '', ...props }) {
  const Shown = busy ? LoaderCircle : Icon;
  const Tag = props.href ? 'a' : 'button';
  return (
    <Tag {...(Tag === 'button' && { type: 'button' })} {...props} disabled={props.disabled || busy} className={`btn-p ${variant} ${className}`}>
      <Shown size={18} aria-hidden="true" className={busy ? 'gira' : undefined} />
      {children && <span>{children}</span>}
    </Tag>
  );
}

export const Card = ({ title, subtitle, actions, children }) => (
  <section className="tarjeta">
    {(title || actions) && (
      <header>
        <div>
          {title && <h2>{title}</h2>}
          {subtitle && <p className="tenue">{subtitle}</p>}
        </div>
        <div className="acciones">{actions}</div>
      </header>
    )}
    {children}
  </section>
);

export const Stat = ({ icon: Icon, label, value, detail }) => (
  <article className="tarjeta cifra">
    <Icon size={22} />
    <span className="tenue">{label}</span>
    <strong>{value}</strong>
    {detail && <small className="tenue">{detail}</small>}
  </article>
);

export const PageHeader = ({ title, subtitle, actions }) => (
  <div className="titulo">
    <div>
      <h1>{title}</h1>
      {subtitle && <p className="tenue">{subtitle}</p>}
    </div>
    <div className="acciones">{actions}</div>
  </div>
);

export const Badge = ({ tone = 'gris', children }) => <span className={`etiqueta ${tone}`}>{children}</span>;

export const Loading = () => <p className="estado"><LoaderCircle className="gira" size={22} /> Cargando…</p>;
export const Empty = ({ children = 'No hay datos' }) => <p className="estado"><Inbox size={22} /> {children}</p>;
export const ErrorState = ({ error, retry }) => (
  <div className="estado error">
    <AlertTriangle size={22} /> {error.message}
    {retry && <Button icon={RotateCw} onClick={retry}>Reintentar</Button>}
  </div>
);

/** Carga datos y permite recargar o reemplazarlos. */
export function useLoad(load, deps) {
  const [state, setState] = useState({ loading: true });
  const run = useRef(0);
  const reload = useCallback(async () => {
    const id = ++run.current;
    setState((s) => ({ ...s, loading: true, error: null }));
    try {
      const data = await load();
      if (id === run.current) setState({ data, loading: false });
    } catch (error) {
      if (id === run.current) setState({ error, loading: false });
    }
  }, deps);
  useEffect(() => { reload(); }, [reload]);
  return { ...state, reload, setData: (data) => setState({ data, loading: false }) };
}

export function Loaded({ state, children }) {
  if (state.data) return children(state.data);
  if (state.error) return <ErrorState error={state.error} retry={state.reload} />;
  return <Loading />;
}

export function Table({ columns, rows, empty, onSort, sort }) {
  if (!rows.length) return <Empty>{empty}</Empty>;
  return (
    <div className="tabla">
      <table>
        <thead>
          <tr>
            {columns.map((c) => (
              <th key={c.label} aria-sort={c.sort && sort?.sort === c.sort ? (sort.direction === 'asc' ? 'ascending' : 'descending') : undefined}>
                {c.sort ? <button type="button" className="orden" onClick={() => onSort(c.sort)}>{c.label}{sort.sort === c.sort && (sort.direction === 'asc' ? ' ↑' : ' ↓')}</button> : c.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.id}>{columns.map((c) => <td key={c.label} data-label={c.label}>{c.render(row)}</td>)}</tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export const Field = ({ label, error, hint, children }) => (
  <label className="campo">
    <span>{label}</span>
    {children}
    {hint && !error && <small className="tenue">{hint}</small>}
    {error && <small className="rojo">{error}</small>}
  </label>
);

/** Ventana modal nativa. */
export function Modal({ title, onClose, children }) {
  const ref = useRef(null);
  useEffect(() => { ref.current.showModal(); }, []);
  return (
    <dialog ref={ref} className="ventana" onClose={onClose}>
      <header>
        <h2>{title}</h2>
        <Button icon={X} variant="icono" aria-label="Cerrar" onClick={onClose} />
      </header>
      {children}
    </dialog>
  );
}

const Feedback = createContext(null);
export const useFeedback = () => useContext(Feedback);

/** Avisos y confirmaciones. run() ejecuta una acción y muestra el resultado. */
export function FeedbackProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const [question, setQuestion] = useState(null);

  const toast = useCallback((message, tone = 'ok') => {
    const id = Math.random();
    setToasts((t) => [...t, { id, message, tone }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 5000);
  }, []);
  const confirm = useCallback((message, action = 'Confirmar') => new Promise((resolve) => setQuestion({ message, action, resolve })), []);
  const run = useCallback(async (work, success) => {
    try {
      const result = await work();
      if (success) toast(success);
      return result ?? true;
    } catch (error) {
      toast(error.message, 'error');
      return false;
    }
  }, [toast]);
  const answer = (value) => {
    question.resolve(value);
    setQuestion(null);
  };

  return (
    <Feedback.Provider value={{ toast, confirm, run }}>
      {children}
      <div className="avisos" aria-live="polite">
        {toasts.map((t) => <p key={t.id} className={t.tone}>{t.tone === 'ok' ? <Check size={18} /> : <AlertTriangle size={18} />} {t.message}</p>)}
      </div>
      {question && (
        <Modal title="Confirmar" onClose={() => answer(false)}>
          <p>{question.message}</p>
          <div className="acciones fin">
            <Button icon={X} onClick={() => answer(false)}>Cancelar</Button>
            <Button icon={Check} variant="peligro" onClick={() => answer(true)}>{question.action}</Button>
          </div>
        </Modal>
      )}
    </Feedback.Provider>
  );
}

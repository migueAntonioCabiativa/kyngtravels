import { useState } from 'react';
import { Eraser, Eye, Filter } from 'lucide-react';
import { get } from '../api';
import { date, EVENTS } from '../labels';
import { Badge, Button, Card, Loaded, Modal, PageHeader, Table, useLoad } from '../ui';
import { Pager } from './Users';

const FIELDS = ['eventType', 'outcome', 'actorUserId', 'targetUserId', 'from', 'to'];
const Who = ({ id, name }) => (id ? <a href={`#/admin/usuarios/${id}`}>{name ?? `#${id}`}</a> : '—');

/** Los filtros quedan en la dirección de la página, así una búsqueda se puede compartir. */
export default function Audit({ query }) {
  const current = Object.fromEntries(FIELDS.map((f) => [f, query.get(f) ?? '']));
  const page = Number(query.get('page')) || 1;
  const [form, setForm] = useState(current);
  const [detail, setDetail] = useState(null);
  const url = (values, p = 1) => `#/admin/auditoria?${new URLSearchParams([...Object.entries(values).filter(([, v]) => v), ['page', p]])}`;
  const state = useLoad(() => {
    const params = new URLSearchParams({ page });
    for (const [k, v] of Object.entries(current)) {
      if (v) params.set(k, k === 'from' ? new Date(`${v}T00:00:00`).toISOString() : k === 'to' ? new Date(`${v}T23:59:59`).toISOString() : v);
    }
    return get(`audit-logs?${params}`);
  }, [query.toString()]);
  const set = (name) => (e) => setForm({ ...form, [name]: e.target.value });

  return (
    <>
      <PageHeader title="Auditoría" subtitle="Solo lectura: nada se edita ni se borra." />
      <Card>
        <form className="filtros" onSubmit={(e) => { e.preventDefault(); location.hash = url(form); }}>
          <select value={form.eventType} onChange={set('eventType')} aria-label="Tipo de evento">
            <option value="">Todos los eventos</option>
            {Object.entries(EVENTS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
          <select value={form.outcome} onChange={set('outcome')} aria-label="Resultado">
            <option value="">Todos los resultados</option>
            <option value="SUCCESS">Correcto</option>
            <option value="FAILURE">Fallido</option>
          </select>
          <input value={form.actorUserId} onChange={set('actorUserId')} inputMode="numeric" placeholder="ID del autor" aria-label="ID del autor" />
          <input value={form.targetUserId} onChange={set('targetUserId')} inputMode="numeric" placeholder="ID del afectado" aria-label="ID del afectado" />
          <input type="date" value={form.from} onChange={set('from')} aria-label="Desde" />
          <input type="date" value={form.to} onChange={set('to')} aria-label="Hasta" />
          <Button type="submit" icon={Filter} variant="lima">Filtrar</Button>
          <Button icon={Eraser} onClick={() => { setForm(Object.fromEntries(FIELDS.map((f) => [f, '']))); location.hash = '#/admin/auditoria'; }}>Limpiar</Button>
        </form>
        <Loaded state={state}>
          {(data) => (
            <>
              <Table rows={data.items} empty="No hay eventos con esos filtros" columns={[
                { label: 'Fecha', render: (e) => date(e.createdAt) },
                { label: 'Evento', render: (e) => <>{EVENTS[e.eventType] ?? e.eventType}<small className="tenue bloque">{e.eventType}</small></> },
                { label: 'Resultado', render: (e) => <Badge tone={e.outcome === 'SUCCESS' ? 'lima' : 'rojo'}>{e.outcome === 'SUCCESS' ? 'Correcto' : 'Fallido'}</Badge> },
                { label: 'Autor', render: (e) => <Who id={e.actorUserId} name={e.actor} /> },
                { label: 'Afectado', render: (e) => <Who id={e.targetUserId} name={e.target} /> },
                { label: '', render: (e) => <Button icon={Eye} onClick={() => setDetail(e)}>Detalle</Button> },
              ]} />
              <Pager {...data} onPage={(p) => { location.hash = url(current, p); }} />
            </>
          )}
        </Loaded>
      </Card>
      {detail && (
        <Modal title={EVENTS[detail.eventType] ?? detail.eventType} onClose={() => setDetail(null)}>
          <dl>
            <dt>Fecha</dt><dd>{date(detail.createdAt)}</dd>
            <dt>Dirección de red</dt><dd>{detail.ipAddress ?? '—'}</dd>
            <dt>Navegador</dt><dd>{detail.userAgent || '—'}</dd>
            <dt>Sesión</dt><dd>{detail.sessionId ?? '—'}</dd>
          </dl>
          {detail.metadata && <pre>{JSON.stringify(detail.metadata, null, 2)}</pre>}
        </Modal>
      )}
    </>
  );
}

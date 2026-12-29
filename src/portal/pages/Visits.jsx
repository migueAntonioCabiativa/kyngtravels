import { CalendarDays, Eye, Sun } from 'lucide-react';
import { get } from '../api';
import { Card, Loaded, Stat, Table, useLoad } from '../ui';

const n = (value) => value.toLocaleString('es-CO');
const day = (value) => new Date(`${value}T12:00:00`).toLocaleDateString('es-CO', { dateStyle: 'long' });

/** Visitas de la web: total y por página. */
export default function Visits() {
  const state = useLoad(() => get('admin/visits'), []);
  return (
    <Card title="Visitas de la web" subtitle={state.data && (state.data.since ? `Desde el ${day(state.data.since)}` : 'Todavía no hay visitas registradas.')}>
      <Loaded state={state}>
        {(v) => (
          <>
            <div className="mosaico">
              <Stat icon={Eye} label="Total del sitio" value={n(v.total)} />
              <Stat icon={CalendarDays} label="Últimos 30 días" value={n(v.last30)} />
              <Stat icon={Sun} label="Hoy" value={n(v.today)} />
            </div>
            <Table rows={v.pages.map((p) => ({ ...p, id: p.page }))} columns={[
              { label: 'Página', render: (p) => <a href={p.page} target="_blank" rel="noopener">{p.name}</a> },
              { label: 'Total', render: (p) => <strong>{n(p.total)}</strong> },
              { label: 'Parte del total', render: (p) => <span className="parte"><i style={{ width: v.total ? (p.total / v.total) * 80 : 0 }} /><b>{v.total ? Math.round((p.total / v.total) * 100) : 0} %</b></span> },
              { label: 'Últimos 30 días', render: (p) => n(p.last30) },
              { label: 'Hoy', render: (p) => n(p.today) },
            ]} />
          </>
        )}
      </Loaded>
    </Card>
  );
}

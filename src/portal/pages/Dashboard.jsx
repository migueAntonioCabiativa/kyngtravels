import { AppWindow, History, KeyRound, MonitorSmartphone, ShieldCheck, ShieldAlert, UserPlus, Users, UsersRound } from 'lucide-react';
import { get } from '../api';
import { STATUS } from '../labels';
import { Button, Card, Loaded, PageHeader, useLoad } from '../ui';

const Stat = ({ icon: Icon, label, value, detail }) => (
  <article className="tarjeta cifra">
    <Icon size={22} />
    <span className="tenue">{label}</span>
    <strong>{value}</strong>
    {detail && <small className="tenue">{detail}</small>}
  </article>
);

export default function Dashboard({ me }) {
  const state = useLoad(() => get('admin/summary'), []);
  return (
    <>
      <PageHeader title="Dashboard" subtitle="Cómo está el portal ahora." />
      <Loaded state={state}>
        {(s) => (
          <div className="mosaico">
            {s.users && <Stat icon={Users} label="Usuarios" value={s.users.total}
              detail={[...Object.entries(s.users.byStatus).map(([k, n]) => `${STATUS[k][0]}: ${n}`), `Con bloqueo temporal: ${s.users.locked}`].join(' · ')} />}
            {s.sessions && <Stat icon={MonitorSmartphone} label="Sesiones activas" value={s.sessions.active} detail={`${s.sessions.activeUsers} personas conectadas`} />}
            {s.groups !== undefined && <Stat icon={UsersRound} label="Grupos" value={s.groups} />}
            {s.roles !== undefined && <Stat icon={ShieldCheck} label="Roles" value={s.roles} />}
            {s.permissions !== undefined && <Stat icon={KeyRound} label="Permisos" value={s.permissions} />}
            {s.applications !== undefined && <Stat icon={AppWindow} label="Aplicaciones" value={s.applications} />}
            {s.security && <Stat icon={ShieldAlert} label="Fallos de acceso (24 h)" value={s.security.failedLogins24h} detail={`Accesos denegados: ${s.security.deniedAccess24h}`} />}
          </div>
        )}
      </Loaded>
      <Card title="Accesos rápidos">
        <div className="acciones">
          {me.can('users.create') && <Button icon={UserPlus} variant="lima" href="#/admin/usuarios/nuevo">Nuevo usuario</Button>}
          {me.can('users.read') && <Button icon={Users} href="#/admin/usuarios">Ver usuarios</Button>}
          {me.can('audit.read') && <Button icon={History} href="#/admin/auditoria">Ver auditoría</Button>}
        </div>
      </Card>
    </>
  );
}

import { AppWindow, History, KeyRound, MonitorSmartphone, ShieldCheck, ShieldAlert, UserPlus, Users, UsersRound } from 'lucide-react';
import { get } from '../api';
import { STATUS } from '../labels';
import { Button, Card, Loaded, PageHeader, Stat, useLoad } from '../ui';
import Visits from './Visits';

const SUMMARY = ['users.read', 'sessions.read', 'roles.read', 'permissions.read', 'applications.read', 'groups.read', 'audit.read'];

export default function Dashboard({ me }) {
  // Quien solo puede ver las visitas no tiene resumen del portal.
  const summary = SUMMARY.some(me.can);
  const state = useLoad(async () => (summary ? get('admin/summary') : {}), []);
  return (
    <>
      <PageHeader title="Dashboard" subtitle={me.can('visits.read') ? 'Las visitas de la web y cómo está el portal ahora.' : 'Cómo está el portal ahora.'} />
      {me.can('visits.read') && <Visits />}
      {summary && <h2>Portal</h2>}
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

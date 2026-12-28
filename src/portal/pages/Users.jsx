import { useState } from 'react';
import { ArrowLeft, Ban, ChevronLeft, ChevronRight, CircleCheck, Copy, Eye, Link2, LogOut, Pencil, Plus, Save, Search, Trash2, UserPlus, UserX, X } from 'lucide-react';
import { del, get, patch, post } from '../api';
import { date, STATUS } from '../labels';
import { Badge, Button, Card, Field, Loaded, PageHeader, Table, useFeedback, useLoad } from '../ui';

export const StatusBadge = ({ status }) => <Badge tone={STATUS[status][1]}>{STATUS[status][0]}</Badge>;

export function Pager({ page, pageSize, total, onPage }) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  return (
    <div className="paginas">
      <span className="tenue">{total} en total · página {page} de {pages}</span>
      <Button icon={ChevronLeft} disabled={page <= 1} onClick={() => onPage(page - 1)}>Anterior</Button>
      <Button icon={ChevronRight} disabled={page >= pages} onClick={() => onPage(page + 1)}>Siguiente</Button>
    </div>
  );
}

export function UsersList({ me }) {
  const [filters, setFilters] = useState({ page: 1, search: '', status: '', sort: 'createdAt', direction: 'desc' });
  const [text, setText] = useState('');
  const state = useLoad(() => get(`users?${new URLSearchParams(Object.entries(filters).filter(([, v]) => v !== ''))}`), [filters]);
  const set = (change) => setFilters((f) => ({ ...f, page: 1, ...change }));

  return (
    <>
      <PageHeader title="Usuarios" subtitle="Las cuentas no se borran: se inactivan."
        actions={me.can('users.create') && <Button icon={UserPlus} variant="lima" href="#/admin/usuarios/nuevo">Nuevo usuario</Button>} />
      <Card>
        <form className="filtros" onSubmit={(e) => { e.preventDefault(); set({ search: text.trim() }); }}>
          <input value={text} onChange={(e) => setText(e.target.value)} placeholder="Buscar por usuario, correo o nombre" maxLength={100} aria-label="Buscar" />
          <select value={filters.status} onChange={(e) => set({ status: e.target.value })} aria-label="Estado">
            <option value="">Todos los estados</option>
            {Object.entries(STATUS).map(([k, [label]]) => <option key={k} value={k}>{label}</option>)}
          </select>
          <Button type="submit" icon={Search}>Buscar</Button>
        </form>
        <Loaded state={state}>
          {(data) => (
            <>
              <Table rows={data.items} empty="No hay usuarios con esos filtros" sort={filters}
                onSort={(sort) => set({ sort, direction: filters.sort === sort && filters.direction === 'asc' ? 'desc' : 'asc' })}
                columns={[
                  { label: 'Usuario', sort: 'username', render: (u) => <a href={`#/admin/usuarios/${u.id}`}>{u.username}</a> },
                  { label: 'Nombre', sort: 'lastName', render: (u) => `${u.firstName} ${u.lastName}` },
                  { label: 'Correo', sort: 'email', render: (u) => u.email },
                  { label: 'Estado', sort: 'status', render: (u) => <StatusBadge status={u.status} /> },
                  { label: 'Creado', sort: 'createdAt', render: (u) => date(u.createdAt) },
                  { label: '', render: (u) => <Button icon={Eye} href={`#/admin/usuarios/${u.id}`}>Ver</Button> },
                ]} />
              <Pager {...data} onPage={(page) => setFilters((f) => ({ ...f, page }))} />
            </>
          )}
        </Loaded>
      </Card>
    </>
  );
}

function UserFields({ user }) {
  const [form, setForm] = useState({ username: user?.username ?? '', email: user?.email ?? '', firstName: user?.firstName ?? '', lastName: user?.lastName ?? '' });
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const { toast } = useFeedback();

  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    try {
      const { username, ...editable } = form;
      const saved = user ? await patch(`users/${user.id}`, editable) : await post('users', form);
      toast(user ? 'Cambios guardados' : 'Usuario creado. Ahora genera su invitación.');
      location.hash = `#/admin/usuarios/${saved.id}`;
    } catch (e) {
      setErrors(e.details ?? {});
      toast(e.message, 'error');
      setBusy(false);
    }
  }
  const input = (name, label, props = {}) => (
    <Field label={label} error={errors[name]}>
      <input value={form[name]} onChange={(e) => setForm({ ...form, [name]: e.target.value })} required {...props} />
    </Field>
  );

  return (
    <form className="formulario" onSubmit={submit}>
      {input('username', 'Usuario', { disabled: Boolean(user), maxLength: 80, minLength: 3 })}
      {input('email', 'Correo', { type: 'email', maxLength: 150 })}
      {input('firstName', 'Nombre', { maxLength: 100 })}
      {input('lastName', 'Apellido', { maxLength: 100 })}
      <div className="acciones">
        <Button type="submit" icon={Save} variant="lima" busy={busy}>{user ? 'Guardar cambios' : 'Crear usuario'}</Button>
        <Button icon={X} href={user ? `#/admin/usuarios/${user.id}` : '#/admin/usuarios'}>Cancelar</Button>
      </div>
    </form>
  );
}

export function UserForm({ id }) {
  const state = useLoad(() => (id ? get(`users/${id}`) : Promise.resolve({})), [id]);
  return (
    <>
      <PageHeader title={id ? 'Editar usuario' : 'Nuevo usuario'} />
      <Card><Loaded state={state}>{(user) => <UserFields user={id ? user : null} />}</Loaded></Card>
    </>
  );
}

function StatusCard({ user, me, onChange }) {
  const { confirm, run } = useFeedback();
  const change = async (status, question) => {
    if (question && !(await confirm(question))) return;
    const saved = await run(() => patch(`users/${user.id}/status`, { status }), 'Estado actualizado');
    if (saved) onChange(saved);
  };
  const own = user.id === me.user.id;
  return (
    <Card title="Estado" subtitle={user.isLocked ? 'Tiene un bloqueo temporal por intentos fallidos.' : null}>
      <p><StatusBadge status={user.status} /></p>
      {own && <p className="tenue">No puedes cambiar tu propio estado.</p>}
      {!own && me.can('users.change_status') && (
        <div className="acciones">
          {user.status !== 'ACTIVE' && user.hasPassword && <Button icon={CircleCheck} variant="lima" onClick={() => change('ACTIVE')}>Activar</Button>}
          {user.status !== 'BLOCKED' && <Button icon={Ban} onClick={() => change('BLOCKED', 'No podrá entrar y se cerrarán todas sus sesiones.')}>Bloquear</Button>}
          {user.status !== 'INACTIVE' && <Button icon={UserX} variant="peligro" onClick={() => change('INACTIVE', 'Se dará de baja y se cerrarán todas sus sesiones. Su historial se conserva.')}>Inactivar</Button>}
        </div>
      )}
      {user.status === 'PENDING' && <p className="tenue">Se activa cuando la persona acepta su invitación.</p>}
    </Card>
  );
}

function RolesCard({ user, me, onChange }) {
  const [roleId, setRoleId] = useState('');
  const { confirm, run } = useFeedback();
  const canAssign = me.can('users.assign_roles') && me.can('roles.read');
  const state = useLoad(() => (canAssign ? get('roles') : Promise.resolve({ items: [] })), [canAssign]);

  const add = async () => {
    const saved = await run(() => post(`users/${user.id}/roles`, { roleId: Number(roleId) }), 'Rol asignado');
    if (saved) { onChange(saved); setRoleId(''); }
  };
  const remove = async (role) => {
    if (!(await confirm(`Quitar el rol «${role.roleName}».`, 'Quitar'))) return;
    const saved = await run(() => del(`users/${user.id}/roles/${role.roleId}`), 'Rol quitado');
    if (saved) onChange(saved);
  };

  return (
    <Card title="Roles">
      {!user.roles.length && <p className="tenue">Sin roles. Sin un rol con acceso no podrá entrar.</p>}
      <ul className="lista-p">
        {user.roles.map((role) => (
          <li key={role.roleId}>
            <span><strong>{role.roleName}</strong> <small className="tenue">{role.applicationName}</small></span>
            {me.can('users.assign_roles') && <Button icon={Trash2} onClick={() => remove(role)}>Quitar</Button>}
          </li>
        ))}
      </ul>
      {user.groups.length > 0 && <p className="tenue">También hereda los roles de sus grupos: {user.groups.map((g) => g.name).join(', ')}.</p>}
      {canAssign && (
        <div className="filtros">
          <select value={roleId} onChange={(e) => setRoleId(e.target.value)} aria-label="Rol">
            <option value="">Elige un rol…</option>
            {state.data?.items.filter((r) => !user.roles.some((u) => u.roleId === r.id) && (me.isSuper || r.code !== 'SUPER_ADMIN'))
              .map((r) => <option key={r.id} value={r.id}>{r.applicationName} · {r.name}</option>)}
          </select>
          <Button icon={Plus} disabled={!roleId} onClick={add}>Asignar</Button>
        </div>
      )}
    </Card>
  );
}

function InvitationCard({ user }) {
  const [link, setLink] = useState('');
  const { run, toast } = useFeedback();
  const create = async () => {
    const result = await run(() => post('invitations', { userId: user.id }));
    if (result) setLink(`${location.origin}/accept-invitation#token=${result.token}`);
  };
  const copy = () => navigator.clipboard?.writeText(link).then(() => toast('Enlace copiado')).catch(() => toast('Selecciona el enlace y cópialo', 'error'))
    ?? toast('Selecciona el enlace y cópialo', 'error');
  const allowed = user.status === 'PENDING' || user.status === 'ACTIVE';
  return (
    <Card title="Invitación" subtitle="Un solo uso, vale 48 horas. También sirve para restablecer la contraseña.">
      {link && (
        <>
          <p>Cópialo ahora: <strong>no se vuelve a mostrar</strong>.</p>
          <div className="filtros">
            <input readOnly value={link} onFocus={(e) => e.target.select()} aria-label="Enlace de invitación" />
            <Button icon={Copy} variant="lima" onClick={copy}>Copiar</Button>
          </div>
        </>
      )}
      {allowed ? <div className="acciones"><Button icon={Link2} onClick={create}>{link ? 'Generar otro' : 'Generar enlace'}</Button></div>
        : <p className="tenue">Solo se invita a usuarios pendientes o activos.</p>}
    </Card>
  );
}

const device = (ua = '') => {
  const browser = [['Edg/', 'Edge'], ['Firefox/', 'Firefox'], ['Chrome/', 'Chrome'], ['Safari/', 'Safari']].find(([k]) => ua.includes(k))?.[1];
  const system = [['Android', 'Android'], ['iPhone', 'iPhone'], ['Windows', 'Windows'], ['Mac OS', 'Mac'], ['Linux', 'Linux']].find(([k]) => ua.includes(k))?.[1];
  return [browser, system].filter(Boolean).join(' en ') || ua || 'Desconocido';
};

function SessionsCard({ user, me }) {
  const state = useLoad(() => get(`sessions/users/${user.id}`), [user.id, user.status]);
  const { confirm, run } = useFeedback();
  const close = async (path, question) => {
    if (!(await confirm(question, 'Cerrar'))) return;
    if (await run(() => del(path), 'Sesión cerrada')) state.reload();
  };
  return (
    <Card title="Sesiones" actions={me.can('sessions.revoke') && state.data?.items.length > 0 &&
      <Button icon={LogOut} variant="peligro" onClick={() => close(`sessions/users/${user.id}`, 'Se cerrarán todas sus sesiones.')}>Cerrar todas</Button>}>
      <Loaded state={state}>
        {({ items }) => (
          <Table rows={items} empty="No tiene sesiones abiertas" columns={[
            { label: 'Dispositivo', render: (s) => <span title={s.userAgent}>{device(s.userAgent)}{s.current && <Badge tone="lima">Esta</Badge>}</span> },
            { label: 'Dirección', render: (s) => s.ipAddress },
            { label: 'Última actividad', render: (s) => date(s.lastActivityAt) },
            { label: '', render: (s) => me.can('sessions.revoke') && <Button icon={LogOut} onClick={() => close(`sessions/users/${user.id}/${s.id}`, 'Se cerrará esta sesión.')}>Cerrar</Button> },
          ]} />
        )}
      </Loaded>
    </Card>
  );
}

export function UserDetail({ id, me }) {
  const state = useLoad(() => get(`users/${id}`), [id]);
  return (
    <Loaded state={state}>
      {(user) => (
        <>
          <PageHeader title={`${user.firstName} ${user.lastName}`} subtitle={`${user.username} · ${user.email} · creado ${date(user.createdAt)}`}
            actions={<>
              <Button icon={ArrowLeft} href="#/admin/usuarios">Volver</Button>
              {me.can('users.update') && <Button icon={Pencil} variant="lima" href={`#/admin/usuarios/${id}/editar`}>Editar</Button>}
            </>} />
          <div className="dos">
            <StatusCard user={user} me={me} onChange={state.setData} />
            <RolesCard user={user} me={me} onChange={state.setData} />
          </div>
          {me.can('invitations.create') && <InvitationCard user={user} />}
          {me.can('sessions.read') && <SessionsCard user={user} me={me} />}
        </>
      )}
    </Loaded>
  );
}

import { useState } from 'react';
import { ArrowLeft, Eye, Pencil, Plus, Power, Save, Search, Trash2, X } from 'lucide-react';
import { del, get, patch, post } from '../api';
import { Badge, Button, Card, Field, Loaded, PageHeader, Table, useFeedback, useLoad } from '../ui';

const State = ({ status }) => <Badge tone={status === 'ACTIVE' ? 'lima' : 'gris'}>{status === 'ACTIVE' ? 'Activo' : 'Inactivo'}</Badge>;

export function GroupsList({ me }) {
  const state = useLoad(() => get('groups'), []);
  return (
    <>
      <PageHeader title="Grupos" subtitle="Reúnen personas y roles: cada miembro recibe los roles del grupo."
        actions={me.can('groups.manage') && <Button icon={Plus} variant="lima" href="#/admin/grupos/nuevo">Nuevo grupo</Button>} />
      <Card>
        <Loaded state={state}>
          {({ items }) => (
            <Table rows={items} empty="Todavía no hay grupos" columns={[
              { label: 'Grupo', render: (g) => <a href={`#/admin/grupos/${g.id}`}>{g.name}</a> },
              { label: 'Estado', render: (g) => <State status={g.status} /> },
              { label: 'Personas', render: (g) => g.memberCount },
              { label: 'Roles', render: (g) => g.roleCount },
              { label: '', render: (g) => <Button icon={Eye} href={`#/admin/grupos/${g.id}`}>Ver</Button> },
            ]} />
          )}
        </Loaded>
      </Card>
    </>
  );
}

function GroupFields({ group }) {
  const [form, setForm] = useState({ name: group?.name ?? '', description: group?.description ?? '' });
  const { run } = useFeedback();
  const submit = async (event) => {
    event.preventDefault();
    const saved = await run(() => (group ? patch(`groups/${group.id}`, form) : post('groups', form)), 'Grupo guardado');
    if (saved) location.hash = `#/admin/grupos/${saved.id}`;
  };
  return (
    <form className="formulario" onSubmit={submit}>
      <Field label="Nombre"><input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required maxLength={100} /></Field>
      <Field label="Descripción"><textarea value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} maxLength={255} /></Field>
      <div className="acciones">
        <Button type="submit" icon={Save} variant="lima">Guardar</Button>
        <Button icon={X} href="#/admin/grupos">Cancelar</Button>
      </div>
    </form>
  );
}

export function GroupForm({ id }) {
  const state = useLoad(() => (id ? get(`groups/${id}`) : Promise.resolve({})), [id]);
  return (
    <>
      <PageHeader title={id ? 'Editar grupo' : 'Nuevo grupo'} />
      <Card><Loaded state={state}>{(group) => <GroupFields group={id ? group : null} />}</Loaded></Card>
    </>
  );
}

function Members({ group, canChange, run, confirm, onChange, me }) {
  const [text, setText] = useState('');
  const [found, setFound] = useState(null);
  const search = async (event) => {
    event.preventDefault();
    const result = await run(() => get(`users?pageSize=10&search=${encodeURIComponent(text.trim())}`));
    if (result) setFound(result.items.filter((u) => !group.members.some((m) => m.id === u.id)));
  };
  const add = async (user) => {
    const saved = await run(() => post(`groups/${group.id}/members`, { userId: user.id }), 'Persona añadida');
    if (saved) { onChange(saved); setFound(null); setText(''); }
  };
  const remove = async (member) => {
    if (!(await confirm(`Quitar a ${member.username} del grupo.`, 'Quitar'))) return;
    const saved = await run(() => del(`groups/${group.id}/members/${member.id}`), 'Persona quitada');
    if (saved) onChange(saved);
  };
  return (
    <Card title="Personas">
      {!group.members.length && <p className="tenue">Sin personas.</p>}
      <ul className="lista-p">
        {group.members.map((m) => (
          <li key={m.id}>
            <span><strong>{m.firstName} {m.lastName}</strong> <small className="tenue">{m.username}</small></span>
            {canChange && <Button icon={Trash2} onClick={() => remove(m)}>Quitar</Button>}
          </li>
        ))}
      </ul>
      {canChange && me.can('users.read') && (
        <>
          <form className="filtros" onSubmit={search}>
            <input value={text} onChange={(e) => setText(e.target.value)} placeholder="Buscar persona" required aria-label="Buscar persona" />
            <Button type="submit" icon={Search}>Buscar</Button>
          </form>
          {found && !found.length && <p className="tenue">No se encontró a nadie.</p>}
          <ul className="lista-p">
            {found?.map((u) => <li key={u.id}><span>{u.firstName} {u.lastName} <small className="tenue">{u.username}</small></span><Button icon={Plus} onClick={() => add(u)}>Añadir</Button></li>)}
          </ul>
        </>
      )}
    </Card>
  );
}

function GroupRoles({ group, canChange, run, confirm, onChange, me }) {
  const [roleId, setRoleId] = useState('');
  const state = useLoad(() => (canChange && me.can('roles.read') ? get('roles') : Promise.resolve({ items: [] })), [canChange]);
  const add = async () => {
    const saved = await run(() => post(`groups/${group.id}/roles`, { roleId: Number(roleId) }), 'Rol añadido');
    if (saved) { onChange(saved); setRoleId(''); }
  };
  const remove = async (role) => {
    if (!(await confirm(`Quitar el rol «${role.name}» del grupo.`, 'Quitar'))) return;
    const saved = await run(() => del(`groups/${group.id}/roles/${role.id}`), 'Rol quitado');
    if (saved) onChange(saved);
  };
  return (
    <Card title="Roles">
      {!group.roles.length && <p className="tenue">Sin roles.</p>}
      <ul className="lista-p">
        {group.roles.map((r) => (
          <li key={r.id}>
            <span><strong>{r.name}</strong> <small className="tenue">{r.applicationName}</small></span>
            {canChange && <Button icon={Trash2} onClick={() => remove(r)}>Quitar</Button>}
          </li>
        ))}
      </ul>
      {canChange && (
        <div className="filtros">
          <select value={roleId} onChange={(e) => setRoleId(e.target.value)} aria-label="Rol">
            <option value="">Elige un rol…</option>
            {state.data?.items.filter((r) => r.code !== 'SUPER_ADMIN' && !group.roles.some((g) => g.id === r.id))
              .map((r) => <option key={r.id} value={r.id}>{r.applicationName} · {r.name}</option>)}
          </select>
          <Button icon={Plus} disabled={!roleId} onClick={add}>Añadir</Button>
        </div>
      )}
    </Card>
  );
}

export function GroupDetail({ id, me }) {
  const state = useLoad(() => get(`groups/${id}`), [id]);
  const { confirm, run } = useFeedback();
  const manage = me.can('groups.manage');
  const canChange = manage && me.can('users.assign_roles');
  const toggle = async (group) => {
    const status = group.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE';
    if (status === 'INACTIVE' && !(await confirm('Sus miembros dejarán de recibir los roles del grupo.', 'Desactivar'))) return;
    const saved = await run(() => patch(`groups/${id}`, { status }), 'Grupo actualizado');
    if (saved) state.setData(saved);
  };
  const remove = async (group) => {
    if (!(await confirm(`Borrar el grupo «${group.name}».`, 'Borrar'))) return;
    if (await run(() => del(`groups/${id}`), 'Grupo borrado')) location.hash = '#/admin/grupos';
  };
  return (
    <Loaded state={state}>
      {(group) => {
        const shared = { group, canChange, run, confirm, me, onChange: state.setData };
        return (
          <>
            <PageHeader title={group.name} subtitle={group.description}
              actions={<>
                <Button icon={ArrowLeft} href="#/admin/grupos">Volver</Button>
                {manage && <Button icon={Pencil} href={`#/admin/grupos/${id}/editar`}>Editar</Button>}
                {manage && <Button icon={Power} onClick={() => toggle(group)}>{group.status === 'ACTIVE' ? 'Desactivar' : 'Activar'}</Button>}
                {manage && <Button icon={Trash2} variant="peligro" onClick={() => remove(group)}>Borrar</Button>}
              </>} />
            <p><State status={group.status} /></p>
            <div className="dos"><Members {...shared} /><GroupRoles {...shared} /></div>
          </>
        );
      }}
    </Loaded>
  );
}

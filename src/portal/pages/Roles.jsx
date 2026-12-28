import { useState } from 'react';
import { ArrowLeft, Eye, Pencil, Plus, RotateCcw, Save, Trash2, X } from 'lucide-react';
import { del, get, patch, post, put } from '../api';
import { Badge, Button, Card, Field, Loaded, PageHeader, Table, useFeedback, useLoad } from '../ui';

export function AppFilter({ value, onChange }) {
  const state = useLoad(() => get('applications').catch(() => ({ items: [] })), []);
  return (
    <div className="filtros">
      <select value={value} onChange={(e) => onChange(e.target.value)} aria-label="Aplicación">
        <option value="">Todas las aplicaciones</option>
        {state.data?.items.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
      </select>
    </div>
  );
}

export function RolesList({ me }) {
  const [app, setApp] = useState('');
  const state = useLoad(() => get(`roles${app && `?applicationId=${app}`}`), [app]);
  return (
    <>
      <PageHeader title="Roles" subtitle="Un rol agrupa permisos de una aplicación."
        actions={me.can('roles.manage') && <Button icon={Plus} variant="lima" href="#/admin/roles/nuevo">Nuevo rol</Button>} />
      <Card>
        <AppFilter value={app} onChange={setApp} />
        <Loaded state={state}>
          {({ items }) => (
            <Table rows={items} columns={[
              { label: 'Rol', render: (r) => <><a href={`#/admin/roles/${r.id}`}>{r.name}</a> {r.isSystem && <Badge>Del sistema</Badge>}</> },
              { label: 'Código', render: (r) => <code>{r.code}</code> },
              { label: 'Aplicación', render: (r) => r.applicationName },
              { label: 'Personas', render: (r) => r.userCount },
              { label: '', render: (r) => <Button icon={Eye} href={`#/admin/roles/${r.id}`}>Ver</Button> },
            ]} />
          )}
        </Loaded>
      </Card>
    </>
  );
}

function RoleFields({ role, applications }) {
  const [form, setForm] = useState({ applicationId: role?.applicationId ?? '', code: role?.code ?? '', name: role?.name ?? '', description: role?.description ?? '' });
  const { run } = useFeedback();
  const set = (name) => (e) => setForm({ ...form, [name]: e.target.value });
  const submit = async (event) => {
    event.preventDefault();
    const saved = await run(() => (role
      ? patch(`roles/${role.id}`, { name: form.name, description: form.description })
      : post('roles', { ...form, applicationId: Number(form.applicationId) })), 'Rol guardado');
    if (saved) location.hash = `#/admin/roles/${saved.id}`;
  };
  return (
    <form className="formulario" onSubmit={submit}>
      <Field label="Aplicación">
        <select value={form.applicationId} onChange={set('applicationId')} required disabled={Boolean(role)}>
          <option value="">Elige…</option>
          {applications.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
        </select>
      </Field>
      <Field label="Código" hint="Mayúsculas, números y _"><input value={form.code} onChange={set('code')} required disabled={Boolean(role)} pattern="[A-Z][A-Z0-9_]+" maxLength={80} /></Field>
      <Field label="Nombre"><input value={form.name} onChange={set('name')} required maxLength={100} /></Field>
      <Field label="Descripción"><textarea value={form.description} onChange={set('description')} maxLength={255} /></Field>
      <div className="acciones">
        <Button type="submit" icon={Save} variant="lima">Guardar</Button>
        <Button icon={X} href="#/admin/roles">Cancelar</Button>
      </div>
    </form>
  );
}

export function RoleForm({ id }) {
  const state = useLoad(async () => ({ role: id ? await get(`roles/${id}`) : null, applications: (await get('applications')).items }), [id]);
  return (
    <>
      <PageHeader title={id ? 'Editar rol' : 'Nuevo rol'} />
      <Card><Loaded state={state}>{(data) => <RoleFields {...data} />}</Loaded></Card>
    </>
  );
}

function Matrix({ role, permissions, editable, onSaved }) {
  const [selected, setSelected] = useState(() => new Set(role.permissionIds));
  const { run } = useFeedback();
  const changed = selected.size !== role.permissionIds.length || role.permissionIds.some((p) => !selected.has(p));
  const groups = Object.groupBy(permissions, (p) => p.code.split('.')[0]);
  const toggle = (pid) => {
    const next = new Set(selected);
    next.has(pid) ? next.delete(pid) : next.add(pid);
    setSelected(next);
  };
  const save = async () => {
    const saved = await run(() => put(`roles/${role.id}/permissions`, { permissionIds: [...selected] }), 'Permisos guardados');
    if (saved) onSaved(saved);
  };
  return (
    <Card title="Permisos" actions={editable && <>
      <Button icon={RotateCcw} disabled={!changed} onClick={() => setSelected(new Set(role.permissionIds))}>Descartar</Button>
      <Button icon={Save} variant="lima" disabled={!changed} onClick={save}>Guardar</Button>
    </>}>
      <div className="mosaico">
        {Object.entries(groups).map(([resource, list]) => (
          <fieldset key={resource}>
            <legend>{resource}</legend>
            {list.map((p) => (
              <label key={p.id} className="casilla">
                <input type="checkbox" checked={selected.has(p.id)} disabled={!editable} onChange={() => toggle(p.id)} />
                <span>{p.name}<small className="tenue">{p.code}</small></span>
              </label>
            ))}
          </fieldset>
        ))}
      </div>
    </Card>
  );
}

export function RoleDetail({ id, me }) {
  const state = useLoad(async () => {
    const role = await get(`roles/${id}`);
    const permissions = me.can('permissions.read') ? (await get(`permissions?applicationId=${role.applicationId}`)).items : [];
    return { role, permissions };
  }, [id]);
  const { confirm, run } = useFeedback();
  const remove = async (role) => {
    if (!(await confirm(`Borrar el rol «${role.name}».`, 'Borrar'))) return;
    if (await run(() => del(`roles/${id}`), 'Rol borrado')) location.hash = '#/admin/roles';
  };
  return (
    <Loaded state={state}>
      {({ role, permissions }) => {
        const editable = me.can('roles.manage') && !role.isSystem;
        return (
          <>
            <PageHeader title={role.name} subtitle={`${role.applicationName} · ${role.code} · ${role.userCount} personas${role.description ? ` · ${role.description}` : ''}`}
              actions={<>
                <Button icon={ArrowLeft} href="#/admin/roles">Volver</Button>
                {editable && <Button icon={Pencil} href={`#/admin/roles/${id}/editar`}>Editar</Button>}
                {editable && <Button icon={Trash2} variant="peligro" onClick={() => remove(role)}>Borrar</Button>}
              </>} />
            {role.isSystem && <p className="tenue">Es un rol del sistema: se ve, pero no se edita.</p>}
            {me.can('permissions.read') && <Matrix role={role} permissions={permissions} editable={editable} onSaved={(r) => state.setData({ role: r, permissions })} />}
          </>
        );
      }}
    </Loaded>
  );
}

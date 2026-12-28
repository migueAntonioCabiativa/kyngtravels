import { useState } from 'react';
import { Pencil, Plus, Save, Trash2, X } from 'lucide-react';
import { del, get, patch, post } from '../api';
import { Badge, Button, Card, Field, Loaded, PageHeader, Table, useFeedback, useLoad } from '../ui';
import { AppFilter } from './Roles';

/* ---------- Permisos ---------- */
export function PermissionsList({ me }) {
  const [app, setApp] = useState('');
  const state = useLoad(() => get(`permissions${app && `?applicationId=${app}`}`), [app]);
  const { confirm, run } = useFeedback();
  const manage = me.can('permissions.manage');
  const remove = async (p) => {
    if (!(await confirm(`Borrar «${p.code}». Se quitará de todos los roles.`, 'Borrar'))) return;
    if (await run(() => del(`permissions/${p.id}`), 'Permiso borrado')) state.reload();
  };
  return (
    <>
      <PageHeader title="Permisos" subtitle="Cada permiso es una acción concreta de una aplicación."
        actions={manage && <Button icon={Plus} variant="lima" href="#/admin/permisos/nuevo">Nuevo permiso</Button>} />
      <Card>
        <AppFilter value={app} onChange={setApp} />
        <Loaded state={state}>
          {({ items }) => (
            <Table rows={items} columns={[
              { label: 'Código', render: (p) => <code>{p.code}</code> },
              { label: 'Nombre', render: (p) => p.name },
              { label: 'Aplicación', render: (p) => p.applicationName },
              { label: '', render: (p) => manage && (
                <div className="acciones">
                  <Button icon={Pencil} href={`#/admin/permisos/${p.id}`}>Editar</Button>
                  {p.applicationCode !== 'portal' && !p.code.endsWith('.access') && <Button icon={Trash2} variant="peligro" onClick={() => remove(p)}>Borrar</Button>}
                </div>) },
            ]} />
          )}
        </Loaded>
      </Card>
    </>
  );
}

function PermissionFields({ permission, applications }) {
  const [form, setForm] = useState({ applicationId: permission?.applicationId ?? '', code: permission?.code ?? '', name: permission?.name ?? '', description: permission?.description ?? '' });
  const { run } = useFeedback();
  const set = (name) => (e) => setForm({ ...form, [name]: e.target.value });
  const submit = async (event) => {
    event.preventDefault();
    const saved = await run(() => (permission
      ? patch(`permissions/${permission.id}`, { name: form.name, description: form.description })
      : post('permissions', { ...form, applicationId: Number(form.applicationId) })), 'Permiso guardado');
    if (saved) location.hash = '#/admin/permisos';
  };
  return (
    <form className="formulario" onSubmit={submit}>
      <Field label="Aplicación">
        <select value={form.applicationId} onChange={set('applicationId')} required disabled={Boolean(permission)}>
          <option value="">Elige…</option>
          {applications.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
        </select>
      </Field>
      <Field label="Código" hint="Formato recurso.accion"><input value={form.code} onChange={set('code')} required disabled={Boolean(permission)} maxLength={100} /></Field>
      <Field label="Nombre"><input value={form.name} onChange={set('name')} required maxLength={100} /></Field>
      <Field label="Descripción"><textarea value={form.description} onChange={set('description')} maxLength={255} /></Field>
      <div className="acciones">
        <Button type="submit" icon={Save} variant="lima">Guardar</Button>
        <Button icon={X} href="#/admin/permisos">Cancelar</Button>
      </div>
    </form>
  );
}

export function PermissionForm({ id }) {
  const state = useLoad(async () => ({ permission: id ? await get(`permissions/${id}`) : null, applications: (await get('applications')).items }), [id]);
  return (
    <>
      <PageHeader title={id ? 'Editar permiso' : 'Nuevo permiso'} />
      <Card><Loaded state={state}>{(data) => <PermissionFields {...data} />}</Loaded></Card>
    </>
  );
}

/* ---------- Aplicaciones ---------- */
export function ApplicationsList({ me }) {
  const state = useLoad(() => get('applications'), []);
  const manage = me.can('applications.manage');
  return (
    <>
      <PageHeader title="Aplicaciones" subtitle="Los programas que usan este acceso."
        actions={manage && <Button icon={Plus} variant="lima" href="#/admin/aplicaciones/nueva">Nueva aplicación</Button>} />
      <Card>
        <Loaded state={state}>
          {({ items }) => (
            <Table rows={items} columns={[
              { label: 'Nombre', render: (a) => a.name },
              { label: 'Código', render: (a) => <code>{a.code}</code> },
              { label: 'Descripción', render: (a) => a.description || '—' },
              { label: 'Estado', render: (a) => <Badge tone={a.isActive ? 'lima' : 'gris'}>{a.isActive ? 'Activa' : 'Inactiva'}</Badge> },
              { label: '', render: (a) => manage && <Button icon={Pencil} href={`#/admin/aplicaciones/${a.id}`}>Editar</Button> },
            ]} />
          )}
        </Loaded>
      </Card>
    </>
  );
}

function ApplicationFields({ application }) {
  const [form, setForm] = useState({ code: application?.code ?? '', name: application?.name ?? '', description: application?.description ?? '', isActive: application?.isActive ?? true });
  const { run } = useFeedback();
  const set = (name) => (e) => setForm({ ...form, [name]: e.target.value });
  const submit = async (event) => {
    event.preventDefault();
    const { code, isActive, ...rest } = form;
    const saved = await run(() => (application ? patch(`applications/${application.id}`, { ...rest, isActive }) : post('applications', { code, ...rest })), 'Aplicación guardada');
    if (saved) location.hash = '#/admin/aplicaciones';
  };
  return (
    <form className="formulario" onSubmit={submit}>
      <Field label="Código" hint="Minúsculas, números, _ y -"><input value={form.code} onChange={set('code')} required disabled={Boolean(application)} maxLength={50} /></Field>
      <Field label="Nombre"><input value={form.name} onChange={set('name')} required maxLength={100} /></Field>
      <Field label="Descripción"><textarea value={form.description} onChange={set('description')} maxLength={255} /></Field>
      {application && application.code !== 'portal' && (
        <label className="casilla"><input type="checkbox" checked={form.isActive} onChange={(e) => setForm({ ...form, isActive: e.target.checked })} /><span>Activa</span></label>
      )}
      {!application && <p className="tenue">Se crea sola su permiso de acceso. Para que salga en el inicio, registra su dirección en <code>APP_URLS</code> del servidor.</p>}
      <div className="acciones">
        <Button type="submit" icon={Save} variant="lima">Guardar</Button>
        <Button icon={X} href="#/admin/aplicaciones">Cancelar</Button>
      </div>
    </form>
  );
}

export function ApplicationForm({ id }) {
  const state = useLoad(() => (id ? get(`applications/${id}`) : Promise.resolve({})), [id]);
  return (
    <>
      <PageHeader title={id ? 'Editar aplicación' : 'Nueva aplicación'} />
      <Card><Loaded state={state}>{(application) => <ApplicationFields application={id ? application : null} />}</Loaded></Card>
    </>
  );
}

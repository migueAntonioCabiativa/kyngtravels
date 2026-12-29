import { useEffect, useState } from 'react';
import { AppWindow, ArrowLeft, Boxes, Globe, History, House, KeyRound, LayoutDashboard, LogOut, Settings, ShieldCheck, Users, UsersRound } from 'lucide-react';
import { get, post } from './api';
import { markSession } from '../lib/auth';
import { Button, Empty, ErrorState, FeedbackProvider, Loading, useFeedback } from './ui';
import Home from './pages/Home';
import Dashboard from './pages/Dashboard';
import Audit from './pages/Audit';
import { UserDetail, UserForm, UsersList } from './pages/Users';
import { RoleDetail, RoleForm, RolesList } from './pages/Roles';
import { GroupDetail, GroupForm, GroupsList } from './pages/Groups';
import { ApplicationForm, ApplicationsList, PermissionForm, PermissionsList } from './pages/Catalog';

export const SECTIONS = [
  { path: 'admin', label: 'Dashboard', icon: LayoutDashboard },
  { path: 'admin/usuarios', label: 'Usuarios', icon: Users, permission: 'users.read' },
  { path: 'admin/grupos', label: 'Grupos', icon: UsersRound, permission: 'groups.read' },
  { path: 'admin/roles', label: 'Roles', icon: ShieldCheck, permission: 'roles.read' },
  { path: 'admin/permisos', label: 'Permisos', icon: KeyRound, permission: 'permissions.read' },
  { path: 'admin/aplicaciones', label: 'Aplicaciones', icon: AppWindow, permission: 'applications.read' },
  { path: 'admin/auditoria', label: 'Auditoría', icon: History, permission: 'audit.read' },
];
const READ = [...SECTIONS.map((s) => s.permission).filter(Boolean), 'visits.read'];

// Ruta, permiso necesario y pantalla. La decisión real se toma siempre en el servidor.
const ROUTES = [
  ['', null, Home],
  ['admin', READ, Dashboard],
  ['admin/usuarios', 'users.read', UsersList],
  ['admin/usuarios/nuevo', 'users.create', UserForm],
  ['admin/usuarios/:id', 'users.read', UserDetail],
  ['admin/usuarios/:id/editar', 'users.update', UserForm],
  ['admin/grupos', 'groups.read', GroupsList],
  ['admin/grupos/nuevo', 'groups.manage', GroupForm],
  ['admin/grupos/:id', 'groups.read', GroupDetail],
  ['admin/grupos/:id/editar', 'groups.manage', GroupForm],
  ['admin/roles', 'roles.read', RolesList],
  ['admin/roles/nuevo', 'roles.manage', RoleForm],
  ['admin/roles/:id', 'roles.read', RoleDetail],
  ['admin/roles/:id/editar', 'roles.manage', RoleForm],
  ['admin/permisos', 'permissions.read', PermissionsList],
  ['admin/permisos/nuevo', 'permissions.manage', PermissionForm],
  ['admin/permisos/:id', 'permissions.manage', PermissionForm],
  ['admin/aplicaciones', 'applications.read', ApplicationsList],
  ['admin/aplicaciones/nueva', 'applications.manage', ApplicationForm],
  ['admin/aplicaciones/:id', 'applications.manage', ApplicationForm],
  ['admin/auditoria', 'audit.read', Audit],
];

function match(path) {
  const parts = path.split('/');
  for (const [pattern, permission, Page] of ROUTES) {
    const expected = pattern.split('/');
    if (expected.length !== parts.length) continue;
    let id;
    if (expected.every((e, i) => (e === ':id' ? /^\d+$/.test(parts[i]) && (id = Number(parts[i])) : e === parts[i]))) return { permission, Page, id };
  }
  return null;
}

const readHash = () => {
  const [path, query = ''] = location.hash.replace(/^#\/?/, '').split('?');
  return { path: path.replace(/\/$/, ''), query: new URLSearchParams(query) };
};

function Shell() {
  const [route, setRoute] = useState(readHash);
  const [me, setMe] = useState(null);
  const [error, setError] = useState(null);
  const { run } = useFeedback();

  useEffect(() => {
    const change = () => { setRoute(readHash()); window.scrollTo(0, 0); };
    addEventListener('hashchange', change);
    return () => removeEventListener('hashchange', change);
  }, []);
  // Se vuelve a pedir al cambiar de pantalla: un cambio de roles vale desde la siguiente petición.
  useEffect(() => {
    if (route.path === 'sin-acceso') return;
    get('auth/me').then((data) => { markSession(true); setMe(data); setError(null); }).catch(setError);
  }, [route.path]);

  const logout = () => run(async () => {
    await post('auth/logout');
    markSession(false);
    location.assign('/login');
  });

  if (route.path === 'sin-acceso' || error?.code === 'APPLICATION_ACCESS_DENIED') return (
    <div className="acceso">
      <h1>Sin acceso</h1>
      <p>Tu cuenta no tiene permiso para entrar al portal. Pide a un administrador que te lo asigne.</p>
      <Button icon={ArrowLeft} variant="lima" href="/">Volver al inicio</Button>
      <Button icon={LogOut} onClick={logout}>Cerrar sesión</Button>
    </div>
  );
  if (error && !me) return <ErrorState error={error} retry={() => location.reload()} />;
  if (!me) return <Loading />;

  const can = (permission) => !permission || (Array.isArray(permission) ? permission.some((p) => me.permissions.includes(p)) : me.permissions.includes(permission));
  const found = match(route.path);
  const inAdmin = route.path.startsWith('admin');
  const session = { ...me, can, isSuper: me.roles.includes('SUPER_ADMIN') };

  return (
    <div className="portal">
      <header className="barra">
        <a className="marca" href="#/"><img src="/inicio/logo.webp" alt="KyngTravels" /></a>
        <nav aria-label="Principal">
          <Button icon={House} variant={inAdmin ? 'texto' : 'activo'} href="#/">Inicio</Button>
          {can(READ) && <Button icon={Settings} variant={inAdmin ? 'activo' : 'texto'} href="#/admin">Administración</Button>}
        </nav>
        <div className="quien">
          <span><strong>{me.user.firstName} {me.user.lastName}</strong><small>{me.user.username}</small></span>
          <Button icon={Globe} variant="icono" href="/" aria-label="Ver la web" title="Ver la web" />
          <Button icon={LogOut} onClick={logout}>Salir</Button>
        </div>
      </header>
      <div className={inAdmin ? 'cuerpo con-lado' : 'cuerpo'}>
        {inAdmin && (
          <nav className="lado" aria-label="Administración">
            {SECTIONS.filter((s) => can(s.permission ?? READ)).map((s) => {
              const active = s.path === 'admin' ? route.path === 'admin' : route.path.startsWith(s.path);
              return <Button key={s.path} icon={s.icon} variant={active ? 'activo' : 'texto'} href={`#/${s.path}`}>{s.label}</Button>;
            })}
          </nav>
        )}
        <main key={route.path}>
          {!found ? <Empty><span>Página no encontrada. <a href="#/">Volver al inicio</a></span></Empty>
            : !can(found.permission) ? <Empty>No tienes permiso para ver esta página.</Empty>
            : <found.Page me={session} id={found.id} query={route.query} />}
        </main>
      </div>
    </div>
  );
}

export default function Portal() {
  return (
    <FeedbackProvider>
      <Shell />
    </FeedbackProvider>
  );
}

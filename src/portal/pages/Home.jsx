import { ExternalLink, Settings, AppWindow } from 'lucide-react';
import { get } from '../api';
import { Button, Empty, Loaded, PageHeader, useLoad } from '../ui';

export default function Home({ me }) {
  const state = useLoad(() => get('auth/applications'), []);
  const admin = ['users.read', 'groups.read', 'roles.read', 'permissions.read', 'applications.read', 'audit.read', 'visits.read'].some(me.can);

  return (
    <>
      <PageHeader title={`Hola, ${me.user.firstName}`} subtitle="Elige con qué quieres trabajar." />
      <Loaded state={state}>
        {({ items }) => (
          <>
            {!items.length && !admin && <Empty>No tienes aplicaciones asignadas. Pide a un administrador que te asigne acceso.</Empty>}
            {items.length > 0 && (
              <section>
                <h2>Productos y servicios</h2>
                <div className="mosaico">
                  {items.map((app) => (
                    <article className="tarjeta" key={app.code}>
                      <AppWindow size={28} />
                      <h3>{app.name}</h3>
                      <p className="tenue">{app.description}</p>
                      <Button icon={ExternalLink} href={app.url}>Abrir</Button>
                    </article>
                  ))}
                </div>
              </section>
            )}
            {admin && (
              <section>
                <h2>Configuración</h2>
                <div className="mosaico">
                  <article className="tarjeta">
                    <Settings size={28} />
                    <h3>Administración</h3>
                    <p className="tenue">Visitas de la web, usuarios, roles, permisos, aplicaciones y auditoría.</p>
                    <Button icon={Settings} variant="lima" href="#/admin">Abrir</Button>
                  </article>
                </div>
              </section>
            )}
          </>
        )}
      </Loaded>
    </>
  );
}

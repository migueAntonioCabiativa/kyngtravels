export const STATUS = { PENDING: ['Pendiente', 'sol'], ACTIVE: ['Activo', 'lima'], BLOCKED: ['Bloqueado', 'rojo'], INACTIVE: ['Inactivo', 'gris'] };

export const EVENTS = {
  AUTH_LOGIN_SUCCEEDED: 'Inicio de sesión', AUTH_LOGIN_FAILED: 'Inicio de sesión fallido', AUTH_LOGIN_DENIED: 'Acceso denegado al entrar',
  AUTH_LOGOUT: 'Cierre de sesión', AUTHZ_DENIED: 'Acción sin permiso', PASSWORD_CHANGED: 'Contraseña cambiada', PASSWORD_CHANGE_FAILED: 'Cambio de contraseña fallido',
  INVITATION_CREATED: 'Invitación generada', INVITATION_DENIED: 'Invitación rechazada', INVITATION_ACCEPTED: 'Invitación aceptada', INVITATION_ACCEPT_FAILED: 'Invitación no válida',
  SESSION_REVOKED: 'Sesión cerrada por un administrador', ADMIN_BOOTSTRAPPED: 'Primer administrador creado',
  USER_CREATED: 'Usuario creado', USER_UPDATED: 'Usuario editado', USER_STATUS_CHANGED: 'Estado de usuario cambiado', USER_ROLE_ASSIGNED: 'Rol asignado', USER_ROLE_REMOVED: 'Rol quitado',
  ROLE_CREATED: 'Rol creado', ROLE_UPDATED: 'Rol editado', ROLE_DELETED: 'Rol borrado', ROLE_PERMISSIONS_CHANGED: 'Permisos de un rol cambiados',
  PERMISSION_CREATED: 'Permiso creado', PERMISSION_UPDATED: 'Permiso editado', PERMISSION_DELETED: 'Permiso borrado',
  APPLICATION_CREATED: 'Aplicación creada', APPLICATION_UPDATED: 'Aplicación editada',
  GROUP_CREATED: 'Grupo creado', GROUP_UPDATED: 'Grupo editado', GROUP_DELETED: 'Grupo borrado', GROUP_MEMBER_ADDED: 'Persona añadida a un grupo',
  GROUP_MEMBER_REMOVED: 'Persona quitada de un grupo', GROUP_ROLE_ASSIGNED: 'Rol dado a un grupo', GROUP_ROLE_REMOVED: 'Rol quitado de un grupo',
};

export const date = (value) => (value ? new Date(value).toLocaleString('es-CO', { dateStyle: 'medium', timeStyle: 'short' }) : '—');

-- fase post: grant-runtime
GRANT SELECT, INSERT, UPDATE, DELETE ON `kyngtravels`.`applications` TO 'kyngtravels_app'@'localhost';
GRANT SELECT, INSERT, UPDATE, DELETE ON `kyngtravels`.`users` TO 'kyngtravels_app'@'localhost';
GRANT SELECT, INSERT, UPDATE, DELETE ON `kyngtravels`.`credentials` TO 'kyngtravels_app'@'localhost';
GRANT SELECT, INSERT, UPDATE, DELETE ON `kyngtravels`.`page_visits` TO 'kyngtravels_app'@'localhost';
GRANT SELECT, INSERT, UPDATE, DELETE ON `kyngtravels`.`permissions` TO 'kyngtravels_app'@'localhost';
GRANT SELECT, INSERT, UPDATE, DELETE ON `kyngtravels`.`roles` TO 'kyngtravels_app'@'localhost';
GRANT SELECT, INSERT, UPDATE, DELETE ON `kyngtravels`.`role_permissions` TO 'kyngtravels_app'@'localhost';
GRANT SELECT, INSERT, UPDATE, DELETE ON `kyngtravels`.`user_roles` TO 'kyngtravels_app'@'localhost';
GRANT SELECT, INSERT, UPDATE, DELETE ON `kyngtravels`.`sessions` TO 'kyngtravels_app'@'localhost';
GRANT SELECT, INSERT, UPDATE, DELETE ON `kyngtravels`.`user_invitations` TO 'kyngtravels_app'@'localhost';
GRANT SELECT, INSERT, UPDATE, DELETE ON `kyngtravels`.`user_groups` TO 'kyngtravels_app'@'localhost';
GRANT SELECT, INSERT, UPDATE, DELETE ON `kyngtravels`.`user_group_members` TO 'kyngtravels_app'@'localhost';
GRANT SELECT, INSERT, UPDATE, DELETE ON `kyngtravels`.`user_group_roles` TO 'kyngtravels_app'@'localhost';
GRANT SELECT, INSERT ON `kyngtravels`.`audit_logs` TO 'kyngtravels_app'@'localhost';
GRANT SELECT, INSERT, UPDATE, DELETE ON `kyngtravels`.`login_attempts` TO 'kyngtravels_app'@'localhost';
GRANT SELECT ON `kyngtravels`.`schema_migrations` TO 'kyngtravels_app'@'localhost';

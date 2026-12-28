-- fase pre: grant-backup
GRANT SELECT, LOCK TABLES, SHOW VIEW, TRIGGER, EVENT ON `kyngtravels`.* TO 'kyngtravels_backup'@'localhost';

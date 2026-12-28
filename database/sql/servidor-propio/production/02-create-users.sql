-- fase pre: create-users
CREATE USER IF NOT EXISTS 'kyngtravels_migrator'@'localhost' IDENTIFIED BY 'CHANGE_ME_migrator_xxxxxxxx';
CREATE USER IF NOT EXISTS 'kyngtravels_app'@'localhost' IDENTIFIED BY 'CHANGE_ME_app_xxxxxxxx';
CREATE USER IF NOT EXISTS 'kyngtravels_backup'@'localhost' IDENTIFIED BY 'CHANGE_ME_backup_xxxxxxxx';

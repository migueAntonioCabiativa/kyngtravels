-- fase pre: grant-migrator
ALTER USER 'kyngtravels_migrator'@'localhost' ACCOUNT UNLOCK;
GRANT CREATE, ALTER, INDEX, REFERENCES, DROP, SELECT, INSERT, UPDATE, DELETE ON `kyngtravels`.* TO 'kyngtravels_migrator'@'localhost';

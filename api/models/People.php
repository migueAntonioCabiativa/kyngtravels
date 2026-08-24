<?php

class People
{
    private PDO $db;

    public function __construct(PDO $db)
    {
        $this->db = $db;
    }

    public function getAll(): array
    {
        $sql = "
            SELECT
                *
            FROM people
        ";

        $stmt = $this->db->query($sql);

        $data = $stmt->fetchAll(PDO::FETCH_ASSOC);

        return $data;
    }

    public function findById(int $id): ?array
    {
        $sql = "
            SELECT
                *
            FROM people
            WHERE id = :id
            LIMIT 1
        ";

        $stmt = $this->db->prepare($sql);

        $stmt->execute([
            ":id" => $id
        ]);

        $user = $stmt->fetch(PDO::FETCH_ASSOC);

        return $user ?: null;
    }

    public function findByNameOrEmail(string $first_name, string $last_name, string $email): ?array
    {
        $sql = "
            SELECT
                *
            FROM people
            WHERE first_name = :first_name OR last_name = :last_name OR email = :email
            LIMIT 1
        ";

        $stmt = $this->db->prepare($sql);

        $stmt->execute([
            ":first_name" => $first_name,
            ":last_name" => $last_name,
            ":email" => $email
        ]);

        $person = $stmt->fetch(PDO::FETCH_ASSOC);

        return $person ?: null;
    }

    public function findByUsernameOrEmail(string $username, string $email): ?array
    {
        $sql = "
            SELECT
                *
            FROM people
            WHERE username = :username OR email = :email
            LIMIT 1
        ";

        $stmt = $this->db->prepare($sql);

        $stmt->execute([
            ":username" => $username,
            ":email" => $email
        ]);

        $person = $stmt->fetch(PDO::FETCH_ASSOC);

        return $person ?: null;
    }

    public function create(string $first_name, string $last_name, string $email): bool
    {
        $sql = "
            INSERT INTO people (first_name, last_name, email)
            VALUES (:first_name, :last_name, :email)
        ";
        $stmt = $this->db->prepare($sql);

        return $stmt->execute([
            ":first_name" => $first_name,
            ":last_name" => $last_name,
            ":email" => $email
        ]);
    }

    public function update(int $id, string $first_name, string $last_name, string $email): bool
    {
        $sql = "
            UPDATE people
            SET first_name = :first_name, last_name = :last_name, email = :email
            WHERE id = :id
        ";

        $stmt = $this->db->prepare($sql);

        return $stmt->execute([
            ":id" => $id,
            ":first_name" => $first_name,
            ":last_name" => $last_name,
            ":email" => $email,
        ]);
    }

    public function delete(int $id): bool
    {
        $sql = "
            DELETE FROM people
            WHERE id = :id
        ";

        $stmt = $this->db->prepare($sql);

        return $stmt->execute([
            ":id" => $id,
        ]);
    }
}

?>
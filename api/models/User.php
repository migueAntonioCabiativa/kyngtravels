<?php

class User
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
            FROM vUser_Person
        ";

        $stmt = $this->db->query($sql);

        $data = $stmt->fetchAll(PDO::FETCH_ASSOC);

        return $data;
    }

    public function findById(int $id): ?array
    {
        $sql = "
            SELECT
                id,
                user_name as username,
                first_name,
                last_name,
                created_at,
                email
            FROM user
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

    public function findByUsername(string $username): ?array
    {
        $sql = "
            SELECT
                id,
                user_name as username,
                password
            FROM user
            WHERE user_name = :username
            LIMIT 1
        ";

        $stmt = $this->db->prepare($sql);

        $stmt->execute([
            ":username" => $username
        ]);

        $user = $stmt->fetch(PDO::FETCH_ASSOC);

        return $user ?: null;
    }

    public function create(string $username, string $password, int $peopleId): bool
    {
        $sql = "
            INSERT INTO user (user_name, password, people_id)
            VALUES (:username, :password, :people_id)
        ";
        $stmt = $this->db->prepare($sql);

        return $stmt->execute([
            ":username" => $username,
            ":password" => password_hash($password, PASSWORD_DEFAULT),
            ":people_id" => $peopleId
        ]);
    }

    public function update(int $id, string $first_name, string $last_name, string $email): bool
    {
        $sql = "
            UPDATE user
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
            DELETE FROM user
            WHERE id = :id
        ";

        $stmt = $this->db->prepare($sql);

        return $stmt->execute([
            ":id" => $id,
        ]);
    }

    public function updatePassword(int $id, string $newPassword): bool
    {
        $sql = "
            UPDATE user
            SET password = :password
            WHERE id = :id
        ";

        $stmt = $this->db->prepare($sql);

        return $stmt->execute([
            ":id" => $id,
            ":password" => password_hash($newPassword, PASSWORD_DEFAULT),
        ]);
    }
}

?>
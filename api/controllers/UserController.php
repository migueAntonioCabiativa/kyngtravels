<?php

require_once __DIR__ . "/../config/database.php";
require_once __DIR__ . "/../models/User.php";
require_once __DIR__ . "/../models/People.php";

class UserController
{
    private PDO $db;
    private User $user;
    private People $people;

    public function __construct()
    {
        global $pdo;

        $this->db = $pdo;
        $this->user = new User($this->db);
        $this->people = new People($this->db);
    }

    public function procesarPeticion(string $method): void
    {
        switch ($method) {
            case 'GET':
                $data = $this->user->getAll();
                http_response_code(200);
                echo json_encode([
                    "success" => true,
                    "data" => $data
                ]);
                break;
            case 'POST':
                $data = json_decode(file_get_contents("php://input"), true);
                $username = trim($data["username"] ?? "");
                $password = $data["password"] ?? "";
                $people_id = $data["peopleId"] ?? 0;

                if (!is_array($data)) {
                    http_response_code(400);
                    echo json_encode([
                        "success" => false,
                        "message" => "JSON inválido"
                    ]);
                    break;
                }

                if ($username === "" || $password === "") {
                    http_response_code(400);
                    echo json_encode([
                        "success" => false,
                        "message" => "username y password son obligatorios"
                    ]);
                    break;
                }

                if (!is_numeric($people_id) || (int)$people_id == 0) {
                    http_response_code(400);
                    echo json_encode([
                        "success" => false,
                        "message" => "peopleId es obligatorio y debe ser un número válido"
                    ]);
                    break;
                }

                if ($this->user->findByUsername($username)) {
                    http_response_code(409);
                    echo json_encode([
                        "success" => false,
                        "message" => "El username ya existe en user"
                    ]);
                    break;
                }

                try {
                    // Primero validamos/garantizamos el registro en people, evitando duplicados.
                    $person = $this->people->findById((int)$people_id);
                    if (!$person) {
                        throw new RuntimeException("No existe un registro en people con el ID proporcionado.");
                    }

                    $created = $this->user->create($username, $password, (int)$people_id);
                    if (!$created) {
                        throw new RuntimeException("No fue posible crear el usuario.");
                    }

                    http_response_code(201);
                    echo json_encode([
                        "success" => true,
                        "message" => "Usuario creado exitosamente"
                    ]);
                } catch (PDOException $e) {
                    $isDuplicate = str_contains(strtolower($e->getMessage()), "duplicate") || (int) $e->getCode() === 23000;
                    http_response_code($isDuplicate ? 409 : 500);
                    echo json_encode([
                        "success" => false,
                        "message" => $isDuplicate
                            ? "Ya existe un registro con los mismos datos en people o user"
                            : "Error al crear usuario: " . $e->getMessage()
                    ]);
                } catch (Throwable $e) {
                    http_response_code(500);
                    echo json_encode([
                        "success" => false,
                        "message" => "Error al crear usuario: " . $e->getMessage()
                    ]);
                }
                break;
            case 'PUT':
                $data = json_decode(file_get_contents("php://input"), true);
                $id = $data["id"] ?? 0;
                $username = $data["username"] ?? "";
                $password = $data["password"] ?? "";
                $people_id = $data["people_id"] ?? 0;

                $this->user->update($id, $username, $password, (int)$people_id);
                break;
            case 'DELETE':
                $data = json_decode(file_get_contents("php://input"), true);
                $id = $data["id"] ?? 0;

                $this->user->delete($id);
                break;
            default:
                http_response_code(405);
                echo json_encode([
                    "success" => false,
                    "message" => "Método no permitido"
                ]);
                break;
        }
    }
}

?>
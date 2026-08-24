<?php

require_once __DIR__ . "/../config/database.php";
require_once __DIR__ . "/../models/People.php";

class PeopleController
{
    private PDO $db;
    private People $people;

    public function __construct()
    {
        global $pdo;

        $this->db = $pdo;
        $this->people = new People($this->db);
    }

    public function procesarPeticion(string $method): void
    {
        switch ($method) {
            case 'GET':
                $data = $this->people->getAll();
                http_response_code(200);
                echo json_encode([
                    "success" => true,
                    "data" => $data
                ]);
                break;
            case 'POST':
                $data = json_decode(file_get_contents("php://input"), true);
                $first_name = trim($data["first_name"] ?? "");
                $last_name = trim($data["last_name"] ?? "");
                $email = $data["email"] ?? "";

                if (!is_array($data)) {
                    http_response_code(400);
                    echo json_encode([
                        "success" => false,
                        "message" => "JSON inválido"
                    ]);
                    break;
                }

                if ($first_name === "" || $last_name === "" || $email === "") {
                    http_response_code(400);
                    echo json_encode([
                        "success" => false,
                        "message" => "first_name, last_name y email son obligatorios"
                    ]);
                    break;
                }


                try {
                    // Primero validamos/garantizamos el registro en people, evitando duplicados.
                    $person = $this->people->findByNameOrEmail($first_name, $last_name, $email);
                    if ($person) {
                        throw new RuntimeException("Ya existe un registro en people con el mismo nombre o email.");
                    }

                    $created = $this->people->create($first_name, $last_name, $email);
                    if (!$created) {
                        throw new RuntimeException("No fue posible crear el registro en people.");
                    }

                    http_response_code(201);
                    echo json_encode([
                        "success" => true,
                        "message" => "Registro en people creado exitosamente"
                    ]);
                } catch (PDOException $e) {
                    $isDuplicate = str_contains(strtolower($e->getMessage()), "duplicate") || (int) $e->getCode() === 23000;
                    http_response_code($isDuplicate ? 409 : 500);
                    echo json_encode([
                        "success" => false,
                        "message" => $isDuplicate
                            ? "Ya existe un registro con los mismos datos en people"
                            : "Error al crear registro en people: " . $e->getMessage()
                    ]);
                } catch (Throwable $e) {
                    http_response_code(500);
                    echo json_encode([
                        "success" => false,
                        "message" => "Error al crear registro en people: " . $e->getMessage()
                    ]);
                }
                break;
            case 'PUT':
                $data = json_decode(file_get_contents("php://input"), true);
                $id = $data["id"] ?? 0;
                $first_name = $data["first_name"] ?? "";
                $last_name = $data["last_name"] ?? "";
                $email = $data["email"] ?? "";

                $this->people->update($id, $first_name, $last_name, $email);
                break;
            case 'DELETE':
                $data = json_decode(file_get_contents("php://input"), true);
                $id = $data["id"] ?? 0;

                $this->people->delete($id);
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
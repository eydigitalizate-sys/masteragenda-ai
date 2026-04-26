<?php
// Cargar variables de entorno
require_once __DIR__ . '/env_loader.php';

// Configurar manejo de errores (seguro para producción)
error_reporting(0);
ini_set('display_errors', 0);

// Rate limiting básico para prevenir abuso
session_start();
if (!isset($_SESSION['last_request'])) {
    $_SESSION['last_request'] = time();
    $_SESSION['request_count'] = 0;
}

$currentTime = time();
$rateLimit = (int) env('RATE_LIMIT_PER_SECOND', 50);

if ($currentTime - $_SESSION['last_request'] < 1) {
    $_SESSION['request_count']++;
    if ($_SESSION['request_count'] > $rateLimit) {
        http_response_code(429);
        header('Content-Type: application/json');
        echo json_encode(['error' => 'Demasiadas solicitudes']);
        exit();
    }
} else {
    $_SESSION['last_request'] = $currentTime;
    $_SESSION['request_count'] = 1;
}

set_error_handler(function($code, $message, $file, $line) {
    header('Content-Type: application/json');
    // NO exponer detalles en producción
    echo json_encode([
        'error' => 'Error interno del servidor'
        // Sin detalles de archivo o línea
    ]);
    exit();
});

header('Content-Type: application/json');
// Cambiar * por tu dominio en producción
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: GET, POST, PUT, DELETE, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type');
header('X-Content-Type-Options: nosniff');
header('X-Frame-Options: DENY');

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(200);
    exit();
}

$dbPath = env('DB_PATH', __DIR__ . '/agenda.sqlite');

// Si DB_PATH es relativa, convertirla a absoluta
if ($dbPath[0] !== '/' && strpos($dbPath, ':') === false) {
    $dbPath = __DIR__ . '/' . $dbPath;
}

try {
    $db = new SQLite3($dbPath);
    $db->busyTimeout(5000);
    
    $db->exec('PRAGMA journal_mode=WAL');
    $db->exec('PRAGMA foreign_keys=ON');
    
    $db->exec("
        CREATE TABLE IF NOT EXISTS eventos (
            id TEXT PRIMARY KEY,
            titulo TEXT NOT NULL,
            descripcion TEXT,
            fecha TEXT NOT NULL,
            hora_inicio TEXT NOT NULL,
            hora_fin TEXT NOT NULL,
            prioridad TEXT DEFAULT 'media',
            creado_en TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            actualizado_en TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
    ");
    
    $db->exec("CREATE INDEX IF NOT EXISTS idx_fecha ON eventos(fecha)");
    $db->exec("CREATE INDEX IF NOT EXISTS idx_fecha_prioridad ON eventos(fecha, prioridad)");
    
    $db->exec("
        CREATE TABLE IF NOT EXISTS objetivos (
            id TEXT PRIMARY KEY,
            titulo TEXT NOT NULL,
            descripcion TEXT,
            tipo TEXT NOT NULL DEFAULT 'corto_plazo',
            fecha_limite TEXT,
            progreso INTEGER DEFAULT 0,
            estado TEXT DEFAULT 'activo',
            creado_en TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            actualizado_en TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
    ");
    
    $db->exec("
        CREATE TABLE IF NOT EXISTS micro_tareas (
            id TEXT PRIMARY KEY,
            objetivo_id TEXT NOT NULL,
            titulo TEXT NOT NULL,
            descripcion TEXT,
            completada INTEGER DEFAULT 0,
            orden INTEGER DEFAULT 0,
            prioridad TEXT DEFAULT 'importante',
            creado_en TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (objetivo_id) REFERENCES objetivos(id) ON DELETE CASCADE
        )
    ");
    
    $db->exec("CREATE INDEX IF NOT EXISTS idx_objetivo_tipo ON objetivos(tipo, estado)");
    $db->exec("CREATE INDEX IF NOT EXISTS idx_micro_tarea_objetivo ON micro_tareas(objetivo_id)");
    
    $db->exec("
        CREATE TABLE IF NOT EXISTS tareas_repetitivas (
            id TEXT PRIMARY KEY,
            titulo TEXT NOT NULL,
            descripcion TEXT,
            frecuencia TEXT,
            ultima_ejecucion TEXT,
            contador INTEGER DEFAULT 0,
            automatizada INTEGER DEFAULT 0,
            creado_en TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
    ");
    
    $db->exec("
        CREATE TABLE IF NOT EXISTS productividad (
            id TEXT PRIMARY KEY,
            fecha TEXT NOT NULL,
            hora_inicio TEXT NOT NULL,
            hora_fin TEXT NOT NULL,
            evento_id TEXT,
            tipo TEXT DEFAULT 'trabajo',
            distraccion INTEGER DEFAULT 0,
            creado_en TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
    ");
    
    $db->exec("CREATE INDEX IF NOT EXISTS idx_productividad_fecha ON productividad(fecha)");
    
    $db->exec("
        CREATE TABLE IF NOT EXISTS recordatorios (
            id TEXT PRIMARY KEY,
            evento_id TEXT,
            titulo TEXT NOT NULL,
            descripcion TEXT,
            fecha TEXT NOT NULL,
            hora TEXT NOT NULL,
            tipo TEXT DEFAULT 'evento',
            anticipacion INTEGER DEFAULT 60,
            repetitivo TEXT,
            activo INTEGER DEFAULT 1,
            creado_en TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
    ");
    
    $db->exec("CREATE INDEX IF NOT EXISTS idx_recordatorios_fecha ON recordatorios(fecha, hora)");
    
    $db->exec("
        CREATE TABLE IF NOT EXISTS automatizaciones (
            id TEXT PRIMARY KEY,
            tipo TEXT NOT NULL,
            condicion TEXT,
            accion TEXT,
            evento_id TEXT,
            activa INTEGER DEFAULT 1,
            ejecuciones INTEGER DEFAULT 0,
            creado_en TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
    ");
    
    $db->exec("CREATE INDEX IF NOT EXISTS idx_automatizaciones_tipo ON automatizaciones(tipo, activa)");
    
    $db->exec("
        CREATE TABLE IF NOT EXISTS pausas (
            id TEXT PRIMARY KEY,
            fecha TEXT NOT NULL,
            hora TEXT NOT NULL,
            tipo TEXT DEFAULT 'activa',
            duracion INTEGER DEFAULT 5,
            completada INTEGER DEFAULT 0,
            creado_en TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
    ");
    
    $db->exec("CREATE INDEX IF NOT EXISTS idx_pausas_fecha ON pausas(fecha)");
    
    $db->exec("
        CREATE TABLE IF NOT EXISTS historial_ia (
            id TEXT PRIMARY KEY,
            tipo TEXT NOT NULL,
            datos TEXT,
            creado_en TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
    ");
    
    $db->exec("CREATE INDEX IF NOT EXISTS idx_historial_ia_tipo ON historial_ia(tipo)");
    
    $db->exec("
        CREATE TABLE IF NOT EXISTS usuarios (
            id TEXT PRIMARY KEY,
            email TEXT UNIQUE,
            nombre TEXT,
            password TEXT NOT NULL,
            plan TEXT DEFAULT 'gratis',
            fecha_registro TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            ultima_actividad TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            api_key TEXT,
            token_sesion TEXT
        )
    ");
    
    $db->exec("
        CREATE TABLE IF NOT EXISTS suscripciones (
            id TEXT PRIMARY KEY,
            usuario_id TEXT NOT NULL,
            plan TEXT NOT NULL,
            precio REAL,
            fecha_inicio TEXT,
            fecha_fin TEXT,
            activa INTEGER DEFAULT 1,
            metodo_pago TEXT,
            creado_en TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (usuario_id) REFERENCES usuarios(id)
        )
    ");
    
    $db->exec("CREATE INDEX IF NOT EXISTS idx_suscripciones_usuario ON suscripciones(usuario_id, activa)");
    
    $db->exec("
        CREATE TABLE IF NOT EXISTS tareas (
            id TEXT PRIMARY KEY,
            titulo TEXT NOT NULL,
            descripcion TEXT,
            prioridad TEXT DEFAULT 'importante',
            estado TEXT DEFAULT 'pendiente',
            categoria TEXT,
            fecha_limite TEXT,
            evento_relacionado TEXT,
            repetitiva INTEGER DEFAULT 0,
            contador_ejecuciones INTEGER DEFAULT 0,
            automatizada INTEGER DEFAULT 0,
            creada_en TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            actualizada_en TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            completada_en TIMESTAMP
        )
    ");
    
    $db->exec("CREATE INDEX IF NOT EXISTS idx_tareas_prioridad ON tareas(prioridad, estado)");
    $db->exec("CREATE INDEX IF NOT EXISTS idx_tareas_fecha ON tareas(fecha_limite)");
    
    // Tablas para escalabilidad futura
    $db->exec("
        CREATE TABLE IF NOT EXISTS equipos_usuarios (
            id TEXT PRIMARY KEY,
            equipo_id TEXT NOT NULL,
            usuario_id TEXT NOT NULL,
            rol TEXT DEFAULT 'miembro',
            nombre TEXT NOT NULL,
            email TEXT,
            activo INTEGER DEFAULT 1,
            creado_en TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
    ");
    
    $db->exec("
        CREATE TABLE IF NOT EXISTS finanzas_personales (
            id TEXT PRIMARY KEY,
            tipo TEXT NOT NULL,
            categoria TEXT,
            monto REAL NOT NULL,
            descripcion TEXT,
            fecha TEXT NOT NULL,
            proyecto_relacionado TEXT,
            creada_en TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
    ");
    
    $db->exec("
        CREATE TABLE IF NOT EXISTS decisiones_estrategicas (
            id TEXT PRIMARY KEY,
            titulo TEXT NOT NULL,
            descripcion TEXT,
            contexto TEXT,
            opciones TEXT,
            decision_final TEXT,
            impacto TEXT,
            fecha_decision TEXT,
            resultado TEXT,
            creada_en TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
    ");
    
    $db->exec("
        CREATE TABLE IF NOT EXISTS proyectos_emprendedores (
            id TEXT PRIMARY KEY,
            nombre TEXT NOT NULL,
            descripcion TEXT,
            tipo_negocio TEXT,
            etapa TEXT DEFAULT 'idea',
            objetivos TEXT,
            metrics TEXT,
            presupuesto REAL,
            fecha_inicio TEXT,
            fecha_fin TEXT,
            activo INTEGER DEFAULT 1,
            creado_en TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
    ");
    
    $db->exec("CREATE INDEX IF NOT EXISTS idx_equipos ON equipos_usuarios(equipo_id)");
    $db->exec("CREATE INDEX IF NOT EXISTS idx_finanzas_fecha ON finanzas_personales(fecha)");
    $db->exec("CREATE INDEX IF NOT EXISTS idx_decisiones_fecha ON decisiones_estrategicas(fecha_decision)");
    $db->exec("CREATE INDEX IF NOT EXISTS idx_proyectos_tipo ON proyectos_emprendedores(tipo_negocio)");
    
    // Migración segura: verificar columnas antes de agregar
    $columnasEventos = [];
    $result = $db->query("PRAGMA table_info(eventos)");
    while ($row = $result->fetchArray(SQLITE3_ASSOC)) {
        $columnasEventos[] = $row['name'];
    }
    
    if (!in_array('completada', $columnasEventos)) {
        $db->exec("ALTER TABLE eventos ADD COLUMN completada INTEGER DEFAULT 0");
    }
    
    if (!in_array('tiempo_preparacion', $columnasEventos)) {
        $db->exec("ALTER TABLE eventos ADD COLUMN tiempo_preparacion INTEGER DEFAULT 0");
    }
    
    $columnasUsuarios = [];
    $result = $db->query("PRAGMA table_info(usuarios)");
    while ($row = $result->fetchArray(SQLITE3_ASSOC)) {
        $columnasUsuarios[] = $row['name'];
    }
    
    if (!in_array('password', $columnasUsuarios)) {
        $db->exec("ALTER TABLE usuarios ADD COLUMN password TEXT NOT NULL DEFAULT ''");
    }
    
    if (!in_array('token_sesion', $columnasUsuarios)) {
        $db->exec("ALTER TABLE usuarios ADD COLUMN token_sesion TEXT");
    }
    
    // Índices adicionales para optimización (después de migración)
    $db->exec("CREATE INDEX IF NOT EXISTS idx_usuarios_email ON usuarios(email)");
    $db->exec("CREATE INDEX IF NOT EXISTS idx_usuarios_token ON usuarios(token_sesion)");
    $db->exec("CREATE INDEX IF NOT EXISTS idx_eventos_estado ON eventos(completada, fecha)");
    $db->exec("CREATE INDEX IF NOT EXISTS idx_tareas_estado ON tareas(estado, prioridad)");
    $db->exec("CREATE INDEX IF NOT EXISTS idx_objetivos_estado ON objetivos(estado, fecha_limite)");
    $db->exec("CREATE INDEX IF NOT EXISTS idx_recordatorios_activos ON recordatorios(activo, fecha, hora)");
    
    // Optimización de rendimiento
    $db->exec("PRAGMA cache_size = -2000");
    $db->exec("PRAGMA temp_store = MEMORY");
    $db->exec("PRAGMA synchronous = NORMAL");
    
} catch (Exception $e) {
    http_response_code(500);
    header('Content-Type: application/json');
    echo json_encode(['error' => 'Error de base de datos: ' . $e->getMessage()]);
    exit();
}

$method = $_SERVER['REQUEST_METHOD'];
$action = isset($_GET['action']) ? $_GET['action'] : '';

try {
    if ($method === 'POST' && $action === 'registro') {
        $data = json_decode(file_get_contents('php://input'), true);
        
        if (empty($data['email']) || empty($data['password']) || empty($data['nombre'])) {
            throw new Exception('Email, contraseña y nombre son requeridos');
        }
        
        if (strlen($data['password']) < 6) {
            throw new Exception('La contraseña debe tener al menos 6 caracteres');
        }
        
        $stmt = $db->prepare("SELECT COUNT(*) FROM usuarios WHERE email = :email");
        $stmt->bindValue(':email', $data['email'], SQLITE3_TEXT);
        $result = $stmt->execute();
        $row = $result->fetchArray();
        $emailExistente = $row[0];
        
        if ($emailExistente > 0) {
            throw new Exception('El email ya está registrado');
        }
        
        $id = 'user_' . time() . '_' . substr(md5(uniqid()), 0, 8);
        $passwordHash = password_hash($data['password'], PASSWORD_DEFAULT);
        $tokenSesion = bin2hex(random_bytes(32));
        
        $stmt = $db->prepare("
            INSERT INTO usuarios (id, email, nombre, password, plan, token_sesion)
            VALUES (:id, :email, :nombre, :password, 'gratis', :token)
        ");
        $stmt->bindValue(':id', $id, SQLITE3_TEXT);
        $stmt->bindValue(':email', $data['email'], SQLITE3_TEXT);
        $stmt->bindValue(':nombre', $data['nombre'], SQLITE3_TEXT);
        $stmt->bindValue(':password', $passwordHash, SQLITE3_TEXT);
        $stmt->bindValue(':token', $tokenSesion, SQLITE3_TEXT);
        
        $result = $stmt->execute();
        
        if ($result) {
            setcookie('session_token', $tokenSesion, time() + (86400 * 30), '/');
            echo json_encode([
                'success' => true,
                'message' => 'Usuario registrado exitosamente',
                'data' => [
                    'id' => $id,
                    'email' => $data['email'],
                    'nombre' => $data['nombre'],
                    'plan' => 'gratis'
                ]
            ]);
        } else {
            throw new Exception('Error al registrar usuario');
        }
        
    } elseif ($method === 'POST' && $action === 'login') {
        $data = json_decode(file_get_contents('php://input'), true);
        
        if (empty($data['email']) || empty($data['password'])) {
            throw new Exception('Email y contraseña son requeridos');
        }
        
        $stmt = $db->prepare("SELECT * FROM usuarios WHERE email = :email");
        $stmt->bindValue(':email', $data['email'], SQLITE3_TEXT);
        $result = $stmt->execute();
        $usuario = $result->fetchArray(SQLITE3_ASSOC);
        
        if (!$usuario || !password_verify($data['password'], $usuario['password'])) {
            throw new Exception('Email o contraseña incorrectos');
        }
        
        $tokenSesion = bin2hex(random_bytes(32));
        
        $stmt = $db->prepare("
            UPDATE usuarios 
            SET token_sesion = :token, ultima_actividad = CURRENT_TIMESTAMP
            WHERE id = :id
        ");
        $stmt->bindValue(':token', $tokenSesion, SQLITE3_TEXT);
        $stmt->bindValue(':id', $usuario['id'], SQLITE3_TEXT);
        $stmt->execute();
        
        setcookie('session_token', $tokenSesion, time() + (86400 * 30), '/');
        
        echo json_encode([
            'success' => true,
            'message' => 'Login exitoso',
            'data' => [
                'id' => $usuario['id'],
                'email' => $usuario['email'],
                'nombre' => $usuario['nombre'],
                'plan' => $usuario['plan']
            ]
        ]);
        
    } elseif ($method === 'GET' && $action === 'verificar_sesion') {
        $sessionToken = $_COOKIE['session_token'] ?? null;
        
        if (!$sessionToken) {
            echo json_encode([
                'success' => true,
                'auth' => false,
                'message' => 'No hay sesión activa'
            ]);
            exit;
        }
        
        $stmt = $db->prepare("SELECT id, email, nombre, plan FROM usuarios WHERE token_sesion = :token");
        $stmt->bindValue(':token', $sessionToken, SQLITE3_TEXT);
        $result = $stmt->execute();
        $usuario = $result->fetchArray(SQLITE3_ASSOC);
        
        if ($usuario) {
            echo json_encode([
                'success' => true,
                'auth' => true,
                'data' => $usuario
            ]);
        } else {
            echo json_encode([
                'success' => true,
                'auth' => false,
                'message' => 'Sesión inválida'
            ]);
        }
        
    } elseif ($method === 'POST' && $action === 'logout') {
        $sessionToken = $_COOKIE['session_token'] ?? null;
        
        if ($sessionToken) {
            $stmt = $db->prepare("UPDATE usuarios SET token_sesion = NULL WHERE token_sesion = :token");
            $stmt->bindValue(':token', $sessionToken, SQLITE3_TEXT);
            $stmt->execute();
        }
        
        setcookie('session_token', '', time() - 3600, '/');
        
        echo json_encode([
            'success' => true,
            'message' => 'Sesión cerrada correctamente'
        ]);
        
    } elseif ($method === 'GET' && $action === 'by_date') {
        $fecha = $_GET['fecha'] ?? null;
        if (!$fecha) {
            throw new Exception('Fecha requerida');
        }
        $stmt = $db->prepare("SELECT * FROM eventos WHERE fecha = :fecha ORDER BY hora_inicio ASC");
        $stmt->bindValue(':fecha', $fecha, SQLITE3_TEXT);
        $result = $stmt->execute();
        
        $eventos = [];
        while ($row = $result->fetchArray(SQLITE3_ASSOC)) {
            $eventos[] = $row;
        }
        
        echo json_encode(['success' => true, 'data' => $eventos]);
        
    } elseif ($method === 'GET' && $action === 'by_range') {
        $fecha_inicio = $_GET['fecha_inicio'] ?? null;
        $fecha_fin = $_GET['fecha_fin'] ?? null;
        if (!$fecha_inicio || !$fecha_fin) {
            throw new Exception('Rango de fechas requerido');
        }
        $stmt = $db->prepare("SELECT * FROM eventos WHERE fecha BETWEEN :fecha_inicio AND :fecha_fin ORDER BY fecha ASC, hora_inicio ASC");
        $stmt->bindValue(':fecha_inicio', $fecha_inicio, SQLITE3_TEXT);
        $stmt->bindValue(':fecha_fin', $fecha_fin, SQLITE3_TEXT);
        $result = $stmt->execute();
        
        $eventos = [];
        while ($row = $result->fetchArray(SQLITE3_ASSOC)) {
            $eventos[] = $row;
        }
        
        echo json_encode(['success' => true, 'data' => $eventos]);
        
    } elseif ($method === 'GET' && $action === 'objetivos') {
        $tipo = $_GET['tipo'] ?? null;
        if ($tipo) {
            $stmt = $db->prepare("SELECT * FROM objetivos WHERE tipo = :tipo AND estado = 'activo' ORDER BY fecha_limite ASC");
            $stmt->bindValue(':tipo', $tipo, SQLITE3_TEXT);
            $result = $stmt->execute();
        } else {
            $result = $db->query("SELECT * FROM objetivos WHERE estado = 'activo' ORDER BY fecha_limite ASC");
        }
        
        $objetivos = [];
        while ($row = $result->fetchArray(SQLITE3_ASSOC)) {
            $objetivos[] = $row;
        }
        
        echo json_encode(['success' => true, 'data' => $objetivos]);
        
    } elseif ($method === 'GET' && $action === 'micro_tareas') {
        $objetivoId = $_GET['objetivo_id'] ?? null;
        if (!$objetivoId) {
            throw new Exception('objetivo_id requerido');
        }
        
        $stmt = $db->prepare("SELECT * FROM micro_tareas WHERE objetivo_id = :objetivo_id ORDER BY orden ASC");
        $stmt->bindValue(':objetivo_id', $objetivoId, SQLITE3_TEXT);
        $result = $stmt->execute();
        
        $tareas = [];
        while ($row = $result->fetchArray(SQLITE3_ASSOC)) {
            $tareas[] = $row;
        }
        
        echo json_encode(['success' => true, 'data' => $tareas]);
        
    } elseif ($method === 'GET' && $action === 'tareas_repetitivas') {
        $result = $db->query("SELECT * FROM tareas_repetitivas ORDER BY contador DESC");
        
        $tareas = [];
        while ($row = $result->fetchArray(SQLITE3_ASSOC)) {
            $tareas[] = $row;
        }
        
        echo json_encode(['success' => true, 'data' => $tareas]);
        
    } elseif ($method === 'GET' && $action === 'recordatorios_activos') {
        $ahora = new DateTime();
        $fechaActual = $ahora->format('Y-m-d');
        $horaActual = $ahora->format('H:i');
        $horaLimite = $ahora->modify('+2 hours')->format('H:i');
        
        $stmt = $db->prepare("
            SELECT r.*, e.titulo as evento_titulo, e.descripcion as evento_desc
            FROM recordatorios r
            LEFT JOIN eventos e ON r.evento_id = e.id
            WHERE r.fecha = :fecha 
            AND r.hora BETWEEN :hora_actual AND :hora_limite
            AND r.activo = 1
            ORDER BY r.hora ASC
        ");
        $stmt->bindValue(':fecha', $fechaActual, SQLITE3_TEXT);
        $stmt->bindValue(':hora_actual', $horaActual, SQLITE3_TEXT);
        $stmt->bindValue(':hora_limite', $horaLimite, SQLITE3_TEXT);
        $result = $stmt->execute();
        
        $recordatorios = [];
        while ($row = $result->fetchArray(SQLITE3_ASSOC)) {
            $recordatorios[] = $row;
        }
        
        echo json_encode(['success' => true, 'data' => $recordatorios, 'hora_actual' => $horaActual]);
        
    } elseif ($method === 'GET' && $action === 'verificar_tareas_pendientes') {
        $ahora = new DateTime();
        $fechaActual = $ahora->format('Y-m-d');
        $horaActual = $ahora->format('H:i');
        
        $stmt = $db->prepare("
            SELECT * FROM eventos
            WHERE fecha < :fecha
            AND completada = 0
            AND hora_fin < :hora
            ORDER BY fecha ASC, hora_fin ASC
        ");
        $stmt->bindValue(':fecha', $fechaActual, SQLITE3_TEXT);
        $stmt->bindValue(':hora', $horaActual, SQLITE3_TEXT);
        $result = $stmt->execute();
        
        $tareasPendientes = [];
        while ($row = $result->fetchArray(SQLITE3_ASSOC)) {
            $tareasPendientes[] = $row;
        }
        
        echo json_encode(['success' => true, 'data' => $tareasPendientes]);
        
    } elseif ($method === 'POST' && $action === 'reprogramar_tarea') {
        $data = json_decode(file_get_contents('php://input'), true);
        
        if (empty($data['id']) || empty($data['nueva_fecha']) || empty($data['nueva_hora'])) {
            throw new Exception('Datos incompletos');
        }

        $stmt = $db->prepare("
            UPDATE eventos 
            SET fecha = :nueva_fecha, 
                hora_inicio = :nueva_hora,
                actualizado_en = CURRENT_TIMESTAMP
            WHERE id = :id
        ");
        $stmt->bindValue(':id', $data['id'], SQLITE3_TEXT);
        $stmt->bindValue(':nueva_fecha', $data['nueva_fecha'], SQLITE3_TEXT);
        $stmt->bindValue(':nueva_hora', $data['nueva_hora'], SQLITE3_TEXT);
        
        $result = $stmt->execute();
        
        if ($result) {
            $recordatorioId = 'rec_auto_' . time();
            $horaEvento = $data['nueva_hora'];
            $horaRecordatorio = date('H:i', strtotime($horaEvento) - 3600);
            
            if ($horaRecordatorio >= '00:00') {
                $stmtRec = $db->prepare("
                    INSERT INTO recordatorios (id, evento_id, titulo, descripcion, fecha, hora, tipo, anticipacion)
                    VALUES (:id, :evento_id, :titulo, :descripcion, :fecha, :hora, 'reprogramado', 60)
                ");
                $stmtRec->bindValue(':id', $recordatorioId, SQLITE3_TEXT);
                $stmtRec->bindValue(':evento_id', $data['id'], SQLITE3_TEXT);
                $stmtRec->bindValue(':titulo', '🔄 Tarea reprogramada', SQLITE3_TEXT);
                $stmtRec->bindValue(':descripcion', 'Esta tarea fue reprogramada automáticamente', SQLITE3_TEXT);
                $stmtRec->bindValue(':fecha', $data['nueva_fecha'], SQLITE3_TEXT);
                $stmtRec->bindValue(':hora', $horaRecordatorio, SQLITE3_TEXT);
                $stmtRec->execute();
            }
            
            echo json_encode(['success' => true, 'message' => 'Tarea reprogramada exitosamente']);
        } else {
            throw new Exception('Error al reprogramar la tarea');
        }
        
    } elseif ($method === 'POST' && $action === 'activar_automatizacion') {
        $data = json_decode(file_get_contents('php://input'), true);
        
        if (empty($data['tipo'])) {
            throw new Exception('Tipo de automatización requerido');
        }

        $id = 'auto_' . time();
        
        $stmt = $db->prepare("
            INSERT INTO automatizaciones (id, tipo, condicion, accion, activa)
            VALUES (:id, :tipo, :condicion, :accion, 1)
        ");
        $stmt->bindValue(':id', $id, SQLITE3_TEXT);
        $stmt->bindValue(':tipo', $data['tipo'], SQLITE3_TEXT);
        $stmt->bindValue(':condicion', $data['condicion'] ?? '', SQLITE3_TEXT);
        $stmt->bindValue(':accion', $data['accion'] ?? '', SQLITE3_TEXT);
        
        $result = $stmt->execute();
        
        if ($result) {
            echo json_encode(['success' => true, 'message' => 'Automatización activada']);
        } else {
            throw new Exception('Error al activar la automatización');
        }
        
    } elseif ($method === 'GET' && $action === 'automatizaciones_activas') {
        $result = $db->query("SELECT * FROM automatizaciones WHERE activa = 1 ORDER BY ejecuciones DESC");
        
        $automatizaciones = [];
        while ($row = $result->fetchArray(SQLITE3_ASSOC)) {
            $automatizaciones[] = $row;
        }
        
        echo json_encode(['success' => true, 'data' => $automatizaciones]);
        
    } elseif ($method === 'POST' && $action === 'bloquear_tiempo_preparacion') {
        $data = json_decode(file_get_contents('php://input'), true);
        
        if (empty($data['evento_id']) || empty($data['minutos'])) {
            throw new Exception('Datos incompletos');
        }

        $stmt = $db->prepare("SELECT * FROM eventos WHERE id = :id");
        $stmt->bindValue(':id', $data['evento_id'], SQLITE3_TEXT);
        $evento = $stmt->execute()->fetchArray(SQLITE3_ASSOC);
        
        if (!$evento) {
            throw new Exception('Evento no encontrado');
        }
        
        $horaPreparacion = date('H:i', strtotime($evento['hora_inicio']) - ($data['minutos'] * 60));
        
        $idPreparacion = 'prep_' . time();
        $stmt = $db->prepare("
            INSERT INTO eventos (id, titulo, descripcion, fecha, hora_inicio, hora_fin, prioridad, tiempo_preparacion)
            VALUES (:id, :titulo, :descripcion, :fecha, :hora_inicio, :hora_fin, :prioridad, 1)
        ");
        $stmt->bindValue(':id', $idPreparacion, SQLITE3_TEXT);
        $stmt->bindValue(':titulo', '🔒 Preparación: ' . $evento['titulo'], SQLITE3_TEXT);
        $stmt->bindValue(':descripcion', 'Tiempo de preparación automática', SQLITE3_TEXT);
        $stmt->bindValue(':fecha', $evento['fecha'], SQLITE3_TEXT);
        $stmt->bindValue(':hora_inicio', $horaPreparacion, SQLITE3_TEXT);
        $stmt->bindValue(':hora_fin', $evento['hora_inicio'], SQLITE3_TEXT);
        $stmt->bindValue(':prioridad', $evento['prioridad'], SQLITE3_TEXT);
        
        $result = $stmt->execute();
        
        if ($result) {
            echo json_encode(['success' => true, 'message' => 'Tiempo de preparación bloqueado']);
        } else {
            throw new Exception('Error al bloquear tiempo de preparación');
        }
        
    } elseif ($method === 'POST' && $action === 'marcar_recordatorio_visto') {
        $data = json_decode(file_get_contents('php://input'), true);
        
        if (empty($data['id'])) {
            throw new Exception('ID de recordatorio requerido');
        }

        $stmt = $db->prepare("UPDATE recordatorios SET activo = 0 WHERE id = :id");
        $stmt->bindValue(':id', $data['id'], SQLITE3_TEXT);
        
        $result = $stmt->execute();
        
        if ($result) {
            echo json_encode(['success' => true, 'message' => 'Recordatorio marcado como visto']);
        } else {
            throw new Exception('Error al actualizar el recordatorio');
        }
        
    } elseif ($method === 'GET' && $action === 'ia_prediccion_tarea') {
        $titulo = $_GET['titulo'] ?? '';
        
        $stmt = $db->prepare("
            SELECT fecha, hora_inicio, hora_fin,
                   JULIANDAY(fecha || ' ' || hora_fin) - JULIANDAY(fecha || ' ' || hora_inicio) as duracion
            FROM eventos
            WHERE titulo LIKE :titulo
            ORDER BY fecha DESC
            LIMIT 10
        ");
        $stmt->bindValue(':titulo', '%' . $titulo . '%', SQLITE3_TEXT);
        $result = $stmt->execute();
        
        $historial = [];
        while ($row = $result->fetchArray(SQLITE3_ASSOC)) {
            $historial[] = $row;
        }
        
        if (count($historial) >= 2) {
            $duracionPromedio = array_sum(array_column($historial, 'duracion')) / count($historial);
            $horaMasFrecuente = calcularHoraMasFrecuente($historial);
            $diaSemanaMasFrecuente = calcularDiaSemanaFrecuente($db, $titulo);
            
            $prediccion = [
                'duracion_estimada' => round($duracionPromedio * 60) . ' minutos',
                'hora_recomendada' => $horaMasFrecuente,
                'dia_recomendado' => $diaSemanaMasFrecuente,
                'confianza' => count($historial) >= 5 ? 'alta' : 'media'
            ];
        } else {
            $prediccion = [
                'duracion_estimada' => '30 minutos',
                'hora_recomendada' => '09:00',
                'dia_recomendado' => 'lunes',
                'confianza' => 'baja',
                'mensaje' => 'Necesito más datos para predecir mejor'
            ];
        }
        
        echo json_encode(['success' => true, 'data' => $prediccion]);
        
    } elseif ($method === 'POST' && $action === 'ia_registrar_ejecucion') {
        $data = json_decode(file_get_contents('php://input'), true);
        
        $id = 'ia_' . time();
        $stmt = $db->prepare("
            INSERT INTO historial_ia (id, tipo, datos)
            VALUES (:id, :tipo, :datos)
        ");
        $stmt->bindValue(':id', $id, SQLITE3_TEXT);
        $stmt->bindValue(':tipo', $data['tipo'], SQLITE3_TEXT);
        $stmt->bindValue(':datos', json_encode($data), SQLITE3_TEXT);
        
        $result = $stmt->execute();
        
        if ($result) {
            echo json_encode(['success' => true]);
        } else {
            throw new Exception('Error registrando ejecución');
        }
        
    } elseif ($method === 'GET' && $action === 'ia_mejor_momento') {
        $fecha = $_GET['fecha'] ?? date('Y-m-d');
        $duracion = $_GET['duracion'] ?? 60;
        
        $stmt = $db->prepare("
            SELECT hora_inicio, hora_fin
            FROM eventos
            WHERE fecha = :fecha
            ORDER BY hora_inicio
        ");
        $stmt->bindValue(':fecha', $fecha, SQLITE3_TEXT);
        $result = $stmt->execute();
        
        $ocupado = [];
        while ($row = $result->fetchArray(SQLITE3_ASSOC)) {
            $ocupado[] = [
                'inicio' => $row['hora_inicio'],
                'fin' => $row['hora_fin']
            ];
        }
        
        $mejorMomento = encontrarMejorMomento($ocupado, $duracion);
        
        echo json_encode(['success' => true, 'data' => $mejorMomento]);
        
    } elseif ($method === 'GET' && $action === 'ia_aprendizaje') {
        $stmt = $db->prepare("
            SELECT tipo, COUNT(*) as cantidad
            FROM historial_ia
            GROUP BY tipo
            ORDER BY cantidad DESC
        ");
        $result = $stmt->execute();
        
        $aprendizaje = [];
        while ($row = $result->fetchArray(SQLITE3_ASSOC)) {
            $aprendizaje[] = $row;
        }
        
        $rutinas = detectarRutinas($db);
        
        echo json_encode(['success' => true, 'data' => ['aprendizaje' => $aprendizaje, 'rutinas' => $rutinas]]);
        
    } elseif ($method === 'POST' && $action === 'ia_responder') {
        $data = json_decode(file_get_contents('php://input'), true);
        
        if (empty($data['mensaje'])) {
            throw new Exception('Mensaje requerido');
        }
        
        $mensaje = strtolower($data['mensaje']);
        $respuesta = '';
        
        // Respuestas inteligentes basadas en palabras clave
        if (strpos($mensaje, 'qué debo hacer') !== false || strpos($mensaje, 'que debo hacer') !== false) {
            $stmt = $db->prepare("
                SELECT COUNT(*) as pendientes FROM tareas WHERE estado = 'pendiente'
            ");
            $result = $stmt->execute();
            $row = $result->fetchArray(SQLITE3_ASSOC);
            
            $respuesta = "📋 Tienes **{$row['pendientes']} tareas pendientes**. ";
            
            if ($row['pendientes'] > 0) {
                $stmt2 = $db->prepare("
                    SELECT titulo, prioridad FROM tareas 
                    WHERE estado = 'pendiente' 
                    ORDER BY 
                        CASE prioridad 
                            WHEN 'urgente' THEN 1 
                            WHEN 'importante' THEN 2 
                            WHEN 'delegable' THEN 3 
                        END
                    LIMIT 3
                ");
                $result2 = $stmt2->execute();
                $tareas = [];
                while ($row2 = $result2->fetchArray(SQLITE3_ASSOC)) {
                    $tareas[] = "- {$row2['titulo']} ({$row2['prioridad']})";
                }
                $respuesta .= "\n\n**Tus prioridades:**\n" . implode("\n", $tareas);
            }
        } elseif (strpos($mensaje, 'optimiza') !== false || strpos($mensaje, 'optimizar') !== false) {
            $horaActual = date('H');
            
            if ($horaActual >= 8 && $horaActual < 12) {
                $respuesta = "🌅 **Mañana - Hora de máxima productividad**\n\n";
                $respuesta .= "• Programa las tareas más importantes entre 8:00 y 12:00\n";
                $respuesta .= "• Evita reuniones innecesarias\n";
                $respuesta .= "• Usa la técnica Pomodoro (25 min trabajo + 5 min descanso)";
            } elseif ($horaActual >= 12 && $horaActual < 14) {
                $respuesta = "🍽️ **Hora de almuerzo**\n\n";
                $respuesta .= "• Toma un descanso de al menos 30 minutos\n";
                $respuesta .= "• Sal a caminar o haz ejercicio ligero\n";
                $respuesta .= "• Vuelve renovado para la tarde";
            } elseif ($horaActual >= 14 && $horaActual < 18) {
                $respuesta = "📊 **Tarde - Productividad moderada**\n\n";
                $respuesta .= "• Buen momento para reuniones colaborativas\n";
                $respuesta .= "• Revisa emails y comunicaciones\n";
                $respuesta .= "• Organiza el trabajo de mañana";
            } else {
                $respuesta = "🌙 **Noche - Tiempo de descanso**\n\n";
                $respuesta .= "• Evita trabajar hasta tarde\n";
                $respuesta .= "• Planifica mañana antes de terminar\n";
                $respuesta .= "• El descanso es parte de la productividad";
            }
        } elseif (strpos($mensaje, 'atrasado') !== false || strpos($mensaje, 'atraso') !== false || strpos($mensaje, 'reorganiza') !== false) {
            $respuesta = "⚡ **Reorganización de emergencia**\n\n";
            $respuesta .= "1. **Identifica las 3 tareas más importantes** del día\n";
            $respuesta .= "2. **Reprograma todo lo demás** para mañana o la semana\n";
            $respuesta .= "3. **Elimina o delega** lo que no sea esencial\n";
            $respuesta .= "4. **Concéntrate en una cosa a la vez**\n\n";
            $respuesta .= "¿Quieres que reorganice tu agenda automáticamente?";
        } elseif (strpos($mensaje, 'hola') !== false || strpos($mensaje, 'buenos') !== false) {
            $respuesta = "¡Hola! 👋 Soy tu asistente de productividad IA. ";
            $respuesta .= "Puedo ayudarte a:\n\n";
            $respuesta .= "• 📋 Priorizar tus tareas\n";
            $respuesta .= "• ⏰ Optimizar tu día\n";
            $respuesta .= "• 📊 Analizar tu productividad\n";
            $respuesta .= "• 💡 Darte consejos personalizados\n\n";
            $respuesta .= "¿Qué necesitas hoy?";
        } else {
            $respuesta = "🤖 Entiendo tu consulta. Aquí van algunos consejos:\n\n";
            $respuesta .= "**Regla de productividad 80/20:**\n";
            $respuesta .= "El 20% de tus tareas generan el 80% de resultados. ";
            $respuesta .= "Identifica cuáles son y priorítalas.\n\n";
            $respuesta .= "**Técnica recomendada:**\n";
            $respuesta .= "• Trabaja en bloques de 90 minutos\n";
            $respuesta .= "• Descansa 15-20 minutos entre bloques\n";
            $respuesta .= "• Máximo 3 tareas importantes por día\n\n";
            $respuesta .= "¿Quieres que analice tu agenda y te dé consejos específicos?";
        }
        
        // Guardar en historial de IA
        $id = 'ia_' . time();
        $stmt = $db->prepare("
            INSERT INTO historial_ia (id, tipo, datos)
            VALUES (:id, :tipo, :datos)
        ");
        $stmt->bindValue(':id', $id, SQLITE3_TEXT);
        $stmt->bindValue(':tipo', 'consulta_asistente', SQLITE3_TEXT);
        $stmt->bindValue(':datos', json_encode(['mensaje' => $data['mensaje'], 'respuesta' => $respuesta]), SQLITE3_TEXT);
        $stmt->execute();
        
        echo json_encode(['success' => true, 'respuesta' => $respuesta]);
        
    } elseif ($method === 'GET' && $action === 'analisis_productividad') {
        $fecha_inicio = $_GET['fecha_inicio'] ?? date('Y-m-01');
        $fecha_fin = $_GET['fecha_fin'] ?? date('Y-m-d');
        
        $stmt = $db->prepare("
            SELECT 
                COUNT(*) as total_eventos,
                SUM(CASE WHEN prioridad = 'alta' THEN 1 ELSE 0 END) as alta_prioridad,
                SUM(CASE WHEN prioridad = 'media' THEN 1 ELSE 0 END) as media_prioridad,
                SUM(CASE WHEN prioridad = 'baja' THEN 1 ELSE 0 END) as baja_prioridad,
                AVG(JULIANDAY(fecha || ' ' || hora_fin) - JULIANDAY(fecha || ' ' || hora_inicio)) * 24 as horas_promedio
            FROM eventos
            WHERE fecha BETWEEN :fecha_inicio AND :fecha_fin
        ");
        $stmt->bindValue(':fecha_inicio', $fecha_inicio, SQLITE3_TEXT);
        $stmt->bindValue(':fecha_fin', $fecha_fin, SQLITE3_TEXT);
        $result = $stmt->execute();
        $stats = $result->fetchArray(SQLITE3_ASSOC);
        
        $stmtHoras = $db->prepare("
            SELECT 
                strftime('%H', hora_inicio) as hora,
                COUNT(*) as cantidad
            FROM eventos
            WHERE fecha BETWEEN :fecha_inicio AND :fecha_fin
            GROUP BY strftime('%H', hora_inicio)
            ORDER BY cantidad DESC
        ");
        $stmtHoras->bindValue(':fecha_inicio', $fecha_inicio, SQLITE3_TEXT);
        $stmtHoras->bindValue(':fecha_fin', $fecha_fin, SQLITE3_TEXT);
        $resultHoras = $stmtHoras->execute();
        
        $horasProductivas = [];
        while ($row = $resultHoras->fetchArray(SQLITE3_ASSOC)) {
            $horasProductivas[] = $row;
        }
        
        $stmtDistracciones = $db->prepare("
            SELECT COUNT(*) as distracciones
            FROM productividad
            WHERE fecha BETWEEN :fecha_inicio AND :fecha_fin AND distraccion = 1
        ");
        $stmtDistracciones->bindValue(':fecha_inicio', $fecha_inicio, SQLITE3_TEXT);
        $stmtDistracciones->bindValue(':fecha_fin', $fecha_fin, SQLITE3_TEXT);
        $resultDistracciones = $stmtDistracciones->execute();
        $distracciones = $resultDistracciones->fetchArray(SQLITE3_ASSOC);
        
        echo json_encode([
            'success' => true, 
            'data' => [
                'estadisticas' => $stats,
                'horas_productivas' => $horasProductivas,
                'distracciones' => $distracciones['distracciones'] ?? 0
            ]
        ]);
        
    } elseif ($method === 'GET' && $action === 'verificar_plan') {
        $stmt = $db->query("SELECT plan FROM usuarios WHERE id = 'user_default' LIMIT 1");
        $user = $stmt->fetchArray(SQLITE3_ASSOC);
        
        if (!$user) {
            $stmt = $db->prepare("
                INSERT INTO usuarios (id, email, nombre, plan)
                VALUES ('user_default', 'demo@agenda.com', 'Usuario Demo', 'gratis')
            ");
            $stmt->execute();
            $plan = 'gratis';
        } else {
            $plan = $user['plan'];
        }
        
        $caracteristicas = obtenerCaracteristicasPlan($plan);
        
        echo json_encode([
            'success' => true,
            'data' => [
                'plan' => $plan,
                'caracteristicas' => $caracteristicas
            ]
        ]);
        
    } elseif ($method === 'POST' && $action === 'actualizar_plan') {
        $data = json_decode(file_get_contents('php://input'), true);
        
        if (empty($data['plan'])) {
            throw new Exception('Plan requerido');
        }

        $stmt = $db->prepare("UPDATE usuarios SET plan = :plan, ultima_actividad = CURRENT_TIMESTAMP WHERE id = 'user_default'");
        $stmt->bindValue(':plan', $data['plan'], SQLITE3_TEXT);
        $result = $stmt->execute();
        
        if ($result) {
            $precio = $data['plan'] === 'premium' ? 9.99 : 0;
            $suscripcionId = 'sub_' . time();
            
            $stmtSub = $db->prepare("
                INSERT INTO suscripciones (id, usuario_id, plan, precio, fecha_inicio, activa)
                VALUES (:id, 'user_default', :plan, :precio, CURRENT_TIMESTAMP, 1)
            ");
            $stmtSub->bindValue(':id', $suscripcionId, SQLITE3_TEXT);
            $stmtSub->bindValue(':plan', $data['plan'], SQLITE3_TEXT);
            $stmtSub->bindValue(':precio', $precio, SQLITE3_FLOAT);
            $stmtSub->execute();
            
            echo json_encode(['success' => true, 'message' => 'Plan actualizado a ' . $data['plan']]);
        } else {
            throw new Exception('Error al actualizar el plan');
        }
        
    } elseif ($method === 'GET' && $action === 'tareas_todo') {
        $estado = $_GET['estado'] ?? 'pendiente';
        
        $stmt = $db->prepare("SELECT * FROM tareas WHERE estado = :estado ORDER BY 
            CASE prioridad 
                WHEN 'urgente' THEN 1 
                WHEN 'importante' THEN 2 
                WHEN 'delegable' THEN 3 
                ELSE 4 
            END, fecha_limite ASC");
        $stmt->bindValue(':estado', $estado, SQLITE3_TEXT);
        $result = $stmt->execute();
        
        $tareas = [];
        while ($row = $result->fetchArray(SQLITE3_ASSOC)) {
            $tareas[] = $row;
        }
        
        $stats = [
            'total' => count($tareas),
            'urgentes' => count(array_filter($tareas, fn($t) => $t['prioridad'] === 'urgente')),
            'importantes' => count(array_filter($tareas, fn($t) => $t['prioridad'] === 'importante')),
            'delegables' => count(array_filter($tareas, fn($t) => $t['prioridad'] === 'delegable')),
            'repetitivas' => count(array_filter($tareas, fn($t) => $t['repetitiva'] == 1))
        ];
        
        echo json_encode(['success' => true, 'data' => $tareas, 'stats' => $stats]);
        
    } elseif ($method === 'POST' && $action === 'tarea_crear') {
        $data = json_decode(file_get_contents('php://input'), true);
        
        if (empty($data['titulo'])) {
            throw new Exception('Título requerido');
        }

        $id = 'task_' . time();
        $prioridad = $data['prioridad'] ?? calcularPrioridadIA($db, $data['titulo']);
        
        $stmt = $db->prepare("
            INSERT INTO tareas (id, titulo, descripcion, prioridad, categoria, fecha_limite)
            VALUES (:id, :titulo, :descripcion, :prioridad, :categoria, :fecha_limite)
        ");
        
        $stmt->bindValue(':id', $id, SQLITE3_TEXT);
        $stmt->bindValue(':titulo', $data['titulo'], SQLITE3_TEXT);
        $stmt->bindValue(':descripcion', $data['descripcion'] ?? '', SQLITE3_TEXT);
        $stmt->bindValue(':prioridad', $prioridad, SQLITE3_TEXT);
        $stmt->bindValue(':categoria', $data['categoria'] ?? 'general', SQLITE3_TEXT);
        $stmt->bindValue(':fecha_limite', $data['fecha_limite'] ?? null, SQLITE3_TEXT);
        
        $result = $stmt->execute();
        
        if ($result) {
            $repetitiva = verificarSiRepetitiva($db, $data['titulo']);
            if ($repetitiva) {
                $stmtUpdate = $db->prepare("UPDATE tareas SET repetitiva = 1 WHERE id = :id");
                $stmtUpdate->bindValue(':id', $id, SQLITE3_TEXT);
                $stmtUpdate->execute();
            }
            
            echo json_encode(['success' => true, 'id' => $id, 'prioridad' => $prioridad]);
        } else {
            throw new Exception('Error al crear la tarea');
        }
        
    } elseif ($method === 'PUT' && $action === 'tarea_actualizar') {
        $data = json_decode(file_get_contents('php://input'), true);
        
        if (empty($data['id'])) {
            throw new Exception('ID de tarea requerido');
        }

        $stmt = $db->prepare("UPDATE tareas SET titulo = :titulo, descripcion = :descripcion, prioridad = :prioridad, estado = :estado, categoria = :categoria, fecha_limite = :fecha_limite, actualizada_en = CURRENT_TIMESTAMP WHERE id = :id");
        $stmt->bindValue(':id', $data['id'], SQLITE3_TEXT);
        $stmt->bindValue(':titulo', $data['titulo'] ?? '', SQLITE3_TEXT);
        $stmt->bindValue(':descripcion', $data['descripcion'] ?? '', SQLITE3_TEXT);
        $stmt->bindValue(':prioridad', $data['prioridad'] ?? 'importante', SQLITE3_TEXT);
        $stmt->bindValue(':estado', $data['estado'] ?? 'pendiente', SQLITE3_TEXT);
        $stmt->bindValue(':categoria', $data['categoria'] ?? 'general', SQLITE3_TEXT);
        $stmt->bindValue(':fecha_limite', $data['fecha_limite'] ?? null, SQLITE3_TEXT);
        
        $result = $stmt->execute();
        
        if ($result) {
            echo json_encode(['success' => true]);
        } else {
            throw new Exception('Error al actualizar la tarea');
        }
        
    } elseif ($method === 'DELETE' && $action === 'tarea_eliminar') {
        $data = json_decode(file_get_contents('php://input'), true);
        
        if (empty($data['id'])) {
            throw new Exception('ID de tarea requerido');
        }

        $stmt = $db->prepare("DELETE FROM tareas WHERE id = :id");
        $stmt->bindValue(':id', $data['id'], SQLITE3_TEXT);
        $result = $stmt->execute();
        
        if ($result) {
            echo json_encode(['success' => true]);
        } else {
            throw new Exception('Error al eliminar la tarea');
        }
        
    } elseif ($method === 'POST' && $action === 'tarea_completar') {
        $data = json_decode(file_get_contents('php://input'), true);
        
        if (empty($data['id'])) {
            throw new Exception('ID de tarea requerido');
        }

        $stmt = $db->prepare("UPDATE tareas SET estado = 'completada', completada_en = CURRENT_TIMESTAMP, contador_ejecuciones = contador_ejecuciones + 1, actualizada_en = CURRENT_TIMESTAMP WHERE id = :id");
        $stmt->bindValue(':id', $data['id'], SQLITE3_TEXT);
        $result = $stmt->execute();
        
        if ($result) {
            echo json_encode(['success' => true]);
        } else {
            throw new Exception('Error al completar la tarea');
        }
        
    } elseif ($method === 'GET' && $action === 'planes_disponibles') {
        $planes = [
            'gratis' => [
                'nombre' => 'Gratis',
                'precio' => 0,
                'descripcion' => 'Agenda básica con funciones esenciales',
                'caracteristicas' => [
                    '✅ Eventos ilimitados',
                    '✅ Vista día/semana/mes',
                    '✅ Recordatorios básicos',
                    '❌ IA avanzada',
                    '❌ Automatización',
                    '❌ Análisis profundo',
                    '❌ Pausas activas',
                    '❌ Asistente conversacional'
                ]
            ],
            'premium' => [
                'nombre' => 'Premium',
                'precio' => 9.99,
                'periodo' => 'mes',
                'descripcion' => 'IA avanzada y automatización completa',
                'caracteristicas' => [
                    '✅ Todo lo del plan Gratis',
                    '✅ IA avanzada con predicción',
                    '✅ Automatización inteligente',
                    '✅ Análisis de productividad',
                    '✅ Pausas activas y balance',
                    '✅ Asistente conversacional IA',
                    '✅ Optimización automática',
                    '✅ Aprendizaje de rutinas',
                    '✅ Soporte prioritario'
                ],
                'popular' => true
            ],
            'coaching' => [
                'nombre' => 'Coaching Pro',
                'precio' => 29.99,
                'periodo' => 'mes',
                'descripcion' => 'Mentoría personalizada de productividad',
                'caracteristicas' => [
                    '✅ Todo lo del plan Premium',
                    '✅ 4 sesiones/mes con coach experto',
                    '✅ Talleres grupales semanales',
                    '✅ Cursos on-demand ilimitados',
                    '✅ Plan de acción personalizado',
                    '✅ Seguimiento de objetivos',
                    '✅ Análisis de hábitos avanzado',
                    '✅ Mentoría 1-a-1 por videollamada'
                ],
                'popular' => false
            ],
            'crm' => [
                'nombre' => 'Business CRM',
                'precio' => 19.99,
                'periodo' => 'mes',
                'descripcion' => 'Gestión de clientes y ventas inteligente',
                'caracteristicas' => [
                    '✅ Todo lo del plan Premium',
                    '✅ Pipeline de ventas visual',
                    '✅ Gestión de contactos ilimitada',
                    '✅ Seguimiento de oportunidades',
                    '✅ Recordatorios de seguimiento',
                    '✅ Reportes de negocio con IA',
                    '✅ Integración con calendario',
                    '✅ Predicción de ventas'
                ],
                'popular' => false
            ],
            'empresarial' => [
                'nombre' => 'Empresarial',
                'precio' => 49.99,
                'periodo' => 'mes',
                'descripcion' => 'Solución completa para equipos de trabajo',
                'caracteristicas' => [
                    '✅ Todo lo de Premium + CRM + Coaching',
                    '✅ Hasta 10 usuarios incluidos',
                    '✅ Dashboard de equipo en tiempo real',
                    '✅ Administración centralizada',
                    '✅ Calendario compartido',
                    '✅ Asignación inteligente de tareas',
                    '✅ Reportes de productividad grupal',
                    '✅ API personalizada',
                    '✅ Soporte técnico prioritario 24/7',
                    '✅ Capacitación para equipos'
                ],
                'popular' => false
            ]
        ];
        
        echo json_encode(['success' => true, 'data' => $planes]);
        
    } elseif ($method === 'GET' && $action === 'pausas_recomendadas') {
        $fecha = $_GET['fecha'] ?? date('Y-m-d');
        
        $stmt = $db->prepare("
            SELECT COUNT(*) as total_eventos,
                   SUM(JULIANDAY(fecha || ' ' || hora_fin) - JULIANDAY(fecha || ' ' || hora_inicio)) * 24 as horas_trabajo
            FROM eventos
            WHERE fecha = :fecha
        ");
        $stmt->bindValue(':fecha', $fecha, SQLITE3_TEXT);
        $result = $stmt->execute();
        $stats = $result->fetchArray(SQLITE3_ASSOC);
        
        $pausas = [];
        $horasTrabajo = $stats['horas_trabajo'] ?? 0;
        $numPausas = max(1, floor($horasTrabajo / 1.5));
        
        for ($i = 1; $i <= $numPausas; $i++) {
            $pausas[] = [
                'id' => 'pausa_' . $i,
                'hora' => sprintf('%02d:00', 9 + ($i * 2)),
                'tipo' => 'activa',
                'duracion' => 5,
                'descripcion' => 'Pausa activa - Estiramientos y descanso visual'
            ];
        }
        
        $balanceVida = calcularBalanceVidaTrabajo($db, $fecha);
        
        echo json_encode([
            'success' => true,
            'data' => [
                'pausas' => $pausas,
                'horas_trabajo' => round($horasTrabajo, 1),
                'num_pausas' => $numPausas,
                'balance' => $balanceVida
            ]
        ]);
        
    } elseif ($method === 'POST' && $action === 'registrar_pausa') {
        $data = json_decode(file_get_contents('php://input'), true);
        
        $id = 'pausa_' . time();
        $fecha = $data['fecha'] ?? date('Y-m-d');
        $hora = $data['hora'] ?? date('H:i');
        
        $stmt = $db->prepare("
            INSERT INTO pausas (id, fecha, hora, tipo, duracion, completada)
            VALUES (:id, :fecha, :hora, :tipo, :duracion, 1)
        ");
        $stmt->bindValue(':id', $id, SQLITE3_TEXT);
        $stmt->bindValue(':fecha', $fecha, SQLITE3_TEXT);
        $stmt->bindValue(':hora', $hora, SQLITE3_TEXT);
        $stmt->bindValue(':tipo', $data['tipo'] ?? 'activa', SQLITE3_TEXT);
        $stmt->bindValue(':duracion', $data['duracion'] ?? 5, SQLITE3_INTEGER);
        
        $result = $stmt->execute();
        
        if ($result) {
            echo json_encode(['success' => true, 'message' => 'Pausa registrada']);
        } else {
            throw new Exception('Error al registrar la pausa');
        }
        
    } elseif ($method === 'GET') {
        $result = $db->query("SELECT * FROM eventos ORDER BY fecha ASC, hora_inicio ASC");
        
        $eventos = [];
        while ($row = $result->fetchArray(SQLITE3_ASSOC)) {
            $eventos[] = $row;
        }
        
        echo json_encode(['success' => true, 'data' => $eventos]);
        
    } elseif ($method === 'POST' && $action === 'evento') {
        $data = json_decode(file_get_contents('php://input'), true);
        
        if (empty($data['titulo']) || empty($data['fecha']) || empty($data['hora_inicio']) || empty($data['hora_fin'])) {
            throw new Exception('Datos incompletos: se requieren titulo, fecha, hora_inicio y hora_fin');
        }

        $id = $data['id'] ?? 'evt_' . time();
        
        $stmt = $db->prepare("
            INSERT INTO eventos (id, titulo, descripcion, fecha, hora_inicio, hora_fin, prioridad)
            VALUES (:id, :titulo, :descripcion, :fecha, :hora_inicio, :hora_fin, :prioridad)
        ");
        
        $stmt->bindValue(':id', $id, SQLITE3_TEXT);
        $stmt->bindValue(':titulo', $data['titulo'], SQLITE3_TEXT);
        $stmt->bindValue(':descripcion', $data['descripcion'] ?? '', SQLITE3_TEXT);
        $stmt->bindValue(':fecha', $data['fecha'], SQLITE3_TEXT);
        $stmt->bindValue(':hora_inicio', $data['hora_inicio'], SQLITE3_TEXT);
        $stmt->bindValue(':hora_fin', $data['hora_fin'], SQLITE3_TEXT);
        $stmt->bindValue(':prioridad', $data['prioridad'] ?? 'media', SQLITE3_TEXT);
        
        $result = $stmt->execute();
        
        if ($result) {
            $recordatorioId = 'rec_' . time();
            $horaEvento = $data['hora_inicio'];
            $horaRecordatorio = date('H:i', strtotime($horaEvento) - 3600);
            
            if ($horaRecordatorio >= '00:00') {
                $stmtRec = $db->prepare("
                    INSERT INTO recordatorios (id, evento_id, titulo, descripcion, fecha, hora, tipo, anticipacion)
                    VALUES (:id, :evento_id, :titulo, :descripcion, :fecha, :hora, 'evento', 60)
                ");
                $stmtRec->bindValue(':id', $recordatorioId, SQLITE3_TEXT);
                $stmtRec->bindValue(':evento_id', $id, SQLITE3_TEXT);
                $stmtRec->bindValue(':titulo', '⏰ ' . $data['titulo'], SQLITE3_TEXT);
                $stmtRec->bindValue(':descripcion', 'Comienza en 1 hora', SQLITE3_TEXT);
                $stmtRec->bindValue(':fecha', $data['fecha'], SQLITE3_TEXT);
                $stmtRec->bindValue(':hora', $horaRecordatorio, SQLITE3_TEXT);
                $stmtRec->execute();
            }
            
            echo json_encode(['success' => true, 'message' => 'Evento creado exitosamente']);
        } else {
            throw new Exception('Error al crear el evento');
        }
        
    } elseif ($method === 'POST' && $action === 'objetivo') {
        $data = json_decode(file_get_contents('php://input'), true);
        
        if (empty($data['titulo']) || empty($data['tipo'])) {
            throw new Exception('Datos incompletos');
        }

        $id = $data['id'] ?? 'obj_' . time();
        
        $stmt = $db->prepare("
            INSERT INTO objetivos (id, titulo, descripcion, tipo, fecha_limite, progreso)
            VALUES (:id, :titulo, :descripcion, :tipo, :fecha_limite, :progreso)
        ");
        
        $stmt->bindValue(':id', $id, SQLITE3_TEXT);
        $stmt->bindValue(':titulo', $data['titulo'], SQLITE3_TEXT);
        $stmt->bindValue(':descripcion', $data['descripcion'] ?? '', SQLITE3_TEXT);
        $stmt->bindValue(':tipo', $data['tipo'], SQLITE3_TEXT);
        $stmt->bindValue(':fecha_limite', $data['fecha_limite'] ?? null, SQLITE3_TEXT);
        $stmt->bindValue(':progreso', $data['progreso'] ?? 0, SQLITE3_INTEGER);
        
        $result = $stmt->execute();
        
        if ($result) {
            if (!empty($data['micro_tareas'])) {
                foreach ($data['micro_tareas'] as $index => $tarea) {
                    $tareaId = 'mt_' . time() . '_' . $index;
                    $stmtTarea = $db->prepare("
                        INSERT INTO micro_tareas (id, objetivo_id, titulo, descripcion, orden, prioridad)
                        VALUES (:id, :objetivo_id, :titulo, :descripcion, :orden, :prioridad)
                    ");
                    $stmtTarea->bindValue(':id', $tareaId, SQLITE3_TEXT);
                    $stmtTarea->bindValue(':objetivo_id', $id, SQLITE3_TEXT);
                    $stmtTarea->bindValue(':titulo', $tarea['titulo'], SQLITE3_TEXT);
                    $stmtTarea->bindValue(':descripcion', $tarea['descripcion'] ?? '', SQLITE3_TEXT);
                    $stmtTarea->bindValue(':orden', $index, SQLITE3_INTEGER);
                    $stmtTarea->bindValue(':prioridad', $tarea['prioridad'] ?? 'importante', SQLITE3_TEXT);
                    $stmtTarea->execute();
                }
            }
            echo json_encode(['success' => true, 'message' => 'Objetivo creado exitosamente']);
        } else {
            throw new Exception('Error al crear el objetivo');
        }
        
    } elseif ($method === 'POST' && $action === 'micro_tarea') {
        $data = json_decode(file_get_contents('php://input'), true);
        
        if (empty($data['id'])) {
            throw new Exception('ID de micro-tarea requerido');
        }

        $stmt = $db->prepare("UPDATE micro_tareas SET completada = :completada WHERE id = :id");
        $stmt->bindValue(':id', $data['id'], SQLITE3_TEXT);
        $stmt->bindValue(':completada', isset($data['completada']) && $data['completada'] ? 1 : 0, SQLITE3_INTEGER);
        
        $result = $stmt->execute();
        
        if ($result) {
            $stmtCount = $db->prepare("SELECT COUNT(*) as total, SUM(CASE WHEN completada = 1 THEN 1 ELSE 0 END) as completadas FROM micro_tareas WHERE objetivo_id = :objetivo_id");
            $stmtCount->bindValue(':objetivo_id', $data['objetivo_id'], SQLITE3_TEXT);
            $countResult = $stmtCount->execute();
            $counts = $countResult->fetchArray(SQLITE3_ASSOC);
            
            $progreso = $counts['total'] > 0 ? round(($counts['completadas'] / $counts['total']) * 100) : 0;
            
            $stmtUpdate = $db->prepare("UPDATE objetivos SET progreso = :progreso, actualizado_en = CURRENT_TIMESTAMP WHERE id = :objetivo_id");
            $stmtUpdate->bindValue(':progreso', $progreso, SQLITE3_INTEGER);
            $stmtUpdate->bindValue(':objetivo_id', $data['objetivo_id'], SQLITE3_TEXT);
            $stmtUpdate->execute();
            
            echo json_encode(['success' => true, 'progreso' => $progreso]);
        } else {
            throw new Exception('Error al actualizar la micro-tarea');
        }
        
    } elseif ($method === 'POST' && $action === 'registrar_tarea_repetitiva') {
        $data = json_decode(file_get_contents('php://input'), true);
        
        if (empty($data['titulo'])) {
            throw new Exception('Título requerido');
        }

        $stmt = $db->prepare("SELECT id FROM tareas_repetitivas WHERE titulo = :titulo");
        $stmt->bindValue(':titulo', $data['titulo'], SQLITE3_TEXT);
        $existing = $stmt->execute()->fetchArray(SQLITE3_ASSOC);
        
        if ($existing) {
            $stmt = $db->prepare("UPDATE tareas_repetitivas SET contador = contador + 1, ultima_ejecucion = CURRENT_TIMESTAMP WHERE id = :id");
            $stmt->bindValue(':id', $existing['id'], SQLITE3_TEXT);
            $stmt->execute();
        } else {
            $id = 'tr_' . time();
            $stmt = $db->prepare("
                INSERT INTO tareas_repetitivas (id, titulo, descripcion, frecuencia, contador)
                VALUES (:id, :titulo, :descripcion, :frecuencia, 1)
            ");
            $stmt->bindValue(':id', $id, SQLITE3_TEXT);
            $stmt->bindValue(':titulo', $data['titulo'], SQLITE3_TEXT);
            $stmt->bindValue(':descripcion', $data['descripcion'] ?? '', SQLITE3_TEXT);
            $stmt->bindValue(':frecuencia', $data['frecuencia'] ?? 'manual', SQLITE3_TEXT);
            $stmt->execute();
        }
        
        echo json_encode(['success' => true]);
        
    } elseif ($method === 'POST' && $action === 'automatizar_tarea') {
        $data = json_decode(file_get_contents('php://input'), true);
        
        if (empty($data['id'])) {
            throw new Exception('ID de tarea requerido');
        }

        $stmt = $db->prepare("UPDATE tareas_repetitivas SET automatizada = :automatizada WHERE id = :id");
        $stmt->bindValue(':id', $data['id'], SQLITE3_TEXT);
        $stmt->bindValue(':automatizada', isset($data['automatizada']) && $data['automatizada'] ? 1 : 0, SQLITE3_INTEGER);
        
        $result = $stmt->execute();
        
        if ($result) {
            echo json_encode(['success' => true, 'message' => isset($data['automatizada']) && $data['automatizada'] ? 'Tarea automatizada' : 'Automatización desactivada']);
        } else {
            throw new Exception('Error al actualizar la tarea');
        }
        
    } elseif ($method === 'PUT' && $action === 'evento') {
        $data = json_decode(file_get_contents('php://input'), true);
        
        if (empty($data['id'])) {
            throw new Exception('ID de evento requerido');
        }

        $stmt = $db->prepare("
            UPDATE eventos 
            SET titulo = :titulo, 
                descripcion = :descripcion,
                fecha = :fecha,
                hora_inicio = :hora_inicio,
                hora_fin = :hora_fin,
                prioridad = :prioridad,
                actualizado_en = CURRENT_TIMESTAMP
            WHERE id = :id
        ");
        
        $stmt->bindValue(':id', $data['id'], SQLITE3_TEXT);
        $stmt->bindValue(':titulo', $data['titulo'], SQLITE3_TEXT);
        $stmt->bindValue(':descripcion', $data['descripcion'] ?? '', SQLITE3_TEXT);
        $stmt->bindValue(':fecha', $data['fecha'], SQLITE3_TEXT);
        $stmt->bindValue(':hora_inicio', $data['hora_inicio'], SQLITE3_TEXT);
        $stmt->bindValue(':hora_fin', $data['hora_fin'], SQLITE3_TEXT);
        $stmt->bindValue(':prioridad', $data['prioridad'] ?? 'media', SQLITE3_TEXT);
        
        $result = $stmt->execute();
        
        if ($result) {
            echo json_encode(['success' => true, 'message' => 'Evento actualizado exitosamente']);
        } else {
            throw new Exception('Error al actualizar el evento');
        }
        
    } elseif ($method === 'PUT' && $action === 'objetivo') {
        $data = json_decode(file_get_contents('php://input'), true);
        
        if (empty($data['id'])) {
            throw new Exception('ID de objetivo requerido');
        }

        $stmt = $db->prepare("
            UPDATE objetivos 
            SET titulo = :titulo, 
                descripcion = :descripcion,
                tipo = :tipo,
                fecha_limite = :fecha_limite,
                progreso = :progreso,
                actualizado_en = CURRENT_TIMESTAMP
            WHERE id = :id
        ");
        
        $stmt->bindValue(':id', $data['id'], SQLITE3_TEXT);
        $stmt->bindValue(':titulo', $data['titulo'], SQLITE3_TEXT);
        $stmt->bindValue(':descripcion', $data['descripcion'] ?? '', SQLITE3_TEXT);
        $stmt->bindValue(':tipo', $data['tipo'], SQLITE3_TEXT);
        $stmt->bindValue(':fecha_limite', $data['fecha_limite'] ?? null, SQLITE3_TEXT);
        $stmt->bindValue(':progreso', $data['progreso'] ?? 0, SQLITE3_INTEGER);
        
        $result = $stmt->execute();
        
        if ($result) {
            echo json_encode(['success' => true, 'message' => 'Objetivo actualizado exitosamente']);
        } else {
            throw new Exception('Error al actualizar el objetivo');
        }
        
    } elseif ($method === 'DELETE' && $action === 'evento') {
        $data = json_decode(file_get_contents('php://input'), true);
        
        if (empty($data['id'])) {
            throw new Exception('ID de evento requerido');
        }

        $stmt = $db->prepare("DELETE FROM eventos WHERE id = :id");
        $stmt->bindValue(':id', $data['id'], SQLITE3_TEXT);
        
        $result = $stmt->execute();
        
        if ($result) {
            echo json_encode(['success' => true, 'message' => 'Evento eliminado exitosamente']);
        } else {
            throw new Exception('Error al eliminar el evento');
        }
        
    } elseif ($method === 'DELETE' && $action === 'objetivo') {
        $data = json_decode(file_get_contents('php://input'), true);
        
        if (empty($data['id'])) {
            throw new Exception('ID de objetivo requerido');
        }

        $stmt = $db->prepare("UPDATE objetivos SET estado = 'completado', actualizado_en = CURRENT_TIMESTAMP WHERE id = :id");
        $stmt->bindValue(':id', $data['id'], SQLITE3_TEXT);
        
        $result = $stmt->execute();
        
        if ($result) {
            echo json_encode(['success' => true, 'message' => 'Objetivo completado']);
        } else {
            throw new Exception('Error al completar el objetivo');
        }
        
    } else {
        http_response_code(405);
        echo json_encode(['error' => 'Método no permitido']);
    }
} catch (Exception $e) {
    http_response_code(400);
    echo json_encode(['success' => false, 'error' => $e->getMessage()]);
}

function calcularBalanceVidaTrabajo($db, $fecha) {
    $stmt = $db->prepare("
        SELECT 
            COUNT(*) as total_eventos,
            SUM(JULIANDAY(fecha || ' ' || hora_fin) - JULIANDAY(fecha || ' ' || hora_inicio)) * 24 as horas_trabajo,
            SUM(CASE WHEN prioridad = 'baja' THEN 1 ELSE 0 END) as tiempo_personal
        FROM eventos
        WHERE fecha = :fecha
    ");
    $stmt->bindValue(':fecha', $fecha, SQLITE3_TEXT);
    $result = $stmt->execute();
    $stats = $result->fetchArray(SQLITE3_ASSOC);
    
    $horasTrabajo = $stats['horas_trabajo'] ?? 8;
    $horasDespierto = 16;
    $horasLibres = max(0, $horasDespierto - $horasTrabajo);
    $balance = $horasTrabajo > 0 ? ($horasLibres / $horasTrabajo) * 100 : 100;
    
    $estado = 'excelente';
    if ($balance < 50) $estado = 'deficiente';
    elseif ($balance < 100) $estado = 'regular';
    elseif ($balance < 150) $estado = 'bueno';
    
    return [
        'horas_trabajo' => round($horasTrabajo, 1),
        'horas_libres' => round($horasLibres, 1),
        'balance_porcentaje' => round($balance),
        'estado' => $estado,
        'recomendacion' => generarRecomendacion($balance)
    ];
}

function generarRecomendacion($balance) {
    if ($balance < 50) {
        return "⚠️ Tu día está sobrecargado de trabajo. Considera delegar tareas o reprogramar eventos de baja prioridad.";
    } elseif ($balance < 100) {
        return "📌 Balance regular. Intenta tomar al menos 2 pausas activas para mejorar tu productividad.";
    } elseif ($balance < 150) {
        return "✅ Buen balance. Tienes tiempo suficiente para descanso y desarrollo personal.";
    } else {
        return "🎉 Excelente balance. Tu día está bien distribuido entre trabajo y vida personal.";
    }
}

function calcularHoraMasFrecuente($historial) {
    $horas = [];
    foreach ($historial as $evento) {
        $hora = substr($evento['hora_inicio'], 0, 2);
        $horas[$hora] = ($horas[$hora] ?? 0) + 1;
    }
    arsort($horas);
    return key($horas) . ':00';
}

function calcularDiaSemanaFrecuente($db, $titulo) {
    $stmt = $db->prepare("
        SELECT CASE CAST(strftime('%w', fecha) AS INTEGER)
            WHEN 0 THEN 'domingo'
            WHEN 1 THEN 'lunes'
            WHEN 2 THEN 'martes'
            WHEN 3 THEN 'miércoles'
            WHEN 4 THEN 'jueves'
            WHEN 5 THEN 'viernes'
            WHEN 6 THEN 'sábado'
        END as dia
        FROM eventos
        WHERE titulo LIKE :titulo
    ");
    $stmt->bindValue(':titulo', '%' . $titulo . '%', SQLITE3_TEXT);
    $result = $stmt->execute();
    
    $dias = [];
    while ($row = $result->fetchArray(SQLITE3_ASSOC)) {
        $dias[$row['dia']] = ($dias[$row['dia']] ?? 0) + 1;
    }
    
    arsort($dias);
    return !empty($dias) ? key($dias) : 'lunes';
}

function encontrarMejorMomento($ocupado, $duracionMinutos) {
    $horarioLaboral = [['inicio' => '08:00', 'fin' => '20:00']];
    $mejorMomento = null;
    $mayorEspacio = 0;
    
    foreach ($horarioLaboral as $bloque) {
        $inicioBloque = strtotime($bloque['inicio']);
        $finBloque = strtotime($bloque['fin']);
        
        $eventosOrdenados = $ocupado;
        usort($eventosOrdenados, function($a, $b) {
            return strtotime($a['inicio']) - strtotime($b['inicio']);
        });
        
        $horaActual = $inicioBloque;
        
        foreach ($eventosOrdenados as $evento) {
            $inicioEvento = strtotime($evento['inicio']);
            
            $espacio = ($inicioEvento - $horaActual) / 60;
            
            if ($espacio >= $duracionMinutos && $espacio > $mayorEspacio) {
                $mayorEspacio = $espacio;
                $mejorMomento = [
                    'hora' => date('H:i', $horaActual),
                    'duracion_disponible' => round($espacio) . ' minutos',
                    'energia_estimada' => calcularNivelEnergia(date('H:i', $horaActual))
                ];
            }
            
            $horaActual = max($horaActual, strtotime($evento['fin']));
        }
    }
    
    if (!$mejorMomento) {
        $mejorMomento = [
            'hora' => '09:00',
            'duracion_disponible' => $duracionMinutos . ' minutos',
            'energia_estimada' => 'alta',
            'mensaje' => 'No hay espacio ideal, pero este horario funciona'
        ];
    }
    
    return $mejorMomento;
}

function calcularNivelEnergia($hora) {
    $horaNum = intval(substr($hora, 0, 2));
    
    if ($horaNum >= 8 && $horaNum < 10) return 'muy alta';
    if ($horaNum >= 10 && $horaNum < 12) return 'alta';
    if ($horaNum >= 12 && $horaNum < 14) return 'media (post-almuerzo)';
    if ($horaNum >= 14 && $horaNum < 16) return 'alta';
    if ($horaNum >= 16 && $horaNum < 18) return 'media';
    return 'baja';
}

function detectarRutinas($db) {
    $stmt = $db->prepare("
        SELECT titulo,
               COUNT(*) as frecuencia,
               AVG(JULIANDAY(fecha || ' ' || hora_fin) - JULIANDAY(fecha || ' ' || hora_inicio)) * 60 as duracion_promedio,
               GROUP_CONCAT(DISTINCT strftime('%w', fecha)) as dias
        FROM eventos
        GROUP BY titulo
        HAVING frecuencia >= 2
        ORDER BY frecuencia DESC
        LIMIT 10
    ");
    $result = $stmt->execute();
    
    $rutinas = [];
    while ($row = $result->fetchArray(SQLITE3_ASSOC)) {
        $diasSemana = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
        $diasArray = explode(',', $row['dias']);
        $diasNombres = array_map(function($d) use ($diasSemana) {
            return $diasSemana[intval($d)];
        }, $diasArray);
        
        $rutinas[] = [
            'tarea' => $row['titulo'],
            'frecuencia' => $row['frecuencia'] . ' veces',
            'duracion_promedio' => round($row['duracion_promedio']) . ' minutos',
            'dias' => implode(', ', $diasNombres),
            'patron' => $row['frecuencia'] >= 5 ? 'semanal' : 'ocasional'
        ];
    }
    
    return $rutinas;
}

function obtenerCaracteristicasPlan($plan) {
    $caracteristicas = [
        'eventos_ilimitados' => true,
        'vista_calendario' => true,
        'recordatorios_basicos' => true
    ];
    
    if ($plan === 'premium') {
        $caracteristicas['ia_avanzada'] = true;
        $caracteristicas['automatizacion'] = true;
        $caracteristicas['analisis_productividad'] = true;
        $caracteristicas['pausas_activas'] = true;
        $caracteristicas['asistente_ia'] = true;
        $caracteristicas['optimizacion_auto'] = true;
        $caracteristicas['aprendizaje'] = true;
        $caracteristicas['soporte_prioritario'] = true;
    } elseif ($plan === 'coaching') {
        $caracteristicas['ia_avanzada'] = true;
        $caracteristicas['automatizacion'] = true;
        $caracteristicas['analisis_productividad'] = true;
        $caracteristicas['pausas_activas'] = true;
        $caracteristicas['asistente_ia'] = true;
        $caracteristicas['optimizacion_auto'] = true;
        $caracteristicas['aprendizaje'] = true;
        $caracteristicas['soporte_prioritario'] = true;
        $caracteristicas['coaching_sesiones'] = true;
        $caracteristicas['coaching_talleres'] = true;
        $caracteristicas['coaching_cursos'] = true;
        $caracteristicas['coaching_plan_accion'] = true;
        $caracteristicas['coaching_seguimiento'] = true;
        $caracteristicas['coaching_habitos'] = true;
        $caracteristicas['coaching_videollamada'] = true;
    } elseif ($plan === 'crm') {
        $caracteristicas['ia_avanzada'] = true;
        $caracteristicas['automatizacion'] = true;
        $caracteristicas['analisis_productividad'] = true;
        $caracteristicas['pausas_activas'] = true;
        $caracteristicas['asistente_ia'] = true;
        $caracteristicas['optimizacion_auto'] = true;
        $caracteristicas['aprendizaje'] = true;
        $caracteristicas['soporte_prioritario'] = true;
        $caracteristicas['crm_pipeline'] = true;
        $caracteristicas['crm_contactos'] = true;
        $caracteristicas['crm_oportunidades'] = true;
        $caracteristicas['crm_seguimiento'] = true;
        $caracteristicas['crm_reportes'] = true;
        $caracteristicas['crm_calendario'] = true;
        $caracteristicas['crm_prediccion'] = true;
    } elseif ($plan === 'empresarial') {
        $caracteristicas['ia_avanzada'] = true;
        $caracteristicas['automatizacion'] = true;
        $caracteristicas['analisis_productividad'] = true;
        $caracteristicas['pausas_activas'] = true;
        $caracteristicas['asistente_ia'] = true;
        $caracteristicas['optimizacion_auto'] = true;
        $caracteristicas['aprendizaje'] = true;
        $caracteristicas['soporte_prioritario'] = true;
        $caracteristicas['coaching_sesiones'] = true;
        $caracteristicas['coaching_talleres'] = true;
        $caracteristicas['coaching_cursos'] = true;
        $caracteristicas['crm_pipeline'] = true;
        $caracteristicas['crm_contactos'] = true;
        $caracteristicas['crm_oportunidades'] = true;
        $caracteristicas['crm_seguimiento'] = true;
        $caracteristicas['crm_reportes'] = true;
        $caracteristicas['crm_calendario'] = true;
        $caracteristicas['crm_prediccion'] = true;
        $caracteristicas['equipo_usuarios'] = 10;
        $caracteristicas['equipo_dashboard'] = true;
        $caracteristicas['equipo_admin'] = true;
        $caracteristicas['equipo_calendario_compartido'] = true;
        $caracteristicas['equipo_asignacion'] = true;
        $caracteristicas['equipo_reportes'] = true;
        $caracteristicas['equipo_api'] = true;
        $caracteristicas['equipe_soporte_247'] = true;
        $caracteristicas['equipo_capacitacion'] = true;
        $caracteristicas['ia_negocios'] = true;
        $caracteristicas['finanzas_personales'] = true;
        $caracteristicas['asistente_estrategico'] = true;
        $caracteristicas['version_emprendedores'] = true;
    } else {
        $caracteristicas['ia_avanzada'] = false;
        $caracteristicas['automatizacion'] = false;
        $caracteristicas['analisis_productividad'] = false;
        $caracteristicas['pausas_activas'] = false;
        $caracteristicas['asistente_ia'] = false;
        $caracteristicas['optimizacion_auto'] = false;
        $caracteristicas['aprendizaje'] = false;
        $caracteristicas['soporte_prioritario'] = false;
    }
    
    return $caracteristicas;
}

function calcularPrioridadIA($db, $titulo) {
    $tituloLower = strtolower($titulo);
    
    $palabrasUrgentes = ['urgente', 'ya', 'inmediato', 'crítico', 'critico', 'emergencia', 'ASAP'];
    $palabrasImportantes = ['importante', 'prioridad', 'deadline', 'entrega', 'revisar'];
    $palabrasDelegables = ['opcional', 'si hay tiempo', 'baja prioridad', 'delegar'];
    
    foreach ($palabrasUrgentes as $palabra) {
        if (strpos($tituloLower, $palabra) !== false) return 'urgente';
    }
    
    foreach ($palabrasImportantes as $palabra) {
        if (strpos($tituloLower, $palabra) !== false) return 'importante';
    }
    
    foreach ($palabrasDelegables as $palabra) {
        if (strpos($tituloLower, $palabra) !== false) return 'delegable';
    }
    
    $stmt = $db->prepare("SELECT prioridad FROM tareas WHERE titulo LIKE :titulo LIMIT 5");
    $stmt->bindValue(':titulo', '%' . substr($titulo, 0, 20) . '%', SQLITE3_TEXT);
    $result = $stmt->execute();
    
    $prioridades = [];
    while ($row = $result->fetchArray(SQLITE3_ASSOC)) {
        $prioridades[$row['prioridad']] = ($prioridades[$row['prioridad']] ?? 0) + 1;
    }
    
    if (!empty($prioridades)) {
        arsort($prioridades);
        return key($prioridades);
    }
    
    return 'importante';
}

function verificarSiRepetitiva($db, $titulo) {
    $stmt = $db->prepare("SELECT COUNT(*) as count FROM tareas WHERE titulo LIKE :titulo OR titulo LIKE :titulo_inverso");
    $stmt->bindValue(':titulo', '%' . $titulo . '%', SQLITE3_TEXT);
    $stmt->bindValue(':titulo_inverso', '%' . substr($titulo, 0, 10) . '%', SQLITE3_TEXT);
    $result = $stmt->execute();
    $row = $result->fetchArray(SQLITE3_ASSOC);
    
    return $row['count'] >= 2;
}

function generarSugerenciasIA($db, $tareas) {
    $sugerencias = [];
    
    $tareasUrgentes = array_filter($tareas, fn($t) => $t['prioridad'] === 'urgente');
    if (count($tareasUrgentes) > 3) {
        $sugerencias[] = [
            'tipo' => 'warning',
            'mensaje' => 'Tienes muchas tareas urgentes. Considera delegar algunas.',
            'accion' => 'revisar_delegaciones'
        ];
    }
    
    $tareasRepetitivas = array_filter($tareas, fn($t) => $t['repetitiva'] == 1);
    if (count($tareasRepetitivas) > 0) {
        $sugerencias[] = [
            'tipo' => 'info',
            'mensaje' => 'Detecté ' . count($tareasRepetitivas) . ' tarea(s) repetitivas. ¿Quieres automatizarlas?',
            'accion' => 'automatizar_repetitivas'
        ];
    }
    
    return $sugerencias;
}

$db->close();

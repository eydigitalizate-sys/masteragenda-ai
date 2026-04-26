<?php
header('Content-Type: text/html; charset=utf-8');

echo "<h2>Verificación de SQLite</h2>";

if (class_exists('SQLite3')) {
    echo "<p style='color: green; font-size: 20px;'>✅ SQLite está disponible en tu XAMPP</p>";
    echo "<p style='color: green;'>Puedes usar SQLite para la Agenda Inteligente</p>";
    
    // Prueba rápida
    try {
        $dbPath = __DIR__ . '/test.db';
        $db = new SQLite3($dbPath);
        $db->exec('CREATE TABLE IF NOT EXISTS test (id INTEGER PRIMARY KEY, name TEXT)');
        echo "<p style='color: green;'>✅ SQLite funciona correctamente</p>";
        $db->close();
        if (file_exists($dbPath)) {
            unlink($dbPath);
        }
    } catch (Exception $e) {
        echo "<p style='color: red;'>❌ Error: " . $e->getMessage() . "</p>";
    }
} else {
    echo "<p style='color: red; font-size: 20px;'>❌ SQLite NO está activado</p>";
    echo "<p>Para activarlo:</p>";
    echo "<ol>";
    echo "<li>Abre: <code>C:\\xampp\\php\\php.ini</code></li>";
    echo "<li>Busca la línea: <code>;extension=sqlite3</code></li>";
    echo "<li>Quita el punto y coma: <code>extension=sqlite3</code></li>";
    echo "<li>Reinicia Apache en XAMPP</li>";
    echo "</ol>";
}
?>

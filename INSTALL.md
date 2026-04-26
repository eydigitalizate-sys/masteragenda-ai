# ⚡ Instalación Rápida - MASTERAGENDA AI

> Guía de 5 minutos para tener la app funcionando

---

## 🎯 Requisitos (30 segundos)

✅ PHP 8.2 o superior  
✅ Servidor web (Apache/XAMPP)  
✅ Extensión SQLite3 habilitada  

**Verificar:**
```bash
php -v                    # Debe mostrar PHP 8.2+
php -m | grep sqlite      # Debe mostrar sqlite3
```

---

## 📥 Instalación (3 minutos)

### Opción 1: XAMPP (Windows/Mac)

```bash
1. Descargar ZIP desde GitHub
2. Extraer en C:/xampp/htdocs/ (Windows) o /Applications/XAMPP/htdocs/ (Mac)
3. Renomtrar carpeta a "agenda"
4. Iniciar Apache en XAMPP
5. Abrir: http://localhost/agenda/
6. ¡Listo! Registrarse y usar
```

### Opción 2: Linux (Apache)

```bash
# Descargar
cd /var/www/html
wget https://github.com/TU_USUARIO/masteragenda-ai/archive/refs/heads/main.zip
unzip main.zip
mv masteragenda-ai-main agenda

# Permisos
chmod -R 755 agenda/
cd agenda
chmod 666 .  # Para que cree agenda.sqlite

# Acceder
http://localhost/agenda/
```

### Opción 3: Hosting cPanel

```bash
1. Subir ZIP vía File Manager
2. Extraer en public_html/agenda/
3. Crear archivo .env (copiar de .env.example)
4. Acceder: http://tudominio.com/agenda/
5. ¡Listo!
```

---

## ✅ Verificación (1 minuto)

```
1. Abrir: http://localhost/agenda/tests.html
2. Todos los tests deben pasar ✅
3. Si hay errores, revisar logs de Apache
```

---

## 🔧 Solución de Problemas

### Error: "SQLite not found"
```bash
# Instalar extensión SQLite3
sudo apt install php8.2-sqlite3    # Ubuntu/Debian
sudo yum install php-sqlite3       # CentOS
# En XAMPP: Ya viene incluido
```

### Error: "Permission denied"
```bash
chmod 755 /ruta/agenda/
chmod 666 /ruta/agenda/   # Para crear BD
```

### Error: "500 Internal Server Error"
```bash
# Verificar logs
tail -f /var/log/apache2/error.log
# O en XAMPP: C:/xampp/apache/logs/error.log
```

---

## 🎉 ¡Listo!

**Ya puedes:**
- ✅ Registrarte
- ✅ Crear eventos
- ✅ Usar IA conversacional
- ✅ Gestionar tareas
- ✅ Ver análisis de productividad

**Documentación completa:** [README.md](README.md)

---

**¿Problemas?** Abrir un issue en GitHub

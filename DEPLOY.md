# 🚀 GUÍA DE DESPLIEGUE - MASTERAGENDA AI

## ✅ CHECKLIST ANTES DE SUBIR

### 1. Verificar Requisitos del Hosting
- [ ] PHP 8.2 o superior
- [ ] Extensión SQLite3 habilitada
- [ ] Extensión PDO_SQLite habilitada
- [ ] Hosting Linux con Apache (recomendado)
- [ ] Permisos de escritura en directorio

**Hosting Compatible:**
- ✅ cPanel hosting
- ✅ DigitalOcean + LAMP
- ✅ Linode
- ✅ SiteGround
- ✅ Hostinger
- ❌ GitHub Pages (no PHP)
- ❌ Netlify (no PHP)
- ❌ Vercel (limitado)

### 2. Archivos a Subir
```
Todos los archivos en /AGENDA/:
✅ index.html
✅ app.js
✅ styles.css
✅ api_sqlite.php
✅ agenda.sqlite (se creará automáticamente)
✅ tests.html
✅ .htaccess
✅ IMPLEMENTACIONES.md
```

### 3. Configuración del Servidor

#### Opción A: cPanel Hosting
```bash
1. Acceder a cPanel
2. File Manager → public_html
3. Crear carpeta "agenda"
4. Upload todos los archivos EXCEPTO .env
5. Crear archivo .env en el servidor:
   
   APP_NAME="MASTERAGENDA AI"
   APP_URL=https://tudominio.com
   APP_ENV=production
   DB_PATH=/home/tuusuario/agenda/agenda.sqlite
   ALLOWED_ORIGIN=https://tudominio.com

6. Permisos:
   - Archivos: 644
   - Carpetas: 755
   - .env: 600 (solo lectura)
   - agenda.sqlite: 666 (si existe)
```

#### Opción B: VPS (DigitalOcean/Linode)
```bash
# Instalar dependencias
sudo apt update
sudo apt install apache2 php8.2 php8.2-sqlite3 libapache2-mod-php8.2

# Habilitar módulos
sudo a2enmod rewrite
sudo a2enmod headers
sudo a2enmod expires
sudo systemctl restart apache2

# Subir archivos
scp -r /ruta/local/AGENDA/* user@ip:/var/www/html/agenda/

# Configurar .env
nano /var/www/html/agenda/.env
# Agregar configuración de producción

# Permisos
sudo chown -R www-data:www-data /var/www/html/agenda
sudo chmod -R 755 /var/www/html/agenda
sudo chmod 600 /var/www/html/agenda/.env
sudo chmod 666 /var/www/html/agenda/agenda.sqlite
```

### 4. Verificar SQLite3 en PHP
```bash
# Crear archivo info.php temporal
<?php
phpinfo();
?>

# Subir y acceder: http://tudominio.com/agenda/info.php
# Buscar "SQLite3" y "PDO support => sqlite"
# Eliminar archivo después (seguridad)
```

### 5. Probar Despliegue
```
1. Acceder: http://tudominio.com/agenda/
2. Debe mostrar login
3. Registrarse
4. Ir a tests: http://tudominio.com/agenda/tests.html
5. Todos los tests deben pasar ✅
```

---

## 🔧 CONFIGURACIÓN POST-DESPLIEGUE

### 1. Dominio Personalizado
```javascript
// En app.js, cambiar API_URL
this.API_URL = '/agenda/api_sqlite.php';  // Local
// Cambiar a:
this.API_URL = 'https://tudominio.com/agenda/api_sqlite.php';
```

### 2. SSL (HTTPS)
```bash
# cPanel: AutoSSL (gratuito)
# VPS: Let's Encrypt
sudo certbot --apache -d tudominio.com

# Forzar HTTPS en .htaccess
RewriteEngine On
RewriteCond %{HTTPS} off
RewriteRule ^(.*)$ https://%{HTTP_HOST}%{REQUEST_URI} [L,R=301]
```

### 3. CORS (si API está en dominio diferente)
```php
// En api_sqlite.php, cambiar:
header('Access-Control-Allow-Origin: https://tudominio.com');
// En lugar de: *
```

### 4. Base de Datos Segura
```bash
# Mover BD fuera de public_html
# En api_sqlite.php:
$dbPath = '/ruta/fuera/de/public_html/agenda.sqlite';
```

---

## 🛡️ SEGURIDAD PRODUCCIÓN

### Implementado ✅
1. ✅ Hash de contraseñas (bcrypt)
2. ✅ Tokens de sesión aleatorios
3. ✅ Rate limiting (50 req/segundo)
4. ✅ Headers de seguridad (X-Frame, X-Content-Type)
5. ✅ Error handling sin exposición
6. ✅ Protección de archivos (.htaccess)
7. ✅ CSP (Content Security Policy)

### Recomendado Agregar:
```bash
# 1. HTTPS obligatorio
# 2. WAF (Wordfence/Cloudflare)
# 3. Backups automáticos diarios
# 4. Monitoreo de logs
# 5. 2FA para login (futuro)
```

---

## 📊 BACKUP

### Backup Manual
```bash
# Base de datos
cp agenda.sqlite agenda_$(date +%Y%m%d).sqlite

# Código completo
tar -czf agenda_backup_$(date +%Y%m%d).tar.gz /ruta/AGENDA/
```

### Backup Automático (cron)
```bash
# Agregar al crontab
0 2 * * * cp /ruta/agenda.sqlite /backup/agenda_$(date +\%Y\%m\%d).sqlite
0 3 * * 0 tar -czf /backup/agenda_$(date +\%Y\%m\%d).tar.gz /ruta/AGENDA/
```

---

## 🐛 SOLUCIÓN DE PROBLEMAS

### Error: "Database Error"
```
Causa: SQLite3 no habilitado
Solución: Contactar hosting para habilitar extensión
```

### Error: "Permission Denied"
```bash
Causa: Permisos incorrectos
Solución:
chmod 755 /ruta/agenda/
chmod 666 /ruta/agenda/agenda.sqlite
chown www-data:www-data /ruta/agenda/
```

### Error: "500 Internal Server Error"
```
Causa: Error PHP o .htaccess incorrecto
Solución:
1. Revisar error_log en carpeta
2. Verificar .htaccess sintaxis
3. Verificar versión PHP (8.2+)
```

### Error: "CORS Policy"
```
Causa: Dominio no configurado
Solución: Cambiar Access-Control-Allow-Origin en api_sqlite.php
```

---

## 📱 ACCESO MÓVIL

### Opciones:
1. **Web App (PWA)** - Agregar manifest.json (futuro)
2. **Bookmark** - Guardar en inicio del móvil
3. **Native App** - React Native (futuro)

### Agregar a Home Screen:
```
1. Abrir en Chrome/Safari
2. Menú → "Add to Home Screen"
3. Se comporta como app nativa
```

---

## 🚀 CHECKLIST FINAL

### Antes de Publicar:
- [ ] Todos los tests pasan ✅
- [ ] Autenticación funciona
- [ ] HTTPS activado
- [ ] .htaccess configurado
- [ ] Permisos correctos
- [ ] Backup configurado
- [ ] CORS configurado (si aplica)
- [ ] Dominio apuntando correctamente
- [ ] No hay archivos de test públicos
- [ ] Logs habilitados

### Archivos NO Subir (Seguridad):
```
❌ test_*.php (archivos de prueba)
❌ *.log (logs de desarrollo)
❌ .git (si usas git)
❌ node_modules (si existe)
```

---

## 📞 SOPORTE POST-DESPLIEGUE

### Monitoreo:
```bash
# Revisar logs
tail -f /var/log/apache2/error.log

# Logs de PHP
tail -f /var/log/php8.2-fpm.log

# Uso de BD
sqlite3 agenda.sqlite "SELECT COUNT(*) FROM usuarios;"
```

### Métricas:
```
1. Usuarios registrados
2. Eventos creados
3. Tareas completadas
4. Consultas de IA
5. Tiempo de respuesta API
```

---

## ✨ RESUMEN

### Estado: **LISTO PARA PRODUCCIÓN** ✅

**Seguridad:** ⭐⭐⭐⭐ (4/5)  
**Funcionalidad:** ⭐⭐⭐⭐⭐ (5/5)  
**Performance:** ⭐⭐⭐⭐⭐ (5/5)  
**Responsive:** ⭐⭐⭐⭐⭐ (5/5)  

**Para subir al hosting:**
1. Verificar requisitos ✅
2. Subir archivos ✅
3. Configurar permisos ✅
4. Probar tests ✅
5. ¡Listo! 🚀

---

**¡Tu MASTERAGENDA AI está lista para producción!**

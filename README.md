# 🧠 MASTERAGENDA AI

> Agenda Inteligente con IA - Tu asistente personal de productividad

![Version](https://img.shields.io/badge/version-1.0.0-blue.svg)
![PHP](https://img.shields.io/badge/PHP-8.2%2B-purple.svg)
![License](https://img.shields.io/badge/license-MIT-green.svg)
![SQLite](https://img.shields.io/badge/SQLite-3-orange.svg)

---

## 🎯 ¿Qué es MASTERAGENDA AI?

Una aplicación web completa de gestión de tiempo y productividad con inteligencia artificial integrada. Diseñada para ser **fácil de instalar y usar** en cualquier hosting con PHP + SQLite.

### ✨ Características Principales

**📅 Calendario Inteligente**
- Vistas de día, semana y mes
- Detección automática de conflictos
- Sugerencias de horarios con IA
- Reorganización automática

**🎯 Sistema de Objetivos**
- Objetivos a corto, mediano y largo plazo
- Micro-tareas automatizadas
- Seguimiento de progreso
- Planificación inteligente

**🤖 Asistente IA Conversacional**
- Responde preguntas sobre tu productividad
- Optimiza tu día automáticamente
- Consejos personalizados
- Aprendizaje de rutinas

**✅ Gestor de Tareas con IA**
- Priorización automática (urgente/importante/delegable)
- Detección de tareas repetitivas
- Sugerencias de delegación
- Recordatorios inteligentes

**📊 Análisis de Productividad**
- Estadísticas detalladas
- Identificación de horas productivas
- Patrones de trabajo
- Insights con IA

**⏰ Pausas Activas**
- Recordatorios de descanso
- Balance vida-trabajo
- Seguimiento de energía
- Recomendaciones personalizadas

**🔐 Autenticación Segura**
- Registro con hash bcrypt
- Tokens de sesión
- Múltiples usuarios locales
- Sesiones persistentes

**💼 5 Planes de Precios**
- Gratis, Premium, CRM, Coaching, Empresarial
- Modelo freemium escalable
- Upsells integrados

---

## 🚀 Instalación Rápida

### Requisitos

- **PHP 8.2+** con extensión SQLite3
- **Servidor web** (Apache recomendado)
- **Permisos de escritura** en la carpeta

### Paso a Paso

**1. Descargar**
```bash
# Opción A: Clonar repositorio
git clone https://github.com/TU_USUARIO/masteragenda-ai.git
cd masteragenda-ai

# Opción B: Descargar ZIP desde Releases
```

**2. Configurar**
```bash
# Copiar archivo de entorno
cp .env.example .env

# Editar configuración
nano .env
```

**3. Permisos**
```bash
# Linux/Mac
chmod 755 .
chmod 666 agenda.sqlite 2>/dev/null || true

# Windows: Sin configuración necesaria
```

**4. Acceder**
```
http://localhost/masteragenda-ai/
```

**5. ¡Listo! Regístrate y comienza a usar**

---

## 📱 Capturas de Pantalla

*(Agregar screenshots aquí)*

---

## 🛠️ Tecnologías

| Tecnología | Uso |
|------------|-----|
| **PHP 8.2** | Backend API |
| **SQLite3** | Base de datos |
| **Vanilla JS** | Frontend |
| **CSS3** | Estilos responsive |
| **HTML5** | Estructura |

---

## 📂 Estructura del Proyecto

```
MASTERAGENDA-AI/
├── index.html              # App principal
├── app.js                  # Lógica frontend
├── styles.css              # Estilos
├── api_sqlite.php          # Backend API
├── agenda.sqlite           # Base de datos (auto-creada)
├── tests.html              # Suite de tests
├── .env                    # Configuración local
├── .env.example            # Plantilla de configuración
├── env_loader.php          # Cargador de entorno
├── .htaccess               # Seguridad Apache
├── .gitignore              # Git ignore
├── DEPLOY.md               # Guía de despliegue
├── IMPLEMENTACIONES.md     # Documentación técnica
└── README.md               # Este archivo
```

---

## 🧪 Testing

```bash
# Abrir en navegador
http://localhost/masteragenda-ai/tests.html

# Todos los tests deben pasar ✅
```

---

## 🔧 Configuración

### Variables de Entorno (.env)

```env
# Base de datos
DB_PATH=./agenda.sqlite

# App
APP_NAME="MASTERAGENDA AI"
APP_URL=http://localhost
APP_ENV=development

# Seguridad
RATE_LIMIT_PER_SECOND=50
SESSION_LIFETIME=2592000

# CORS
ALLOWED_ORIGIN=*
```

---

## 📊 Base de Datos

**16 Tablas:**
- `usuarios` - Gestión de usuarios
- `eventos` - Calendario
- `objetivos` - Metas y objetivos
- `micro_tareas` - Sub-tareas
- `tareas` - Gestor de tareas
- `recordatorios` - Alertas
- `automatizaciones` - Regiones IA
- `productividad` - Análisis
- `pausas` - Descansos
- `historial_ia` - Aprendizaje
- `suscripciones` - Planes
- `tareas_repetitivas` - Patrones
- `equipos_usuarios` - (Futuro)
- `finanzas_personales` - (Futuro)
- `decisiones_estrategicas` - (Futuro)
- `proyectos_emprendedores` - (Futuro)

---

## 🔐 Seguridad

✅ Hash bcrypt para contraseñas  
✅ Tokens de sesión aleatorios  
✅ Rate limiting  
✅ Headers de seguridad  
✅ Protección contra inyección SQL  
✅ CSP (Content Security Policy)  

---

## 🚀 Despliegue en Producción

Ver guía completa: **[DEPLOY.md](DEPLOY.md)**

### Hosting Compatible

- ✅ cPanel hosting
- ✅ DigitalOcean + LAMP
- ✅ Linode
- ✅ SiteGround
- ✅ Hostinger
- ✅ Cualquier hosting con PHP + SQLite

### NO Compatible

- ❌ GitHub Pages (sin PHP)
- ❌ Netlify (sin PHP)
- ❌ Vercel (limitado)

---

## 📝 Licencia

**MIT License** - Ver [LICENSE](LICENSE) para detalles

---

## 🤝 Contribuir

¡Las contribuciones son bienvenidas!

1. Fork el proyecto
2. Crea tu Feature Branch (`git checkout -b feature/AmazingFeature`)
3. Commit tus cambios (`git commit -m 'Add some AmazingFeature'`)
4. Push al Branch (`git push origin feature/AmazingFeature`)
5. Abre un Pull Request

---

## 🐛 Reportar Bugs

Abrir un issue en GitHub con:
- Descripción del problema
- Pasos para reproducir
- Comportamiento esperado
- Screenshots (si aplica)

---

## 📞 Soporte

- 📧 Email: soporte@tudominio.com
- 💬 Issues: GitHub Issues
- 📖 Docs: [DEPLOY.md](DEPLOY.md), [IMPLEMENTACIONES.md](IMPLEMENTACIONES.md)

---

## 🎯 Roadmap

### v1.0 (Actual)
- ✅ Calendario completo
- ✅ IA conversacional
- ✅ Autenticación
- ✅ Tests
- ✅ Responsive

### v1.1 (Próximo)
- [ ] PWA (Service Worker)
- [ ] Notificaciones push
- [ ] Exportar datos (CSV, PDF)
- [ ] Temas personalizados

### v2.0 (Futuro)
- [ ] Multi-tenant (SaaS)
- [ ] API REST completa
- [ ] Integración Stripe
- [ ] Mobile app (React Native)

---

## 🙏 Agradecimientos

- PHP Community
- SQLite Team
- Todos los contributors

---

<div align="center">

**Hecho con ❤️ para la comunidad**

[⭐ Star](https://github.com/TU_USUARIO/masteragenda-ai/stargazers) | [🍴 Fork](https://github.com/TU_USUARIO/masteragenda-ai/network/members) | [🐛 Report Bug](https://github.com/TU_USUARIO/masteragenda-ai/issues) | [💡 Request Feature](https://github.com/TU_USUARIO/masteragenda-ai/issues)

</div>

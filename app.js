class AgendaInteligente {
    constructor() {
        this.eventos = [];
        this.tareas = [];
        this.fechaActual = new Date();
        this.vistaActual = 'day';
        this.eventoEditando = null;
        this.tareaEditando = null;
        this.API_URL = '/AGENDA/api_sqlite.php';
        this.sugerenciaActual = null;
        this.recordatorios = [];
        this.habitos = {};
        this.usuarioActual = null;
        this.inicializar();
        this.verificarSesion();
    }

    async verificarSesion() {
        try {
            const response = await fetch(`${this.API_URL}?action=verificar_sesion`);
            const data = await response.json();
            
            if (data.success && data.auth) {
                this.usuarioActual = data.data;
                this.mostrarApp();
            } else {
                this.mostrarAuth();
            }
        } catch (error) {
            console.error('Error verificando sesión:', error);
            this.mostrarAuth();
        }
    }

    mostrarAuth() {
        document.getElementById('modal-auth').classList.add('active');
        document.getElementById('app-container').style.display = 'none';
        this.cargarAuthListeners();
    }

    mostrarApp() {
        document.getElementById('modal-auth').classList.remove('active');
        document.getElementById('app-container').style.display = 'block';
        
        if (this.usuarioActual) {
            const userInfo = document.getElementById('user-info');
            if (userInfo) {
                userInfo.textContent = `👤 ${this.usuarioActual.nombre}`;
            }
        }
        
        this.cargarEventosDesdeBD();
        this.iniciarSistemaRecordatorios();
        this.cargarPreferenciasTema();
        this.mostrarResumenInicial();
        this.eventListeners();
        this.cargarVista();
    }

    cargarAuthListeners() {
        document.querySelectorAll('.auth-tab').forEach(tab => {
            tab.addEventListener('click', () => {
                document.querySelectorAll('.auth-tab').forEach(t => t.classList.remove('active'));
                document.querySelectorAll('.auth-form-container').forEach(f => f.classList.remove('active'));
                
                tab.classList.add('active');
                const tabName = tab.getAttribute('data-tab');
                document.getElementById(`auth-${tabName}`).classList.add('active');
            });
        });

        const formLogin = document.getElementById('form-login');
        if (formLogin) {
            formLogin.onsubmit = (e) => this.login(e);
        }

        const formRegister = document.getElementById('form-register');
        if (formRegister) {
            formRegister.onsubmit = (e) => this.registro(e);
        }

        const btnLogout = document.getElementById('btn-logout');
        if (btnLogout) {
            btnLogout.onclick = () => this.logout();
        }
    }

    async login(e) {
        e.preventDefault();
        
        const email = document.getElementById('login-email').value;
        const password = document.getElementById('login-password').value;

        try {
            const response = await fetch(`${this.API_URL}?action=login`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ email, password })
            });

            const data = await response.json();

            if (data.success) {
                this.usuarioActual = data.data;
                this.mostrarNotificacion('¡Bienvenido!', 'success');
                this.mostrarApp();
            }
        } catch (error) {
            console.error('Error en login:', error);
            this.mostrarNotificacion('Error en login', 'error');
        }
    }

    async registro(e) {
        e.preventDefault();
        
        const nombre = document.getElementById('register-nombre').value;
        const email = document.getElementById('register-email').value;
        const password = document.getElementById('register-password').value;

        try {
            const response = await fetch(`${this.API_URL}?action=registro`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ nombre, email, password })
            });

            const data = await response.json();

            if (data.success) {
                this.usuarioActual = data.data;
                this.mostrarNotificacion('¡Cuenta creada exitosamente!', 'success');
                this.mostrarApp();
            }
        } catch (error) {
            console.error('Error en registro:', error);
            this.mostrarNotificacion('Error en registro', 'error');
        }
    }

    async logout() {
        try {
            await fetch(`${this.API_URL}?action=logout`, { method: 'POST' });
            this.usuarioActual = null;
            document.getElementById('app-container').style.display = 'none';
            this.mostrarAuth();
            this.mostrarNotificacion('Sesión cerrada', 'success');
        } catch (error) {
            console.error('Error cerrando sesión:', error);
        }
    }

    inicializar() {
        this.cargarVista();
        this.eventListeners();
        this.actualizarTitulo();
    }

    eventListeners() {
        const btnHoy = document.getElementById('btn-hoy');
        const btnAnterior = document.getElementById('btn-anterior');
        const btnSiguiente = document.getElementById('btn-siguiente');
        const btnNuevoEvento = document.getElementById('btn-nuevo-evento');
        const btnClose = document.querySelector('.btn-close');
        const btnCancel = document.querySelector('.btn-cancel');
        const formEvento = document.getElementById('form-evento');
        const btnEliminar = document.getElementById('btn-eliminar');
        const inputHoraInicio = document.getElementById('evento-hora-inicio');
        const inputFecha = document.getElementById('evento-fecha');
        const btnAplicarSugerencia = document.getElementById('btn-aplicar-sugerencia');
        const btnAutoReorganizar = document.getElementById('btn-auto-reorganizar');

        if (btnHoy) btnHoy.addEventListener('click', () => {
            this.fechaActual = new Date();
            this.renderizar();
        });

        if (btnAnterior) btnAnterior.addEventListener('click', () => {
            this.navegar(-1);
        });

        if (btnSiguiente) btnSiguiente.addEventListener('click', () => {
            this.navegar(1);
        });

        document.querySelectorAll('.btn-view').forEach(btn => {
            btn.addEventListener('click', (e) => {
                document.querySelectorAll('.btn-view').forEach(b => b.classList.remove('active'));
                e.target.classList.add('active');
                this.vistaActual = e.target.dataset.view;
                this.renderizar();
            });
        });

        if (btnNuevoEvento) btnNuevoEvento.addEventListener('click', () => {
            this.abrirModal();
        });

        if (btnClose) btnClose.addEventListener('click', () => {
            this.cerrarModal();
        });

        if (btnCancel) btnCancel.addEventListener('click', () => {
            this.cerrarModal();
        });

        if (formEvento) formEvento.addEventListener('submit', (e) => {
            e.preventDefault();
            this.guardarEvento();
        });

        if (btnEliminar) btnEliminar.addEventListener('click', () => {
            this.eliminarEvento();
        });

        if (inputHoraInicio) inputHoraInicio.addEventListener('change', () => {
            this.verificarConflictos();
            this.sugerirHorario();
        });

        if (inputFecha) inputFecha.addEventListener('change', () => {
            this.verificarConflictos();
            this.sugerirHorario();
        });

        if (btnAplicarSugerencia) btnAplicarSugerencia.addEventListener('click', () => {
            this.aplicarSugerencia();
        });

        if (btnAutoReorganizar) btnAutoReorganizar.addEventListener('click', () => {
            this.reorganizarConflictos();
        });

        document.addEventListener('click', (e) => {
            if (e.target.classList.contains('modal')) {
                this.cerrarModal();
            }
        });

        const btnNuevoObjetivo = document.getElementById('btn-nuevo-objetivo-global');
        if (btnNuevoObjetivo) {
            btnNuevoObjetivo.addEventListener('click', () => this.abrirModalObjetivo());
        }

        const formObjetivo = document.getElementById('form-objetivo');
        if (formObjetivo) {
            formObjetivo.addEventListener('submit', (e) => this.guardarObjetivo(e));
        }

        const btnCloseObjetivo = document.querySelector('.btn-close-objetivo');
        if (btnCloseObjetivo) {
            btnCloseObjetivo.addEventListener('click', () => {
                document.getElementById('modal-objetivo').classList.remove('active');
            });
        }

        const btnCancelObjetivo = document.querySelector('.btn-cancel-objetivo');
        if (btnCancelObjetivo) {
            btnCancelObjetivo.addEventListener('click', () => {
                document.getElementById('modal-objetivo').classList.remove('active');
            });
        }

        const btnAgregarTarea = document.getElementById('btn-agregar-tarea');
        if (btnAgregarTarea) {
            btnAgregarTarea.addEventListener('click', () => this.agregarMicroTarea());
        }

        const asistenteToggle = document.getElementById('asistente-toggle');
        if (asistenteToggle) {
            asistenteToggle.addEventListener('click', () => this.toggleAsistente());
        }

        const asistenteClose = document.getElementById('asistente-close');
        if (asistenteClose) {
            asistenteClose.addEventListener('click', () => this.toggleAsistente());
        }

        const asistenteSend = document.getElementById('asistente-send');
        if (asistenteSend) {
            asistenteSend.addEventListener('click', () => this.enviarMensajeAsistente());
        }

        const asistenteInput = document.getElementById('asistente-input');
        if (asistenteInput) {
            asistenteInput.addEventListener('keypress', (e) => {
                if (e.key === 'Enter') this.enviarMensajeAsistente();
            });
        }

        document.querySelectorAll('.btn-sugerencia').forEach(btn => {
            btn.addEventListener('click', () => {
                const msg = btn.getAttribute('data-msg');
                document.getElementById('asistente-input').value = msg;
                this.enviarMensajeAsistente();
            });
        });

        const btnPlanUpgrade = document.getElementById('btn-plan-upgrade');
        if (btnPlanUpgrade) {
            btnPlanUpgrade.addEventListener('click', () => this.mostrarPlanes());
        }

        const btnToggleDark = document.getElementById('btn-toggle-dark');
        if (btnToggleDark) {
            btnToggleDark.addEventListener('click', () => this.toggleDarkMode());
        }

        const btnClosePlanes = document.querySelector('.btn-close-planes');
        if (btnClosePlanes) {
            btnClosePlanes.addEventListener('click', () => {
                document.getElementById('modal-planes').classList.remove('active');
            });
        }

        const btnNuevaTarea = document.getElementById('btn-nueva-tarea');
        if (btnNuevaTarea) {
            btnNuevaTarea.addEventListener('click', () => this.abrirModalTarea());
        }

        const formTarea = document.getElementById('form-tarea');
        if (formTarea) {
            formTarea.addEventListener('submit', (e) => this.guardarTarea(e));
        }

        const btnCloseTarea = document.querySelector('.btn-close-tarea');
        if (btnCloseTarea) {
            btnCloseTarea.addEventListener('click', () => {
                document.getElementById('modal-tarea').classList.remove('active');
            });
        }

        const btnCancelTarea = document.querySelector('.btn-cancel-tarea');
        if (btnCancelTarea) {
            btnCancelTarea.addEventListener('click', () => {
                document.getElementById('modal-tarea').classList.remove('active');
            });
        }

        document.addEventListener('click', (e) => {
            if (e.target.id === 'modal-tarea') {
                document.getElementById('modal-tarea').classList.remove('active');
            }
        });
    }

    abrirModalTarea(tareaId = null) {
        const modal = document.getElementById('modal-tarea');
        const form = document.getElementById('form-tarea');
        form.reset();

        if (tareaId) {
            this.tareaEditando = tareaId;
            document.getElementById('modal-titulo-tarea').textContent = 'Editar Tarea';
            document.getElementById('tarea-id').value = tareaId;
            
            const tarea = this.tareas ? this.tareas.find(t => t.id === tareaId) : null;
            if (tarea) {
                document.getElementById('tarea-titulo').value = tarea.titulo;
                document.getElementById('tarea-descripcion').value = tarea.descripcion || '';
                document.getElementById('tarea-prioridad').value = tarea.prioridad;
                document.getElementById('tarea-categoria').value = tarea.categoria || '';
                document.getElementById('tarea-fecha-limite').value = tarea.fecha_limite || '';
                document.getElementById('tarea-evento-rel').value = tarea.evento_relacionado || '';
                document.getElementById('tarea-repetitiva').checked = tarea.repetitiva == 1;
            }
        } else {
            this.tareaEditando = null;
            document.getElementById('modal-titulo-tarea').textContent = 'Nueva Tarea';
        }

        modal.classList.add('active');
    }

    async guardarTarea(e) {
        e.preventDefault();

        const id = document.getElementById('tarea-id').value;
        const titulo = document.getElementById('tarea-titulo').value;
        const descripcion = document.getElementById('tarea-descripcion').value;
        const prioridad = document.getElementById('tarea-prioridad').value;
        const categoria = document.getElementById('tarea-categoria').value;
        const fecha_limite = document.getElementById('tarea-fecha-limite').value;
        const evento_relacionado = document.getElementById('tarea-evento-rel').value;
        const repetitiva = document.getElementById('tarea-repetitiva').checked ? 1 : 0;

        try {
            const url = id ? `${this.API_URL}?action=tarea_actualizar` : `${this.API_URL}?action=tarea_crear`;
            const method = id ? 'PUT' : 'POST';

            const data = {
                titulo,
                descripcion,
                prioridad,
                categoria,
                fecha_limite,
                evento_relacionado,
                repetitiva
            };

            if (id) {
                data.id = id;
            }

            const response = await fetch(url, {
                method: method,
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(data)
            });

            const result = await response.json();

            if (result.success) {
                this.mostrarNotificacion(
                    id ? 'Tarea actualizada correctamente' : 'Tarea creada correctamente',
                    'success'
                );
                document.getElementById('modal-tarea').classList.remove('active');
                
                if (this.vistaActual === 'tareas') {
                    await this.renderizarTareas();
                }
            }
        } catch (error) {
            console.error('Error guardando tarea:', error);
            this.mostrarNotificacion('Error guardando la tarea', 'error');
        }
    }

    agregarMicroTarea() {
        const container = document.getElementById('micro-tareas-container');
        const tareaDiv = document.createElement('div');
        tareaDiv.className = 'micro-tarea-item';
        tareaDiv.style.cssText = 'margin: 10px 0; padding: 10px; border: 1px solid #ddd; border-radius: 5px;';
        tareaDiv.innerHTML = `
            <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 10px;">
                <input type="text" class="tarea-titulo" placeholder="Título de la tarea" style="padding: 5px;">
                <select class="tarea-prioridad" style="padding: 5px;">
                    <option value="urgente">Urgente</option>
                    <option value="importante" selected>Importante</option>
                    <option value="delegable">Delegable</option>
                </select>
            </div>
            <input type="text" class="tarea-desc" placeholder="Descripción" style="margin-top: 5px; padding: 5px; width: 100%;">
            <button type="button" class="btn-remove-tarea" style="margin-top: 5px; background: #ef4444; color: white; border: none; padding: 3px 10px; border-radius: 3px; cursor: pointer;">Eliminar</button>
        `;
        container.appendChild(tareaDiv);
        
        tareaDiv.querySelector('.btn-remove-tarea').addEventListener('click', () => {
            tareaDiv.remove();
        });
    }

    navegar(direccion) {
        if (this.vistaActual === 'day') {
            this.fechaActual.setDate(this.fechaActual.getDate() + direccion);
        } else if (this.vistaActual === 'week') {
            this.fechaActual.setDate(this.fechaActual.getDate() + (direccion * 7));
        } else if (this.vistaActual === 'month') {
            this.fechaActual.setMonth(this.fechaActual.getMonth() + direccion);
        }
        this.renderizar();
    }

    actualizarTitulo() {
        const titulo = document.getElementById('titulo-periodo');
        const opciones = { year: 'numeric', month: 'long' };

        if (this.vistaActual === 'day') {
            titulo.textContent = this.fechaActual.toLocaleDateString('es-ES', {
                weekday: 'long',
                year: 'numeric',
                month: 'long',
                day: 'numeric'
            });
        } else if (this.vistaActual === 'week') {
            const inicioSemana = this.obtenerInicioSemana(this.fechaActual);
            const finSemana = new Date(inicioSemana);
            finSemana.setDate(finSemana.getDate() + 6);
            titulo.textContent = `${inicioSemana.getDate()} - ${finSemana.getDate()} ${finSemana.toLocaleDateString('es-ES', { month: 'long', year: 'numeric' })}`;
        } else {
            titulo.textContent = this.fechaActual.toLocaleDateString('es-ES', opciones);
        }
    }

    obtenerInicioSemana(fecha) {
        const fechaTemp = new Date(fecha);
        const dia = fechaTemp.getDay();
        const diferencia = fechaTemp.getDate() - dia + (dia === 0 ? -6 : 1);
        return new Date(fechaTemp.setDate(diferencia));
    }

    renderizar() {
        this.actualizarTitulo();
        this.cargarVista();
    }

    async cargarVista() {
        const container = document.getElementById('calendar-view');
        if (!container) return;
        
        if (this.vistaActual === 'objetivos') {
            await this.renderizarObjetivos();
            return;
        }

        const eventos = this.filtrarEventosPorVista();
        container.innerHTML = '';

        switch (this.vistaActual) {
            case 'day':
                this.renderizarVistaDia(container, eventos);
                break;
            case 'week':
                this.renderizarVistaSemana(container, eventos);
                break;
            case 'month':
                this.renderizarVistaMes(container, eventos);
                break;
        }
    }

    renderizarVistaDia(contenedor, eventosFiltrados = null) {
        contenedor.className = 'calendar-container day-view';
        const eventos = eventosFiltrados || this.obtenerEventosPorFecha(this.fechaActual);

        let html = '<div class="time-slots">';
        for (let hora = 0; hora < 24; hora++) {
            html += `<div class="time-slot">${hora.toString().padStart(2, '0')}:00</div>`;
        }
        html += '</div><div class="day-events">';

        if (eventos.length === 0) {
            html += `
                <div class="empty-state">
                    <div class="icon">📅</div>
                    <h3>No hay eventos</h3>
                    <p>Haz clic en + para crear un evento</p>
                </div>
            `;
        } else {
            eventos.forEach(evento => {
                html += this.crearEventoHTML(evento);
            });
        }

        html += '</div>';
        contenedor.innerHTML = html;

        contenedor.querySelectorAll('.event').forEach(el => {
            el.addEventListener('click', () => {
                this.abrirModal(el.dataset.id);
            });
        });
    }

    renderizarVistaSemana(contenedor) {
        contenedor.className = 'calendar-container week-view';
        const inicioSemana = this.obtenerInicioSemana(this.fechaActual);
        const diasSemana = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];

        let html = '<div class="week-header-time"></div>';

        for (let i = 0; i < 7; i++) {
            const fecha = new Date(inicioSemana);
            fecha.setDate(fecha.getDate() + i);
            const esHoy = this.esMismaFecha(fecha, new Date());

            html += `
                <div class="week-header ${esHoy ? 'today' : ''}">
                    <div class="day-name">${diasSemana[i]}</div>
                    <div class="day-number">${fecha.getDate()}</div>
                </div>
            `;
        }

        for (let hora = 0; hora < 24; hora++) {
            html += `<div class="time-slot">${hora.toString().padStart(2, '0')}:00</div>`;

            for (let i = 0; i < 7; i++) {
                const fecha = new Date(inicioSemana);
                fecha.setDate(fecha.getDate() + i);
                const eventos = this.obtenerEventosPorHora(fecha, hora);

                html += '<div class="day-events">';
                eventos.forEach(evento => {
                    html += this.crearEventoHTML(evento);
                });
                html += '</div>';
            }
        }

        contenedor.innerHTML = html;

        contenedor.querySelectorAll('.event').forEach(el => {
            el.addEventListener('click', () => {
                this.abrirModal(el.dataset.id);
            });
        });
    }

    renderizarVistaMes(contenedor) {
        contenedor.className = 'calendar-container month-view';
        const diasSemana = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];

        diasSemana.forEach(dia => {
            contenedor.innerHTML += `<div class="month-day-header">${dia}</div>`;
        });

        const primerDia = new Date(this.fechaActual.getFullYear(), this.fechaActual.getMonth(), 1);
        const ultimoDia = new Date(this.fechaActual.getFullYear(), this.fechaActual.getMonth() + 1, 0);

        let fechaActual = this.obtenerInicioSemana(primerDia);
        const esMovil = window.innerWidth <= 768;

        while (fechaActual <= ultimoDia || fechaActual.getDay() !== 1) {
            const esMesActual = fechaActual.getMonth() === this.fechaActual.getMonth();
            const esHoy = this.esMismaFecha(fechaActual, new Date());

            const eventos = this.obtenerEventosPorFecha(fechaActual);
            const tieneEventos = eventos.length > 0;

            let html = `<div class="month-day ${esHoy ? 'today' : ''} ${!esMesActual ? 'other-month' : ''} ${tieneEventos ? 'has-events' : ''}" data-fecha="${this.formatearFecha(fechaActual)}">`;
            
            if (esMovil) {
                html += `<div class="day-label">${fechaActual.getDate()}</div>`;
                if (tieneEventos) {
                    html += `<div class="event-badge">${eventos.length}</div>`;
                }
            } else {
                html += `<div class="day-label">${fechaActual.getDate()}</div>`;
                eventos.slice(0, 3).forEach(evento => {
                    html += this.crearEventoHTML(evento, true);
                });

                if (eventos.length > 3) {
                    html += `<div class="event">+${eventos.length - 3} más</div>`;
                }
            }

            html += '</div>';
            contenedor.innerHTML += html;

            fechaActual.setDate(fechaActual.getDate() + 1);

            if (fechaActual > ultimoDia && fechaActual.getDay() === 1) {
                break;
            }
        }

        contenedor.querySelectorAll('.month-day').forEach(dia => {
            dia.addEventListener('click', () => {
                const fecha = dia.getAttribute('data-fecha');
                if (fecha) {
                    this.fechaActual = new Date(fecha + 'T12:00:00');
                    this.vistaActual = 'day';
                    document.querySelectorAll('.btn-view').forEach(btn => btn.classList.remove('active'));
                    document.querySelector('.btn-view[data-view="day"]').classList.add('active');
                    this.cargarVista();
                }
            });
        });

        contenedor.querySelectorAll('.event').forEach(el => {
            el.addEventListener('click', (e) => {
                e.stopPropagation();
                this.abrirModal(el.dataset.id);
            });
        });
    }

    crearEventoHTML(evento, compacto = false) {
        const horaInicio = evento.hora_inicio || evento.horaInicio || '00:00';
        const horaFin = evento.hora_fin || evento.horaFin || '00:00';
        
        if (compacto) {
            return `
                <div class="event prioridad-${evento.prioridad}" data-id="${evento.id}">
                    <span class="event-time">${horaInicio}</span>
                    ${evento.titulo}
                </div>
            `;
        }

        return `
            <div class="event prioridad-${evento.prioridad}" data-id="${evento.id}">
                <span class="event-time">${horaInicio} - ${horaFin}</span>
                <strong>${evento.titulo}</strong>
                ${evento.descripcion ? `<br><small>${evento.descripcion}</small>` : ''}
            </div>
        `;
    }

    obtenerEventosPorFecha(fecha) {
        const fechaStr = this.formatearFecha(fecha);
        return this.eventos
            .filter(e => e.fecha === fechaStr)
            .sort((a, b) => {
                const horaA = a.hora_inicio || a.horaInicio || '';
                const horaB = b.hora_inicio || b.horaInicio || '';
                return horaA.localeCompare(horaB);
            });
    }

    obtenerEventosPorHora(fecha, hora) {
        const fechaStr = this.formatearFecha(fecha);
        return this.eventos.filter(e => {
            if (e.fecha !== fechaStr) return false;
            const horaInicio = e.hora_inicio || e.horaInicio || '';
            const horaValor = parseInt(horaInicio.split(':')[0]);
            return horaValor === hora;
        });
    }

    esMismaFecha(fecha1, fecha2) {
        return fecha1.getFullYear() === fecha2.getFullYear() &&
               fecha1.getMonth() === fecha2.getMonth() &&
               fecha1.getDate() === fecha2.getDate();
    }

    formatearFecha(fecha) {
        const year = fecha.getFullYear();
        const month = String(fecha.getMonth() + 1).padStart(2, '0');
        const day = String(fecha.getDate()).padStart(2, '0');
        return `${year}-${month}-${day}`;
    }

    abrirModal(eventoId = null) {
        const modal = document.getElementById('modal-evento');
        const form = document.getElementById('form-evento');
        form.reset();

        if (eventoId) {
            const evento = this.eventos.find(e => e.id === eventoId);
            if (evento) {
                this.eventoEditando = evento;
                document.getElementById('modal-titulo').textContent = 'Editar Evento';
                document.getElementById('evento-id').value = evento.id;
                document.getElementById('evento-titulo').value = evento.titulo;
                document.getElementById('evento-descripcion').value = evento.descripcion || '';
                document.getElementById('evento-fecha').value = evento.fecha;
                document.getElementById('evento-hora-inicio').value = evento.hora_inicio || evento.horaInicio;
                document.getElementById('evento-hora-fin').value = evento.hora_fin || evento.horaFin;
                document.getElementById('evento-prioridad').value = evento.prioridad;
                document.getElementById('btn-eliminar').classList.remove('hidden');
            }
        } else {
            this.eventoEditando = null;
            document.getElementById('modal-titulo').textContent = 'Nuevo Evento';
            document.getElementById('btn-eliminar').classList.add('hidden');

            const fechaStr = this.formatearFecha(this.fechaActual);
            document.getElementById('evento-fecha').value = fechaStr;
            document.getElementById('evento-hora-inicio').value = '09:00';
            document.getElementById('evento-hora-fin').value = '10:00';
        }

        document.getElementById('conflicto-alert').classList.add('hidden');
        document.getElementById('sugerencia-ia').classList.add('hidden');

        modal.classList.add('active');

        if (!eventoId) {
            this.sugerirHorario();
        }
    }

    cerrarModal() {
        const modal = document.getElementById('modal-evento');
        modal.classList.remove('active');
        this.eventoEditando = null;
    }

    async guardarEvento() {
        const evento = {
            id: document.getElementById('evento-id').value || 'evt_' + Date.now(),
            titulo: document.getElementById('evento-titulo').value,
            descripcion: document.getElementById('evento-descripcion').value,
            fecha: document.getElementById('evento-fecha').value,
            hora_inicio: document.getElementById('evento-hora-inicio').value,
            hora_fin: document.getElementById('evento-hora-fin').value,
            prioridad: document.getElementById('evento-prioridad').value
        };

        const exito = await this.guardarEventoEnBD(evento);
        
        if (exito) {
            this.cerrarModal();
        }
    }

    async eliminarEvento() {
        if (this.eventoEditando && confirm('¿Estás seguro de eliminar este evento?')) {
            const exito = await this.eliminarEventoDeBD(this.eventoEditando.id);
            if (exito) {
                this.cerrarModal();
            }
        }
    }

    verificarConflictos() {
        const fecha = document.getElementById('evento-fecha').value;
        const horaInicio = document.getElementById('evento-hora-inicio').value;
        const horaFin = document.getElementById('evento-hora-fin').value;
        const eventoId = document.getElementById('evento-id').value;

        if (!fecha || !horaInicio || !horaFin) return;

        const conflictos = this.detectarConflictos(fecha, horaInicio, horaFin, eventoId);

        if (conflictos.length > 0) {
            document.getElementById('conflicto-alert').classList.remove('hidden');
            const conflicto = conflictos[0];
            const horaInicioConf = conflicto.hora_inicio || conflicto.horaInicio;
            const horaFinConf = conflicto.hora_fin || conflicto.horaFin;
            document.getElementById('conflicto-texto').textContent =
                `Conflicto con "${conflicto.titulo}" (${horaInicioConf}-${horaFinConf})`;
        } else {
            document.getElementById('conflicto-alert').classList.add('hidden');
        }
    }

    detectarConflictos(fecha, horaInicio, horaFin, eventoId = null) {
        return this.eventos.filter(e => {
            if (e.id === eventoId) return false;
            if (e.fecha !== fecha) return false;

            const inicioExistente = e.hora_inicio || e.horaInicio;
            const finExistente = e.hora_fin || e.horaFin;

            return (horaInicio < finExistente && horaFin > inicioExistente);
        });
    }

    sugerirHorario() {
        const fecha = document.getElementById('evento-fecha').value;
        if (!fecha) return;

        const sugerencia = this.IASugerirHorario(fecha);

        if (sugerencia) {
            document.getElementById('sugerencia-ia').classList.remove('hidden');
            document.getElementById('sugerencia-texto').textContent = sugerencia.mensaje;
            this.sugerenciaActual = sugerencia;
        } else {
            document.getElementById('sugerencia-ia').classList.add('hidden');
        }
    }

    IASugerirHorario(fecha) {
        const eventosDia = this.eventos
            .filter(e => e.fecha === fecha)
            .sort((a, b) => {
                const horaA = a.hora_inicio || a.horaInicio || '';
                const horaB = b.hora_inicio || b.horaInicio || '';
                return horaA.localeCompare(horaB);
            });

        if (eventosDia.length === 0) {
            return {
                horaInicio: '09:00',
                horaFin: '10:00',
                mensaje: 'El día está libre. Sugerencia: 09:00 - 10:00 (horario óptimo de productividad)'
            };
        }

        const horarioLaboral = { inicio: 8, fin: 18 };
        const bloquesOcupados = eventosDia.map(e => ({
            inicio: this.convertirHoraAMinutos(e.hora_inicio || e.horaInicio),
            fin: this.convertirHoraAMinutos(e.hora_fin || e.horaFin)
        }));

        const duracionSugerida = 60;
        let mejorHorario = null;
        let mejorPuntuacion = -1;

        for (let hora = horarioLaboral.inicio; hora < horarioLaboral.fin; hora++) {
            const inicio = hora * 60;
            const fin = inicio + duracionSugerida;

            const hayConflicto = bloquesOcupados.some(b =>
                inicio < b.fin && fin > b.inicio
            );

            if (!hayConflicto) {
                let puntuacion = 100;

                if (hora >= 9 && hora <= 11) {
                    puntuacion += 20;
                } else if (hora >= 14 && hora <= 16) {
                    puntuacion += 10;
                }

                const distanciaAlPrimerEvento = bloquesOcupados.length > 0 ?
                    Math.abs(inicio - bloquesOcupados[0].inicio) : 100;
                puntuacion += Math.min(distanciaAlPrimerEvento / 10, 10);

                if (puntuacion > mejorPuntuacion) {
                    mejorPuntuacion = puntuacion;
                    mejorHorario = {
                        horaInicio: `${Math.floor(inicio / 60).toString().padStart(2, '0')}:${(inicio % 60).toString().padStart(2, '0')}`,
                        horaFin: `${Math.floor(fin / 60).toString().padStart(2, '0')}:${(fin % 60).toString().padStart(2, '0')}`,
                        mensaje: ''
                    };
                }
            }
        }

        if (mejorHorario) {
            mejorHorario.mensaje = `Horario óptimo sugerido: ${mejorHorario.horaInicio} - ${mejorHorario.horaFin} (puntuación: ${mejorPuntuacion})`;
            return mejorHorario;
        }

        const ultimoEvento = bloquesOcupados[bloquesOcupados.length - 1];
        const inicio = ultimoEvento.fin;
        const fin = inicio + duracionSugerida;

        return {
            horaInicio: `${Math.floor(inicio / 60).toString().padStart(2, '0')}:${(inicio % 60).toString().padStart(2, '0')}`,
            horaFin: `${Math.floor(fin / 60).toString().padStart(2, '0')}:${(fin % 60).toString().padStart(2, '0')}`,
            mensaje: 'No hay horarios libres en horario laboral. Sugerencia después del último evento.'
        };
    }

    convertirHoraAMinutos(hora) {
        const [horas, minutos] = hora.split(':').map(Number);
        return horas * 60 + minutos;
    }

    aplicarSugerencia() {
        if (this.sugerenciaActual) {
            document.getElementById('evento-hora-inicio').value = this.sugerenciaActual.horaInicio;
            document.getElementById('evento-hora-fin').value = this.sugerenciaActual.horaFin;
            document.getElementById('sugerencia-ia').classList.add('hidden');
            this.verificarConflictos();
        }
    }

    async reorganizarConflictos() {
        const fecha = document.getElementById('evento-fecha').value;
        const horaInicio = document.getElementById('evento-hora-inicio').value;
        const horaFin = document.getElementById('evento-hora-fin').value;
        const eventoId = document.getElementById('evento-id').value;

        const conflictos = this.detectarConflictos(fecha, horaInicio, horaFin, eventoId);

        if (conflictos.length === 0) return;

        const duracionEvento = this.convertirHoraAMinutos(horaFin) - this.convertirHoraAMinutos(horaInicio);
        let nuevaHoraInicio = this.convertirHoraAMinutos(horaFin);

        conflictos.forEach(conflicto => {
            const index = this.eventos.findIndex(e => e.id === conflicto.id);
            const horaInicioConflicto = conflicto.hora_inicio || conflicto.horaInicio;
            const horaFinConflicto = conflicto.hora_fin || conflicto.horaFin;
            const duracionConflicto = this.convertirHoraAMinutos(horaFinConflicto) -
                                     this.convertirHoraAMinutos(horaInicioConflicto);

            while (true) {
                const nuevaFin = nuevaHoraInicio + duracionConflicto;
                const hayConflicto = this.eventos.some(e => {
                    if (e.id === conflicto.id || e.fecha !== fecha) return false;
                    const inicioExistente = this.convertirHoraAMinutos(e.hora_inicio || e.horaInicio);
                    const finExistente = this.convertirHoraAMinutos(e.hora_fin || e.horaFin);
                    return nuevaHoraInicio < finExistente && nuevaFin > inicioExistente;
                });

                if (!hayConflicto) {
                    this.eventos[index].hora_inicio = `${Math.floor(nuevaHoraInicio / 60).toString().padStart(2, '0')}:${(nuevaHoraInicio % 60).toString().padStart(2, '0')}`;
                    this.eventos[index].hora_fin = `${Math.floor(nuevaFin / 60).toString().padStart(2, '0')}:${(nuevaFin % 60).toString().padStart(2, '0')}`;
                    break;
                }

                nuevaHoraInicio += 30;

                if (nuevaHoraInicio >= 24 * 60) {
                    const fechaObj = new Date(fecha);
                    fechaObj.setDate(fechaObj.getDate() + 1);
                    this.eventos[index].fecha = this.formatearFecha(fechaObj);
                    nuevaHoraInicio = 8 * 60;
                    break;
                }
            }
        });

        await this.cargarEventosDesdeBD();
        this.verificarConflictos();
        this.mostrarNotificacion('Conflictos resueltos automáticamente', 'success');
    }

    async cargarEventosDesdeBD() {
        try {
            const fechaInicio = new Date(this.fechaActual.getFullYear(), this.fechaActual.getMonth() - 1, 1);
            const fechaFin = new Date(this.fechaActual.getFullYear(), this.fechaActual.getMonth() + 2, 0);
            
            const url = `${this.API_URL}?action=by_range&fecha_inicio=${this.formatearFecha(fechaInicio)}&fecha_fin=${this.formatearFecha(fechaFin)}`;
            console.log('URL de API:', url);
            const response = await fetch(url);
            const text = await response.text();
            console.log('Respuesta raw:', text);
            
            const data = JSON.parse(text);
            
            if (data.success) {
                this.eventos = data.data;
                this.renderizar();
                this.iniciarSistemaAlertas();
                setTimeout(() => this.verificarTareasPendientes(), 3000);
            } else {
                console.error('Error al cargar eventos:', data.error);
                this.mostrarNotificacion('Error al cargar datos', 'error');
            }
        } catch (error) {
            console.error('Error de conexión:', error);
            this.mostrarNotificacion('Error de conexión con la base de datos', 'error');
        }
    }

    async guardarEventoEnBD(evento) {
        try {
            const method = this.eventoEditando ? 'PUT' : 'POST';
            const response = await fetch(this.API_URL, {
                method: method,
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(evento)
            });
            
            const data = await response.json();
            
            if (data.success) {
                await this.cargarEventosDesdeBD();
                this.mostrarNotificacion(
                    this.eventoEditando ? 'Evento actualizado' : 'Evento creado',
                    'success'
                );
                return true;
            } else {
                this.mostrarNotificacion(data.error, 'error');
                return false;
            }
        } catch (error) {
            console.error('Error al guardar:', error);
            this.mostrarNotificacion('Error al guardar en la base de datos', 'error');
            return false;
        }
    }

    async eliminarEventoDeBD(eventoId) {
        try {
            const response = await fetch(this.API_URL, {
                method: 'DELETE',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ id: eventoId })
            });
            
            const data = await response.json();
            
            if (data.success) {
                await this.cargarEventosDesdeBD();
                this.mostrarNotificacion('Evento eliminado', 'success');
                return true;
            } else {
                this.mostrarNotificacion(data.error, 'error');
                return false;
            }
        } catch (error) {
            console.error('Error al eliminar:', error);
            this.mostrarNotificacion('Error al eliminar de la base de datos', 'error');
            return false;
        }
    }

    mostrarNotificacion(mensaje, tipo = 'success') {
        const notificacion = document.createElement('div');
        notificacion.style.cssText = `
            position: fixed;
            top: 20px;
            right: 20px;
            padding: 15px 25px;
            border-radius: 8px;
            color: white;
            font-weight: 600;
            z-index: 10000;
            animation: slideIn 0.3s ease;
            background: ${tipo === 'success' ? '#10b981' : tipo === 'error' ? '#ef4444' : '#f59e0b'};
        `;
        notificacion.textContent = mensaje;
        document.body.appendChild(notificacion);

        setTimeout(() => {
            notificacion.style.animation = 'slideOut 0.3s ease';
            setTimeout(() => notificacion.remove(), 300);
        }, 3000);
    }

    iniciarSistemaAlertas() {
        setInterval(() => {
            this.verificarProximosEventos();
        }, 60000);
        this.verificarProximosEventos();
    }

    verificarProximosEventos() {
        const ahora = new Date();
        const fechaHoy = this.formatearFecha(ahora);
        const horaActual = ahora.getHours() * 60 + ahora.getMinutes();
        
        console.log('Verificando alertas - Fecha:', fechaHoy, 'Hora actual (min):', horaActual, 'Eventos totales:', this.eventos.length);

        const eventosHoy = this.eventos.filter(e => e.fecha === fechaHoy);
        console.log('Eventos hoy:', eventosHoy.length, eventosHoy);

        eventosHoy.forEach(evento => {
            const [hora, minutos] = (evento.hora_inicio || evento.horaInicio).split(':').map(Number);
            const horaEvento = hora * 60 + minutos;
            const diferencia = horaEvento - horaActual;
            
            console.log('Evento:', evento.titulo, 'Hora:', evento.hora_inicio || evento.horaInicio, 'Diferencia:', diferencia, 'min');

            if (diferencia === 60) {
                console.log('ALERTA: Evento próximo!', evento.titulo);
                this.mostrarAlertaEvento(evento);
            }
        });
    }

    mostrarAlertaEvento(evento) {
        const clave = `alerta_${evento.id}_${evento.fecha}`;
        if (sessionStorage.getItem(clave)) return;
        sessionStorage.setItem(clave, 'true');

        const notificacion = document.createElement('div');
        notificacion.style.cssText = `
            position: fixed;
            top: 20px;
            right: 20px;
            padding: 20px 30px;
            border-radius: 8px;
            background: #3b82f6;
            color: white;
            font-weight: 600;
            z-index: 10000;
            animation: slideIn 0.3s ease;
            box-shadow: 0 4px 12px rgba(59, 130, 246, 0.4);
            max-width: 350px;
        `;
        notificacion.innerHTML = `
            <div style="font-size: 14px; margin-bottom: 8px;">⏰ Recordatorio</div>
            <div style="font-size: 16px;">${evento.titulo}</div>
            <div style="font-size: 13px; margin-top: 8px; opacity: 0.9;">
                Comienza en 1 hora (${evento.hora_inicio || evento.horaInicio})
            </div>
        `;

        document.body.appendChild(notificacion);

        setTimeout(() => {
            notificacion.style.animation = 'slideOut 0.3s ease';
            setTimeout(() => notificacion.remove(), 300);
        }, 8000);
    }

    async cargarVista() {
        const container = document.getElementById('calendar-view');
        
        if (this.vistaActual === 'objetivos') {
            await this.renderizarObjetivos();
            return;
        }
        
        if (this.vistaActual === 'analisis') {
            await this.renderizarAnalisis();
            return;
        }
        
        if (this.vistaActual === 'pausas') {
            await this.renderizarPausas();
            return;
        }
        
        if (this.vistaActual === 'tareas') {
            await this.renderizarTareas();
            return;
        }

        const eventos = this.filtrarEventosPorVista();
        container.innerHTML = '';

        switch (this.vistaActual) {
            case 'day':
                this.renderizarVistaDia(container, eventos);
                break;
            case 'week':
                this.renderizarVistaSemana(container, eventos);
                break;
            case 'month':
                this.renderizarVistaMes(container, eventos);
                break;
        }
    }

    filtrarEventosPorVista() {
        const inicio = this.getInicioVista();
        const fin = this.getFinVista();
        
        return this.eventos.filter(e => {
            const fecha = new Date(e.fecha);
            return fecha >= inicio && fecha <= fin;
        });
    }

    getInicioVista() {
        switch (this.vistaActual) {
            case 'day':
                return new Date(this.fechaActual.getFullYear(), this.fechaActual.getMonth(), this.fechaActual.getDate());
            case 'week':
                const diaSemana = this.fechaActual.getDay();
                const inicioSemana = new Date(this.fechaActual);
                inicioSemana.setDate(this.fechaActual.getDate() - diaSemana);
                return inicioSemana;
            case 'month':
                return new Date(this.fechaActual.getFullYear(), this.fechaActual.getMonth(), 1);
            default:
                return this.fechaActual;
        }
    }

    getFinVista() {
        switch (this.vistaActual) {
            case 'day':
                return new Date(this.fechaActual.getFullYear(), this.fechaActual.getMonth(), this.fechaActual.getDate(), 23, 59, 59);
            case 'week':
                const diaSemana = this.fechaActual.getDay();
                const inicioSemana = new Date(this.fechaActual);
                inicioSemana.setDate(this.fechaActual.getDate() - diaSemana);
                const finSemana = new Date(inicioSemana);
                finSemana.setDate(inicioSemana.getDate() + 6);
                return new Date(finSemana.getFullYear(), finSemana.getMonth(), finSemana.getDate(), 23, 59, 59);
            case 'month':
                return new Date(this.fechaActual.getFullYear(), this.fechaActual.getMonth() + 1, 0, 23, 59, 59);
            default:
                return this.fechaActual;
        }
    }

    async renderizarObjetivos() {
        const container = document.getElementById('calendar-view');
        
        try {
            const response = await fetch(`${this.API_URL}?action=objetivos`);
            const text = await response.text();
            const data = JSON.parse(text);
            
            if (data.success) {
                const objetivos = data.data;
                
                container.innerHTML = `
                    <div class="objetivos-container">
                        <div class="objetivos-header">
                            <h2>🎯 Planificador de Objetivos</h2>
                            <button id="btn-nuevo-objetivo" class="btn btn-primary">+ Nuevo Objetivo</button>
                        </div>
                        
                        <div class="objetivos-stats">
                            <div class="stat-card">
                                <div class="stat-value">${objetivos.length}</div>
                                <div class="stat-label">Total Objetivos</div>
                            </div>
                            <div class="stat-card">
                                <div class="stat-value">${objetivos.filter(o => o.progreso === 100).length}</div>
                                <div class="stat-label">Completados</div>
                            </div>
                            <div class="stat-card">
                                <div class="stat-value">${objetivos.filter(o => o.tipo === 'corto_plazo').length}</div>
                                <div class="stat-label">Corto Plazo</div>
                            </div>
                        </div>
                        
                        <div class="objetivos-grid">
                            ${objetivos.length === 0 ? '<p class="no-eventos">No hay objetivos. ¡Crea uno nuevo!</p>' : ''}
                            ${objetivos.map(obj => this.renderizarObjetivo(obj)).join('')}
                        </div>
                    </div>
                `;
                
                document.getElementById('btn-nuevo-objetivo').addEventListener('click', () => this.abrirModalObjetivo());
                
                objetivos.forEach(obj => {
                    const btnCompletar = document.getElementById(`btn-completar-${obj.id}`);
                    if (btnCompletar) {
                        btnCompletar.addEventListener('click', () => this.completarObjetivo(obj.id));
                    }
                    
                    const btnEditar = document.getElementById(`btn-editar-${obj.id}`);
                    if (btnEditar) {
                        btnEditar.addEventListener('click', () => this.editarObjetivo(obj));
                    }
                });
            }
        } catch (error) {
            console.error('Error cargando objetivos:', error);
        }
    }

    renderizarObjetivo(obj) {
        const prioridades = ['urgente', 'importante', 'delegable'];
        const colores = {
            'corto_plazo': '#ef4444',
            'mediano_plazo': '#f59e0b',
            'largo_plazo': '#10b981'
        };
        
        return `
            <div class="objetivo-card" style="border-left: 4px solid ${colores[obj.tipo] || '#3b82f6'}">
                <div class="objetivo-header">
                    <h3>${obj.titulo}</h3>
                    <div class="objetivo-actions">
                        <button id="btn-editar-${obj.id}" class="btn btn-sm btn-secondary">Editar</button>
                        <button id="btn-completar-${obj.id}" class="btn btn-sm btn-primary">Completar</button>
                    </div>
                </div>
                <p class="objetivo-desc">${obj.descripcion || ''}</p>
                <div class="objetivo-meta">
                    <span class="meta-item">📅 ${obj.tipo.replace('_', ' ')}</span>
                    ${obj.fecha_limite ? `<span class="meta-item">⏱️ ${obj.fecha_limite}</span>` : ''}
                    <span class="meta-item">📊 ${obj.progreso}%</span>
                </div>
                <div class="progress-bar">
                    <div class="progress-fill" style="width: ${obj.progreso}%"></div>
                </div>
            </div>
        `;
    }

    abrirModalObjetivo(objetivo = null) {
        const modal = document.getElementById('modal-objetivo');
        modal.classList.add('active');
        
        if (objetivo) {
            document.getElementById('objetivo-id').value = objetivo.id;
            document.getElementById('objetivo-titulo').value = objetivo.titulo;
            document.getElementById('objetivo-descripcion').value = objetivo.descripcion || '';
            document.getElementById('objetivo-tipo').value = objetivo.tipo;
            document.getElementById('objetivo-fecha-limite').value = objetivo.fecha_limite || '';
            document.getElementById('modal-titulo-objetivo').textContent = 'Editar Objetivo';
        } else {
            document.getElementById('form-objetivo').reset();
            document.getElementById('objetivo-id').value = '';
            document.getElementById('modal-titulo-objetivo').textContent = 'Nuevo Objetivo';
        }
        
        document.getElementById('micro-tareas-container').innerHTML = '';
    }

    async guardarObjetivo(event) {
        event.preventDefault();
        
        const microTareasElements = document.querySelectorAll('.micro-tarea-item');
        const microTareas = Array.from(microTareasElements).map((el, index) => ({
            titulo: el.querySelector('.tarea-titulo').value,
            descripcion: el.querySelector('.tarea-desc').value,
            prioridad: el.querySelector('.tarea-prioridad').value
        })).filter(t => t.titulo);
        
        const objetivo = {
            id: document.getElementById('objetivo-id').value || 'obj_' + Date.now(),
            titulo: document.getElementById('objetivo-titulo').value,
            descripcion: document.getElementById('objetivo-descripcion').value,
            tipo: document.getElementById('objetivo-tipo').value,
            fecha_limite: document.getElementById('objetivo-fecha-limite').value,
            micro_tareas: microTareas
        };
        
        try {
            const isEdit = document.getElementById('objetivo-id').value !== '';
            const method = isEdit ? 'PUT' : 'POST';
            const action = isEdit ? 'objetivo' : 'objetivo';
            
            const response = await fetch(`${this.API_URL}?action=${action}`, {
                method: method,
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(objetivo)
            });
            
            const data = await response.json();
            
            if (data.success) {
                document.getElementById('modal-objetivo').classList.remove('active');
                this.renderizarObjetivos();
                this.mostrarNotificacion('Objetivo guardado exitosamente', 'success');
            }
        } catch (error) {
            console.error('Error guardando objetivo:', error);
            this.mostrarNotificacion('Error al guardar el objetivo', 'error');
        }
    }

    async completarObjetivo(id) {
        try {
            const response = await fetch(`${this.API_URL}?action=objetivo`, {
                method: 'DELETE',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ id })
            });
            
            const data = await response.json();
            
            if (data.success) {
                this.renderizarObjetivos();
                this.mostrarNotificacion('¡Objetivo completado!', 'success');
            }
        } catch (error) {
            console.error('Error completando objetivo:', error);
        }
    }

    editarObjetivo(objetivo) {
        this.abrirModalObjetivo(objetivo);
    }

    detectarTareasRepetitivas() {
        const tituloCount = {};
        this.eventos.forEach(e => {
            const titulo = (e.titulo || '').toLowerCase().trim();
            tituloCount[titulo] = (tituloCount[titulo] || 0) + 1;
        });
        
        const repetitivas = Object.entries(tituloCount)
            .filter(([_, count]) => count >= 2)
            .map(([titulo, count]) => ({ titulo, count }));
        
        if (repetitivas.length > 0) {
            this.mostrarSugerenciaAutomatizacion(repetitivas);
        }
    }

    mostrarSugerenciaAutomatizacion(repetitivas) {
        const sugerencia = document.createElement('div');
        sugerencia.style.cssText = `
            position: fixed;
            bottom: 20px;
            left: 20px;
            padding: 15px 25px;
            background: #1E3A8A;
            color: white;
            border-radius: 8px;
            z-index: 10000;
            animation: slideIn 0.3s ease;
            max-width: 350px;
        `;
        
        sugerencia.innerHTML = `
            <div style="font-weight: 600; margin-bottom: 8px;">🤖 IA Detectó Tareas Repetitivas</div>
            <div style="font-size: 13px; margin-bottom: 12px;">
                ${repetitivas.map(t => `"${t.titulo}" (${t.count} veces)`).join('<br>')}
            </div>
            <button class="btn btn-sm" style="background: white; color: #1E3A8A;" onclick="this.parentElement.remove()">Automatizar</button>
            <button class="btn btn-sm" style="background: transparent; color: white; margin-left: 8px;" onclick="this.parentElement.remove()">Ignorar</button>
        `;
        
        document.body.appendChild(sugerencia);
    }

    toggleAsistente() {
        const panel = document.getElementById('asistente-panel');
        panel.classList.toggle('active');
    }

    async enviarMensajeAsistente() {
        const input = document.getElementById('asistente-input');
        const mensaje = input.value.trim();
        
        if (!mensaje) return;
        
        this.mostrarMensaje(mensaje, 'usuario');
        input.value = '';
        
        this.mostrarTyping();
        
        await new Promise(resolve => setTimeout(resolve, 1000));
        
        this.eliminarTyping();
        
        const respuesta = await this.procesarConsultaIA(mensaje);
        this.mostrarMensaje(respuesta, 'ia');
    }

    mostrarMensaje(texto, tipo) {
        const chat = document.getElementById('asistente-chat');
        const mensajeDiv = document.createElement('div');
        mensajeDiv.className = `mensaje ${tipo}`;
        mensajeDiv.innerHTML = `<div class="mensaje-burbuja">${texto}</div>`;
        chat.appendChild(mensajeDiv);
        chat.scrollTop = chat.scrollHeight;
    }

    mostrarTyping() {
        const chat = document.getElementById('asistente-chat');
        const typingDiv = document.createElement('div');
        typingDiv.className = 'mensaje ia';
        typingDiv.id = 'typing-indicator';
        typingDiv.innerHTML = `
            <div class="typing-indicator">
                <div class="typing-dot"></div>
                <div class="typing-dot"></div>
                <div class="typing-dot"></div>
            </div>
        `;
        chat.appendChild(typingDiv);
        chat.scrollTop = chat.scrollHeight;
    }

    eliminarTyping() {
        const typing = document.getElementById('typing-indicator');
        if (typing) typing.remove();
    }

    async procesarConsultaIA(mensaje) {
        const msg = mensaje.toLowerCase();
        
        if (msg.includes('predic') || msg.includes('cuándo') || msg.includes('cuando') || msg.includes('tardar')) {
            return await this.consultaPrediccion(msg);
        }
        
        if (msg.includes('optimiza') || msg.includes('reorganiza') || msg.includes('mejor momento')) {
            return await this.consultaOptimizacion(msg);
        }
        
        if (msg.includes('recomienda') || msg.includes('sugiere') || msg.includes('mejor para')) {
            return await this.consultaRecomendacion(msg);
        }
        
        if (msg.includes('aprend') || msg.includes('rutina') || msg.includes('patrón') || msg.includes('patron')) {
            return await this.consultaAprendizaje();
        }
        
        if (msg.includes('qué debo hacer') || msg.includes('que debo hacer') || msg.includes('pendiente')) {
            return this.consultaQueHacer();
        }
        
        if (msg.includes('estadística') || msg.includes('estadistica') || msg.includes('resumen')) {
            return this.consultaEstadisticas();
        }
        
        if (msg.includes('hola') || msg.includes('buenas')) {
            return "¡Hola! 👋 Soy tu asistente personal IA con capacidades avanzadas:\n\n" +
                   "🔹 **Predicción**: ¿Cuándo harás una tarea? ¿Cuánto tardarás?\n" +
                   "🔹 **Optimización**: Reorganizo tu agenda automáticamente\n" +
                   "🔹 **Recomendación**: Te digo el mejor momento para cada tarea\n" +
                   "🔹 **Aprendizaje**: Detecto tus rutinas y patrones\n\n" +
                   "¿Qué necesitas?";
        }
        
        return "Entiendo tu consulta. Como IA avanzada, puedo ayudarte con:\n\n" +
               "• **'Predice cuándo haré [tarea]'** - Estimo duración y mejor horario\n" +
               "• **'Optimiza mi día'** - Reorganizo eventos automáticamente\n" +
               "• **'Recomienda horario para [tarea]'** - Encuentro el mejor momento\n" +
               "• **'Detecta mis rutinas'** - Analizo tus patrones de comportamiento\n\n" +
               "¿Qué deseas hacer?";
    }
    
    async consultaPrediccion(msg) {
        const match = msg.match(/(?:predic|cuándo|cuando|tardar)(?:e|s|)?\s*(?:que|qué)?\s*(.+)/i);
        const tarea = match ? match[1].trim() : 'reunión';
        
        try {
            const response = await fetch(`${this.API_URL}?action=ia_prediccion_tarea&titulo=${encodeURIComponent(tarea)}`);
            const data = await response.json();
            
            if (data.success) {
                const pred = data.data;
                let respuesta = `🔮 **Predicción para "${tarea}":\n\n`;
                respuesta += `⏱️ Duración estimada: ${pred.duracion_estimada}\n`;
                respuesta += `🕐 Hora recomendada: ${pred.hora_recomendada}\n`;
                respuesta += `📅 Día recomendado: ${pred.dia_recomendado}\n`;
                respuesta += `🎯 Confianza: ${pred.confianza}\n`;
                
                if (pred.mensaje) {
                    respuesta += `\n💡 ${pred.mensaje}`;
                }
                
                return respuesta;
            }
        } catch (error) {
            console.error('Error en predicción:', error);
        }
        
        return "No pude procesar la predicción. Intenta con una tarea específica.";
    }
    
    async consultaOptimizacion(msg) {
        const fechaHoy = this.formatearFecha(new Date());
        
        try {
            const response = await fetch(`${this.API_URL}?action=ia_mejor_momento&fecha=${fechaHoy}&duracion=60`);
            const data = await response.json();
            
            if (data.success) {
                const momento = data.data;
                let respuesta = `🚀 **Optimización de tu día:**\n\n`;
                respuesta += `🎯 **Mejor momento encontrado:**\n`;
                respuesta += `• Hora: ${momento.hora}\n`;
                respuesta += `• Duración disponible: ${momento.duracion_disponible}\n`;
                respuesta += `• Nivel de energía estimado: ${momento.energia_estimada}\n\n`;
                respuesta += `**Recomendación IA:** Programa tus tareas más importantes en este horario para máxima productividad.`;
                
                if (momento.mensaje) {
                    respuesta += `\n\n💡 ${momento.mensaje}`;
                }
                
                return respuesta;
            }
        } catch (error) {
            console.error('Error en optimización:', error);
        }
        
        return this.consultaOptimizarDia();
    }
    
    async consultaRecomendacion(msg) {
        const match = msg.match(/(?:recomienda|sugiere|mejor)\s*(?:para|momento|hora)?\s*(.+)/i);
        const tarea = match ? match[1].trim() : 'trabajar';
        
        const fechaHoy = this.formatearFecha(new Date());
        
        try {
            const response = await fetch(`${this.API_URL}?action=ia_mejor_momento&fecha=${fechaHoy}&duracion=90`);
            const data = await response.json();
            
            if (data.success) {
                const momento = data.data;
                let respuesta = `💡 **Recomendación personalizada:**\n\n`;
                respuesta += `Para "**${tarea}**", el mejor momento es:\n\n`;
                respuesta += `🕐 **${momento.hora}**\n`;
                respuesta += `⏱️ Duración disponible: ${momento.duracion_disponible}\n`;
                respuesta += `⚡ Energía estimada: ${momento.energia_estimada}\n\n`;
                respuesta += `🧠 **Por qué este horario:**\n`;
                respuesta += `Este momento tiene el menor conflicto de eventos y coincide con tu nivel de energía más alto.`;
                
                return respuesta;
            }
        } catch (error) {
            console.error('Error en recomendación:', error);
        }
        
        return this.consultaSugerencia();
    }
    
    async consultaAprendizaje() {
        try {
            const response = await fetch(`${this.API_URL}?action=ia_aprendizaje`);
            const data = await response.json();
            
            if (data.success) {
                const rutinas = data.data.rutinas;
                const aprendizaje = data.data.aprendizaje;
                
                let respuesta = `🧠 **Análisis de Aprendizaje IA:**\n\n`;
                
                if (rutinas.length > 0) {
                    respuesta += `**Rutinas detectadas:**\n\n`;
                    rutinas.slice(0, 5).forEach(rutina => {
                        respuesta += `• **${rutina.tarea}**\n`;
                        respuesta += `  - Frecuencia: ${rutina.frecuencia}\n`;
                        respuesta += `  - Duración promedio: ${rutina.duracion_promedio}\n`;
                        respuesta += `  - Días: ${rutina.dias}\n`;
                        respuesta += `  - Patrón: ${rutina.patron}\n\n`;
                    });
                } else {
                    respuesta += `Aún no detecto rutinas claras. Necesito más datos de tus eventos.\n\n`;
                }
                
                respuesta += `\n📊 **Datos de aprendizaje:**\n`;
                aprendizaje.forEach(item => {
                    respuesta += `• ${item.tipo}: ${item.cantidad} registros\n`;
                });
                
                return respuesta;
            }
        } catch (error) {
            console.error('Error en aprendizaje:', error);
        }
        
        return "No pude acceder a los datos de aprendizaje. Verifica que haya suficientes eventos registrados.";
    }

    consultaQueHacer() {
        const ahora = new Date();
        const fechaHoy = this.formatearFecha(ahora);
        const horaActual = ahora.getHours() * 60 + ahora.getMinutes();
        
        const eventosHoy = this.eventos.filter(e => e.fecha === fechaHoy);
        const proximos = eventosHoy.filter(e => {
            const [hora, min] = (e.hora_inicio || e.horaInicio).split(':').map(Number);
            return (hora * 60 + min) >= horaActual;
        });
        
        if (proximos.length === 0) {
            return "🎉 ¡No tienes eventos pendientes para hoy! Es un buen momento para descansar o trabajar en tus objetivos.";
        }
        
        let respuesta = "📋 **Tus próximos eventos:**\n\n";
        proximos.slice(0, 5).forEach((evento, i) => {
            const hora = evento.hora_inicio || evento.horaInicio;
            respuesta += `${i + 1}. **${evento.titulo}**\n   ⏰ ${hora} - ${evento.hora_fin || evento.horaFin}\n`;
            if (evento.prioridad === 'alta') respuesta += '   🔴 Prioridad alta\n';
            respuesta += '\n';
        });
        
        return respuesta;
    }

    consultaOptimizarDia() {
        const ahora = new Date();
        const fechaHoy = this.formatearFecha(ahora);
        const eventosHoy = this.eventos.filter(e => e.fecha === fechaHoy);
        
        if (eventosHoy.length === 0) {
            return "📅 No tienes eventos hoy. Es un perfecto día para:\n\n• Planificar tus objetivos a largo plazo\n• Trabajar en tareas importantes sin interrupciones\n• Organizar tu semana\n\n¿Quieres que te ayude a crear algunos objetivos?";
        }
        
        const altaPrioridad = eventosHoy.filter(e => e.prioridad === 'alta').length;
        const mediaPrioridad = eventosHoy.filter(e => e.prioridad === 'media').length;
        const bajaPrioridad = eventosHoy.filter(e => e.prioridad === 'baja').length;
        
        let respuesta = "📊 **Optimización de tu día:**\n\n";
        respuesta += `• Eventos de alta prioridad: ${altaPrioridad}\n`;
        respuesta += `• Eventos de media prioridad: ${mediaPrioridad}\n`;
        respuesta += `• Eventos de baja prioridad: ${bajaPrioridad}\n\n`;
        respuesta += "**Recomendaciones:**\n";
        respuesta += "✅ Prioriza los eventos de alta prioridad\n";
        respuesta += "⏰ Considera delegar eventos de baja prioridad\n";
        respuesta += "🔄 Reagenda los de media prioridad si hay conflictos\n";
        
        if (eventosHoy.length > 5) {
            respuesta += "\n⚠️ Tu día está muy cargado. Considera mover algunos eventos a mañana.";
        }
        
        return respuesta;
    }

    consultaReorganizar() {
        const ahora = new Date();
        const fechaHoy = this.formatearFecha(ahora);
        const horaActual = ahora.getHours() * 60 + ahora.getMinutes();
        
        const eventosHoy = this.eventos.filter(e => e.fecha === fechaHoy);
        const atrasados = eventosHoy.filter(e => {
            const [hora, min] = (e.hora_inicio || e.horaInicio).split(':').map(Number);
            return (hora * 60 + min) < horaActual;
        });
        
        if (atrasados.length === 0) {
            return "✅ ¡Excelente! No estás atrasado en ningún evento. Tu agenda está al día.";
        }
        
        let respuesta = "🔄 **Reorganización automática:**\n\n";
        respuesta += `Tienes ${atrasados.length} evento(s) atrasado(s):\n\n`;
        
        atrasados.forEach(evento => {
            respuesta += `• ${evento.titulo} (${evento.hora_inicio || evento.horaInicio})\n`;
        });
        
        respuesta += "\n**Sugerencia:**\n";
        respuesta += "Puedo mover estos eventos a las siguientes horas disponibles. ¿Quieres que lo haga automáticamente?";
        
        return respuesta;
    }

    consultaEstadisticas() {
        const totalEventos = this.eventos.length;
        const altaPrioridad = this.eventos.filter(e => e.prioridad === 'alta').length;
        const mediaPrioridad = this.eventos.filter(e => e.prioridad === 'media').length;
        const bajaPrioridad = this.eventos.filter(e => e.prioridad === 'baja').length;
        
        const ahora = new Date();
        const eventosHoy = this.eventos.filter(e => e.fecha === this.formatearFecha(ahora)).length;
        const eventosSemana = this.eventos.filter(e => {
            const fechaEvento = new Date(e.fecha);
            const diffDias = Math.abs(fechaEvento - ahora) / (1000 * 60 * 60 * 24);
            return diffDias <= 7;
        }).length;
        
        let respuesta = "📊 **Estadísticas de tu Agenda:**\n\n";
        respuesta += `• Total de eventos: ${totalEventos}\n`;
        respuesta += `• Eventos hoy: ${eventosHoy}\n`;
        respuesta += `• Eventos esta semana: ${eventosSemana}\n\n`;
        respuesta += "**Distribución por prioridad:**\n";
        respuesta += `🔴 Alta: ${altaPrioridad}\n`;
        respuesta += `🟡 Media: ${mediaPrioridad}\n`;
        respuesta += `🟢 Baja: ${bajaPrioridad}\n\n`;
        
        const ratio = totalEventos > 0 ? (altaPrioridad / totalEventos * 100).toFixed(0) : 0;
        respuesta += `**Ratio de urgencia:** ${ratio}% de tus eventos son de alta prioridad`;
        
        return respuesta;
    }

    consultaSugerencia() {
        const ahora = new Date();
        const horaActual = ahora.getHours();
        
        let sugerencia = "💡 **Sugerencia personalizada:**\n\n";
        
        if (horaActual < 12) {
            sugerencia += "🌅 **Buenos días:**\n";
            sugerencia += "• Revisa tus objetivos de largo plazo\n";
            sugerencia += "• Prioriza las 3 tareas más importantes del día\n";
            sugerencia += "• Agenda bloques de trabajo profundo sin interrupciones\n";
        } else if (horaActual < 18) {
            sugerencia += "☀️ **Tarde:**\n";
            sugerencia += "• Es buen momento para reuniones y colaboración\n";
            sugerencia += "• Revisa el progreso de tus objetivos\n";
            sugerencia += "• Actualiza el estado de tus tareas\n";
        } else {
            sugerencia += "🌙 **Noche:**\n";
            sugerencia += "• Planifica tu día de mañana\n";
            sugerencia += "• Revisa qué lograste hoy\n";
            sugerencia += "• Prepara tu lista de tareas para mañana\n";
        }
        
        return sugerencia;
    }

    async renderizarAnalisis() {
        const container = document.getElementById('calendar-view');
        
        try {
            const fechaInicio = new Date(this.fechaActual.getFullYear(), this.fechaActual.getMonth(), 1);
            const fechaFin = new Date(this.fechaActual.getFullYear(), this.fechaActual.getMonth() + 1, 0);
            
            const response = await fetch(`${this.API_URL}?action=analisis_productividad&fecha_inicio=${this.formatearFecha(fechaInicio)}&fecha_fin=${this.formatearFecha(fechaFin)}`);
            const text = await response.text();
            const data = JSON.parse(text);
            
            if (data.success) {
                const stats = data.data.estadisticas;
                const horasProductivas = data.data.horas_productivas;
                const distracciones = data.data.distracciones;
                
                const horaMasProductiva = horasProductivas.length > 0 ? horasProductivas[0] : null;
                
                const tiempoTotal = stats.total_eventos * (stats.horas_promedio || 1);
                
                container.innerHTML = `
                    <div class="analisis-container">
                        <div class="analisis-header">
                            <h2>📊 Análisis de Productividad</h2>
                            <p class="analisis-periodo">${this.getNombreMes(this.fechaActual.getMonth())} ${this.fechaActual.getFullYear()}</p>
                        </div>
                        
                        <div class="analisis-stats-grid">
                            <div class="stat-card-large">
                                <div class="stat-icon">📅</div>
                                <div class="stat-value-large">${stats.total_eventos || 0}</div>
                                <div class="stat-label-large">Total de Eventos</div>
                            </div>
                            
                            <div class="stat-card-large">
                                <div class="stat-icon">⏱️</div>
                                <div class="stat-value-large">${tiempoTotal.toFixed(1)}h</div>
                                <div class="stat-label-large">Tiempo Invertido</div>
                            </div>
                            
                            <div class="stat-card-large">
                                <div class="stat-icon">✅</div>
                                <div class="stat-value-large">${stats.alta_prioridad || 0}</div>
                                <div class="stat-label-large">Tareas Prioritarias</div>
                            </div>
                            
                            <div class="stat-card-large">
                                <div class="stat-icon">⚠️</div>
                                <div class="stat-value-large">${distracciones}</div>
                                <div class="stat-label-large">Distracciones</div>
                            </div>
                        </div>
                        
                        <div class="analisis-sections">
                            <div class="analisis-section">
                                <h3>🔥 Horas Más Productivas</h3>
                                ${horaMasProductiva ? `
                                    <div class="horas-productivas">
                                        <div class="hora-principal">
                                            <span class="hora-label">${horaMasProductiva.hora}:00</span>
                                            <span class="hora-count">${horaMasProductiva.cantidad} eventos</span>
                                        </div>
                                        <div class="horas-lista">
                                            ${horasProductivas.slice(1, 5).map(h => `
                                                <div class="hora-item">
                                                    <span class="hora-label">${h.hora}:00</span>
                                                    <span class="hora-count">${h.cantidad} eventos</span>
                                                </div>
                                            `).join('')}
                                        </div>
                                    </div>
                                ` : '<p class="no-data">No hay datos suficientes</p>'}
                            </div>
                            
                            <div class="analisis-section">
                                <h3>📈 Distribución de Prioridades</h3>
                                <div class="prioridades-chart">
                                    <div class="prioridad-bar">
                                        <div class="prioridad-segmento prioridad-alta" style="width: ${(stats.alta_prioridad || 0) / (stats.total_eventos || 1) * 100}%"></div>
                                        <div class="prioridad-segmento prioridad-media" style="width: ${(stats.media_prioridad || 0) / (stats.total_eventos || 1) * 100}%"></div>
                                        <div class="prioridad-segmento prioridad-baja" style="width: ${(stats.baja_prioridad || 0) / (stats.total_eventos || 1) * 100}%"></div>
                                    </div>
                                    <div class="prioridades-legend">
                                        <span class="legend-item"><span class="legend-color legend-alta"></span> Alta: ${stats.alta_prioridad || 0}</span>
                                        <span class="legend-item"><span class="legend-color legend-media"></span> Media: ${stats.media_prioridad || 0}</span>
                                        <span class="legend-item"><span class="legend-color legend-baja"></span> Baja: ${stats.baja_prioridad || 0}</span>
                                    </div>
                                </div>
                            </div>
                            
                            <div class="analisis-section">
                                <h3>🤖 Análisis de IA</h3>
                                <div class="ia-insights">
                                    ${this.generarInsightsIA(stats, horasProductivas, distracciones)}
                                </div>
                            </div>
                        </div>
                    </div>
                `;
            }
        } catch (error) {
            console.error('Error cargando análisis:', error);
            container.innerHTML = '<p class="error">Error cargando el análisis de productividad</p>';
        }
    }
    
    generarInsightsIA(stats, horasProductivas, distracciones) {
        let insights = '';
        
        if (horasProductivas.length > 0) {
            const horaTop = horasProductivas[0].hora;
            insights += `<div class="insight-item">💡 <strong>Tu hora más productiva:</strong> ${horaTop}:00 hrs. Programa tareas importantes en este horario.</div>`;
        }
        
        if (distracciones > 5) {
            insights += `<div class="insight-item warning">⚠️ <strong>Distracciones detectadas:</strong> Has tenido ${distracciones} interrupciones. Considera activar el modo "No molestar".</div>`;
        } else {
            insights += `<div class="insight-item success">✅ <strong> Buena concentración:</strong> Solo ${distracciones} distracciones este mes.</div>`;
        }
        
        const ratioUrgentes = (stats.alta_prioridad || 0) / (stats.total_eventos || 1);
        if (ratioUrgentes > 0.5) {
            insights += `<div class="insight-item warning">🔴 <strong>Alta carga de urgencias:</strong> ${Math.round(ratioUrgentes * 100)}% de tus tareas son urgentes. Planifica mejor para evitar crisis.</div>`;
        }
        
        if ((stats.total_eventos || 0) < 10) {
            insights += `<div class="insight-item info">📅 <strong>Poca actividad:</strong> Solo ${stats.total_eventos || 0} eventos este mes. Considera planificar más tareas.</div>`;
        }
        
        return insights || '<div class="insight-item">No hay suficientes datos para generar insights</div>';
    }
    
    getNombreMes(mes) {
        const meses = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 
                      'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];
        return meses[mes];
    }

    iniciarSistemaRecordatorios() {
        this.solicitarPermisoNotificaciones();
        
        this.verificarRecordatorios();
        
        setInterval(() => {
            this.verificarRecordatorios();
        }, 60000);
        
        this.analizarHabitos();
    }

    solicitarPermisoNotificaciones() {
        if ('Notification' in window && Notification.permission === 'default') {
            Notification.requestPermission();
        }
    }

    async verificarRecordatorios() {
        try {
            const response = await fetch(`${this.API_URL}?action=recordatorios_activos`);
            const text = await response.text();
            const data = JSON.parse(text);
            
            if (data.success && data.data.length > 0) {
                const ahora = new Date();
                const horaActual = ahora.getHours() * 60 + ahora.getMinutes();
                
                for (const recordatorio of data.data) {
                    const [hora, min] = recordatorio.hora.split(':').map(Number);
                    const horaRecordatorio = hora * 60 + min;
                    
                    if (horaRecordatorio <= horaActual && !recordatorio.visto) {
                        this.mostrarRecordatorio(recordatorio);
                        await this.marcarRecordatorioVisto(recordatorio.id);
                    }
                }
            }
        } catch (error) {
            console.error('Error verificando recordatorios:', error);
        }
    }

    async mostrarRecordatorio(recordatorio) {
        const contexto = this.obtenerContexto(recordatorio);
        
        if ('Notification' in window && Notification.permission === 'granted') {
            const titulo = contexto.titulo || recordatorio.titulo;
            const opciones = {
                body: contexto.descripcion || recordatorio.descripcion || '',
                icon: 'data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><text y=".9em" font-size="90">📅</text></svg>',
                badge: 'data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><text y=".9em" font-size="90">🔔</text></svg>',
                tag: recordatorio.id,
                requireInteraction: false,
                actions: [
                    { action: 'ver', title: 'Ver' },
                    { action: 'posponer', title: 'Posponer 10 min' }
                ]
            };
            
            const notification = new Notification(titulo, opciones);
            
            notification.onclick = () => {
                window.focus();
                notification.close();
            };
        }
        
        this.mostrarNotificacionContextual(recordatorio, contexto);
    }

    obtenerContexto(recordatorio) {
        const ahora = new Date();
        const hora = ahora.getHours();
        const dia = ahora.getDay();
        const esLunes = dia === 1;
        const esViernes = dia === 5;
        const esFinDeSemana = dia === 0 || dia === 6;
        
        let contexto = { titulo: null, descripcion: null };
        
        if (hora < 9) {
            contexto.titulo = '🌅 ¡Buenos días!';
            contexto.descripcion = `Tienes ${this.contarEventosDia(this.formatearFecha(ahora))} eventos hoy. ${recordatorio.titulo} comienza pronto.`;
        } else if (hora >= 12 && hora < 14) {
            contexto.titulo = '🍽️ Hora de almuerzo';
            contexto.descripcion = `Antes de almorzar, recuerda: ${recordatorio.titulo}`;
        } else if (hora >= 17 && hora < 19) {
            contexto.titulo = '🌆 Final del día';
            contexto.descripcion = `Revisa tus tareas pendientes. ${recordatorio.titulo} está próximo.`;
        }
        
        if (esLunes) {
            contexto.descripcion += ' ¡Buena semana!';
        } else if (esViernes) {
            contexto.descripcion += ' ¡Casi fin de semana!';
        }
        
        const habitos = this.obtenerHabitosHora(recordatorio.hora);
        if (habitos.frecuencia > 5) {
            contexto.descripcion += ` A esta hora sueles tener ${habitos.tareasFrecuentes} tareas.`;
        }
        
        return contexto;
    }

    contarEventosDia(fecha) {
        return this.eventos.filter(e => e.fecha === fecha).length;
    }

    async marcarRecordatorioVisto(id) {
        try {
            await fetch(`${this.API_URL}?action=marcar_recordatorio_visto`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ id })
            });
        } catch (error) {
            console.error('Error marcando recordatorio como visto:', error);
        }
    }

    mostrarNotificacionContextual(recordatorio, contexto) {
        const notificacion = document.createElement('div');
        notificacion.style.cssText = `
            position: fixed;
            top: 20px;
            right: 20px;
            padding: 20px 25px;
            border-radius: 12px;
            background: linear-gradient(135deg, #1E3A8A, #2563EB);
            color: white;
            z-index: 10000;
            animation: slideIn 0.3s ease;
            box-shadow: 0 4px 15px rgba(139, 92, 246, 0.4);
            max-width: 350px;
        `;
        
        notificacion.innerHTML = `
            <div style="font-size: 16px; font-weight: 600; margin-bottom: 8px;">${contexto.titulo || recordatorio.titulo}</div>
            <div style="font-size: 14px; line-height: 1.5;">${contexto.descripcion || recordatorio.descripcion}</div>
            <div style="margin-top: 12px; display: flex; gap: 8px;">
                <button class="btn-accion" style="background: white; color: #1E3A8A; border: none; padding: 6px 12px; border-radius: 5px; cursor: pointer; font-size: 12px;">Posponer</button>
                <button class="btn-accion-descartar" style="background: transparent; color: white; border: 1px solid white; padding: 6px 12px; border-radius: 5px; cursor: pointer; font-size: 12px;">Descartar</button>
            </div>
        `;
        
        document.body.appendChild(notificacion);
        
        notificacion.querySelector('.btn-accion').addEventListener('click', () => {
            this.posponerRecordatorio(recordatorio, 10);
            notificacion.style.animation = 'slideOut 0.3s ease';
            setTimeout(() => notificacion.remove(), 300);
        });
        
        notificacion.querySelector('.btn-accion-descartar').addEventListener('click', () => {
            notificacion.style.animation = 'slideOut 0.3s ease';
            setTimeout(() => notificacion.remove(), 300);
        });
        
        setTimeout(() => {
            notificacion.style.animation = 'slideOut 0.3s ease';
            setTimeout(() => notificacion.remove(), 300);
        }, 10000);
    }

    async posponerRecordatorio(recordatorio, minutos) {
        this.mostrarNotificacion(`Recordatorio pospuesto ${minutos} minutos`, 'info');
    }

    analizarHabitos() {
        const habitosPorHora = {};
        const habitosPorDia = {};
        
        this.eventos.forEach(evento => {
            const [hora] = (evento.hora_inicio || evento.horaInicio).split(':').map(Number);
            const dia = new Date(evento.fecha).getDay();
            
            if (!habitosPorHora[hora]) {
                habitosPorHora[hora] = { contador: 0, tipos: {} };
            }
            habitosPorHora[hora].contador++;
            
            const titulo = (evento.titulo || '').toLowerCase();
            habitosPorHora[hora].tipos[titulo] = (habitosPorHora[hora].tipos[titulo] || 0) + 1;
            
            if (!habitosPorDia[dia]) {
                habitosPorDia[dia] = 0;
            }
            habitosPorDia[dia]++;
        });
        
        this.habitos = {
            porHora: habitosPorHora,
            porDia: habitosPorDia
        };
    }

    obtenerHabitosHora(hora) {
        const horaNum = parseInt(hora.split(':')[0]);
        const habitos = this.habitos.porHora[horaNum];
        
        if (!habitos) {
            return { frecuencia: 0, tareasFrecuentes: '' };
        }
        
        const tareasFrecuentes = Object.entries(habitos.tipos)
            .sort((a, b) => b[1] - a[1])
            .slice(0, 3)
            .map(([tarea]) => tarea)
            .join(', ');
        
        return {
            frecuencia: habitos.contador,
            tareasFrecuentes
        };
    }

    async verificarTareasPendientes() {
        try {
            const response = await fetch(`${this.API_URL}?action=verificar_tareas_pendientes`);
            const text = await response.text();
            const data = JSON.parse(text);
            
            if (data.success && data.data.length > 0) {
                this.mostrarSugerenciaReprogramacion(data.data);
            }
        } catch (error) {
            console.error('Error verificando tareas pendientes:', error);
        }
    }

    mostrarSugerenciaReprogramacion(tareas) {
        const panel = document.createElement('div');
        panel.style.cssText = `
            position: fixed;
            bottom: 100px;
            left: 20px;
            background: white;
            border-radius: 12px;
            box-shadow: 0 4px 20px rgba(0, 0, 0, 0.15);
            padding: 20px;
            max-width: 400px;
            z-index: 10000;
            animation: slideIn 0.3s ease;
        `;
        
        panel.innerHTML = `
            <div style="font-weight: 600; color: #333; margin-bottom: 15px; font-size: 16px;">
                🔄 Automatización Inteligente
            </div>
            <div style="color: #666; margin-bottom: 15px; font-size: 14px; line-height: 1.5;">
                Tienes ${tareas.length} tarea(s) pendiente(s) de días anteriores:
            </div>
            <div style="max-height: 200px; overflow-y: auto; margin-bottom: 15px;">
                ${tareas.map(tarea => `
                    <div style="background: #fef3c7; padding: 10px; border-radius: 8px; margin-bottom: 8px; border-left: 3px solid #f59e0b;">
                        <div style="font-weight: 600; color: #333; font-size: 14px;">${tarea.titulo}</div>
                        <div style="color: #666; font-size: 12px; margin-top: 4px;">
                            📅 ${tarea.fecha} ⏰ ${tarea.hora_inicio || tarea.horaInicio}
                        </div>
                    </div>
                `).join('')}
            </div>
            <div style="display: flex; gap: 10px;">
                <button class="btn-reprogramar-todas" style="flex: 1; background: linear-gradient(135deg, #1E3A8A, #2563EB); color: white; border: none; padding: 10px; border-radius: 8px; cursor: pointer; font-size: 13px; font-weight: 600;">
                    ✨ Reprogramar al próximo horario disponible
                </button>
                <button class="btn-ignorar-sugerencia" style="background: #f3f4f6; color: #666; border: none; padding: 10px 15px; border-radius: 8px; cursor: pointer; font-size: 13px;">
                    Ignorar
                </button>
            </div>
        `;
        
        document.body.appendChild(panel);
        
        panel.querySelector('.btn-reprogramar-todas').addEventListener('click', async () => {
            for (const tarea of tareas) {
                await this.reprogramarTareaAutomatica(tarea);
            }
            panel.style.animation = 'slideOut 0.3s ease';
            setTimeout(() => panel.remove(), 300);
        });
        
        panel.querySelector('.btn-ignorar-sugerencia').addEventListener('click', () => {
            panel.style.animation = 'slideOut 0.3s ease';
            setTimeout(() => panel.remove(), 300);
        });
        
        setTimeout(() => {
            if (panel.parentElement) {
                panel.style.animation = 'slideOut 0.3s ease';
                setTimeout(() => panel.remove(), 300);
            }
        }, 30000);
    }

    async reprogramarTareaAutomatica(tarea) {
        const ahora = new Date();
        let fechaPropuesta = new Date(ahora);
        fechaPropuesta.setDate(fechaPropuesta.getDate() + 1);
        
        const horaOriginal = tarea.hora_inicio || tarea.horaInicio || '09:00';
        
        const eventosDia = this.eventos.filter(e => e.fecha === this.formatearFecha(fechaPropuesta));
        
        let horaPropuesta = horaOriginal;
        let intentos = 0;
        
        while (this.hayConflicto(horaPropuesta, eventosDia) && intentos < 10) {
            const [hora, min] = horaPropuesta.split(':').map(Number);
            const nuevaHora = (hora * 60 + min + 60) % (24 * 60);
            horaPropuesta = `${Math.floor(nuevaHora / 60).toString().padStart(2, '0')}:${(nuevaHora % 60).toString().padStart(2, '0')}`;
            intentos++;
        }
        
        try {
            const response = await fetch(`${this.API_URL}?action=reprogramar_tarea`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    id: tarea.id,
                    nueva_fecha: this.formatearFecha(fechaPropuesta),
                    nueva_hora: horaPropuesta
                })
            });
            
            const data = await response.json();
            
            if (data.success) {
                this.mostrarNotificacion(`"${tarea.titulo}" reprogramada para ${this.formatearFecha(fechaPropuesta)} a las ${horaPropuesta}`, 'success');
                await this.cargarEventosDesdeBD();
            }
        } catch (error) {
            console.error('Error reprogramando tarea:', error);
        }
    }

    hayConflicto(hora, eventosDia) {
        return eventosDia.some(e => {
            const inicioExistente = e.hora_inicio || e.horaInicio;
            const finExistente = e.hora_fin || e.horaFin;
            return hora >= inicioExistente && hora < finExistente;
        });
    }

    async activarAutomatizacionPreparacion(eventoId, minutos = 15) {
        try {
            const response = await fetch(`${this.API_URL}?action=bloquear_tiempo_preparacion`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    evento_id: eventoId,
                    minutos: minutos
                })
            });
            
            const data = await response.json();
            
            if (data.success) {
                this.mostrarNotificacion('Tiempo de preparación bloqueado automáticamente', 'success');
                await this.cargarEventosDesdeBD();
            }
        } catch (error) {
            console.error('Error activando preparación:', error);
        }
    }

    configurarAutomatizaciones() {
        const container = document.createElement('div');
        container.style.cssText = `
            position: fixed;
            top: 100px;
            right: 20px;
            background: white;
            border-radius: 12px;
            box-shadow: 0 4px 20px rgba(0, 0, 0, 0.15);
            padding: 20px;
            max-width: 350px;
            z-index: 10000;
            animation: slideIn 0.3s ease;
        `;
        
        container.innerHTML = `
            <div style="font-weight: 600; color: #333; margin-bottom: 15px; font-size: 16px;">
                ⚙️ Automatizaciones
            </div>
            <div style="color: #666; margin-bottom: 15px; font-size: 14px; line-height: 1.5;">
                Elige las automatizaciones que deseas activar:
            </div>
            <div style="display: grid; gap: 10px;">
                <label style="display: flex; align-items: center; gap: 10px; padding: 10px; background: #f0f9ff; border-radius: 8px; cursor: pointer;">
                    <input type="checkbox" class="auto-reprogramar" style="width: 18px; height: 18px;">
                    <div>
                        <div style="font-weight: 600; color: #333; font-size: 13px;">🔄 Reprogramar tareas</div>
                        <div style="color: #666; font-size: 12px;">Si no completas una tarea, se reprograma automáticamente</div>
                    </div>
                </label>
                <label style="display: flex; align-items: center; gap: 10px; padding: 10px; background: #e0e7ff; border-radius: 8px; cursor: pointer;">
                    <input type="checkbox" class="auto-preparacion" style="width: 18px; height: 18px;">
                    <div>
                        <div style="font-weight: 600; color: #333; font-size: 13px;">🔒 Bloquear preparación</div>
                        <div style="color: #666; font-size: 12px;">Si tienes reunión, bloquea 15 min de preparación</div>
                    </div>
                </label>
                <label style="display: flex; align-items: center; gap: 10px; padding: 10px; background: #fef3c7; border-radius: 8px; cursor: pointer;">
                    <input type="checkbox" class="auto-conflictos" style="width: 18px; height: 18px;">
                    <div>
                        <div style="font-weight: 600; color: #333; font-size: 13px;">⚡ Resolver conflictos</div>
                        <div style="color: #666; font-size: 12px;">Reorganiza automáticamente eventos con conflicto</div>
                    </div>
                </label>
            </div>
            <button class="btn-guardar-auto" style="margin-top: 15px; width: 100%; background: linear-gradient(135deg, #1E3A8A, #2563EB); color: white; border: none; padding: 10px; border-radius: 8px; cursor: pointer; font-size: 14px; font-weight: 600;">
                Guardar Configuración
            </button>
        `;
        
        document.body.appendChild(container);
        
        container.querySelector('.btn-guardar-auto').addEventListener('click', () => {
            const reprogramar = container.querySelector('.auto-reprogramar').checked;
            const preparacion = container.querySelector('.auto-preparacion').checked;
            const conflictos = container.querySelector('.auto-conflictos').checked;
            
            if (reprogramar) {
                this.activarAutomatizacion('reprogramar_tareas', 'tarea_pendiente', 'reprogramar_auto');
            }
            
            if (preparacion) {
                this.activarAutomatizacion('bloqueo_preparacion', 'evento_cercano', 'bloquear_15min');
            }
            
            if (conflictos) {
                this.activarAutomatizacion('resolver_conflictos', 'conflicto_detectado', 'reorganizar_auto');
            }
            
            container.style.animation = 'slideOut 0.3s ease';
            setTimeout(() => container.remove(), 300);
            
            this.mostrarNotificacion('Automatizaciones guardadas correctamente', 'success');
        });
    }

    async activarAutomatizacion(tipo, condicion, accion) {
        try {
            await fetch(`${this.API_URL}?action=activar_automatizacion`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    tipo: tipo,
                    condicion: condicion,
                    accion: accion
                })
            });
        } catch (error) {
            console.error('Error activando automatización:', error);
        }
    }

    async renderizarPausas() {
        const container = document.getElementById('calendar-view');
        
        try {
            const response = await fetch(`${this.API_URL}?action=pausas_recomendadas&fecha=${this.formatearFecha(new Date())}`);
            const text = await response.text();
            const data = JSON.parse(text);
            
            if (data.success) {
                const pausas = data.data.pausas;
                const balance = data.data.balance;
                
                container.innerHTML = `
                    <div class="pausas-container">
                        <div class="pausas-header">
                            <h2>🧘 Pausas Activas y Balance</h2>
                            <p class="pausas-subtitle">Cuida tu bienestar durante el día</p>
                        </div>
                        
                        <div class="balance-card">
                            <div class="balance-icon">⚖️</div>
                            <div class="balance-info">
                                <div class="balance-label">Balance Vida/Trabajo</div>
                                <div class="balance-value">${balance.balance_porcentaje}%</div>
                                <div class="balance-estado balance-${balance.estado}">${balance.estado.toUpperCase()}</div>
                            </div>
                            <div class="balance-recomendacion">${balance.recomendacion}</div>
                        </div>
                        
                        <div class="pausas-stats">
                            <div class="stat-box">
                                <div class="stat-icon">⏱️</div>
                                <div class="stat-value">${data.data.horas_trabajo}h</div>
                                <div class="stat-label">Horas de Trabajo</div>
                            </div>
                            <div class="stat-box">
                                <div class="stat-icon">☕</div>
                                <div class="stat-value">${data.data.num_pausas}</div>
                                <div class="stat-label">Pausas Recomendadas</div>
                            </div>
                            <div class="stat-box">
                                <div class="stat-icon">🌴</div>
                                <div class="stat-value">${balance.horas_libres}h</div>
                                <div class="stat-label">Horas Libres</div>
                            </div>
                        </div>
                        
                        <div class="pausas-list">
                            <h3>📋 Pausas Programadas</h3>
                            ${pausas.length === 0 ? '<p class="no-pausas">No hay pausas programadas para hoy</p>' : ''}
                            ${pausas.map(pausa => `
                                <div class="pausa-card">
                                    <div class="pausa-icon">🧘</div>
                                    <div class="pausa-info">
                                        <div class="pausa-titulo">${pausa.descripcion}</div>
                                        <div class="pausa-meta">
                                            <span>🕐 ${pausa.hora}</span>
                                            <span>⏱️ ${pausa.duracion} minutos</span>
                                        </div>
                                    </div>
                                    <button class="btn-pausa-completar" data-id="${pausa.id}">Completada</button>
                                </div>
                            `).join('')}
                        </div>
                        
                        <div class="recordatorios-descanso">
                            <h3>🔔 Recordatorios de Descanso</h3>
                            <div class="opcion-descanso">
                                <label>
                                    <input type="checkbox" id="recordatorio-visual" />
                                    <span>Recordatorio de descanso visual cada 30 minutos</span>
                                </label>
                            </div>
                            <div class="opcion-descanso">
                                <label>
                                    <input type="checkbox" id="recordatorio-estiramiento" />
                                    <span>Recordatorio de estiramiento cada hora</span>
                                </label>
                            </div>
                            <div class="opcion-descanso">
                                <label>
                                    <input type="checkbox" id="recordatorio-hidratacion" />
                                    <span>Recordatorio de hidratación cada 45 minutos</span>
                                </label>
                            </div>
                        </div>
                    </div>
                `;
                
                document.querySelectorAll('.btn-pausa-completar').forEach(btn => {
                    btn.addEventListener('click', async () => {
                        const pausaId = btn.getAttribute('data-id');
                        await this.registrarPausa(pausaId);
                        btn.textContent = '✓';
                        btn.disabled = true;
                        btn.style.background = '#10b981';
                    });
                });
                
                this.iniciarRecordatoriosDescanso();
            }
        } catch (error) {
            console.error('Error cargando pausas:', error);
            container.innerHTML = '<p class="error">Error cargando las pausas activas</p>';
        }
    }

    async registrarPausa(id) {
        try {
            const ahora = new Date();
            const response = await fetch(`${this.API_URL}?action=registrar_pausa`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    fecha: this.formatearFecha(ahora),
                    hora: ahora.getHours().toString().padStart(2, '0') + ':' + ahora.getMinutes().toString().padStart(2, '0'),
                    tipo: 'activa',
                    duracion: 5
                })
            });
            
            const data = await response.json();
            
            if (data.success) {
                this.mostrarNotificacion('¡Pausa registrada! Sigue cuidando tu bienestar', 'success');
            }
        } catch (error) {
            console.error('Error registrando pausa:', error);
        }
    }

    iniciarRecordatoriosDescanso() {
        this.intervaloDescanso = setInterval(() => {
            const ahora = new Date();
            const minutos = ahora.getMinutes();
            
            if (minutos % 30 === 0) {
                this.mostrarRecordatorioDescanso('visual');
            }
            
            if (minutos % 60 === 0) {
                this.mostrarRecordatorioDescanso('estiramiento');
            }
        }, 60000);
    }

    mostrarRecordatorioDescanso(tipo) {
        const recordatorios = {
            visual: {
                titulo: '👁️ Descanso Visual',
                mensaje: 'Mira a 20 pies (6 metros) de distancia durante 20 segundos para descansar tu vista.'
            },
            estiramiento: {
                titulo: '🤸 Estiramiento',
                mensaje: 'Levántate, estira los brazos y camina un poco. ¡Tu cuerpo lo agradecerá!'
            },
            hidratacion: {
                titulo: '💧 Hidratación',
                mensaje: 'Es hora de tomar agua. Mantenerse hidratado mejora tu concentración.'
            }
        };
        
        const recordatorio = recordatorios[tipo];
        
        const notificacion = document.createElement('div');
        notificacion.style.cssText = `
            position: fixed;
            top: 20px;
            right: 20px;
            padding: 20px;
            background: linear-gradient(135deg, #10b981, #059669);
            color: white;
            border-radius: 12px;
            z-index: 10000;
            animation: slideIn 0.3s ease;
            box-shadow: 0 4px 15px rgba(16, 185, 129, 0.4);
            max-width: 350px;
        `;
        
        notificacion.innerHTML = `
            <div style="font-weight: 600; margin-bottom: 8px; font-size: 16px;">${recordatorio.titulo}</div>
            <div style="font-size: 14px; line-height: 1.5;">${recordatorio.mensaje}</div>
        `;
        
        document.body.appendChild(notificacion);
        
        setTimeout(() => {
            notificacion.style.animation = 'slideOut 0.3s ease';
            setTimeout(() => notificacion.remove(), 300);
        }, 10000);
    }

    async mostrarResumenInicial() {
        await new Promise(resolve => setTimeout(resolve, 1500));
        
        const ahora = new Date();
        const fechaHoy = this.formatearFecha(ahora);
        const horaActual = ahora.getHours();
        
        const eventosHoy = this.eventos.filter(e => e.fecha === fechaHoy);
        const prioridadAlta = eventosHoy.filter(e => e.prioridad === 'alta' || e.prioridad === 'urgente');
        const proximos = eventosHoy.filter(e => {
            const [hora, min] = (e.hora_inicio || e.horaInicio).split(':').map(Number);
            return (hora * 60 + min) >= (horaActual * 60 + ahora.getMinutes());
        }).slice(0, 3);
        
        const panel = document.createElement('div');
        panel.style.cssText = `
            position: fixed;
            top: 0;
            left: 0;
            right: 0;
            bottom: 0;
            background: rgba(0, 0, 0, 0.7);
            display: flex;
            align-items: center;
            justify-content: center;
            z-index: 99999;
            animation: fadeIn 0.3s ease;
        `;
        
        const saludo = this.obtenerSaludo(horaActual);
        
        panel.innerHTML = `
            <div style="
                background: white;
                border-radius: 20px;
                padding: 40px;
                max-width: 600px;
                width: 90%;
                max-height: 80vh;
                overflow-y: auto;
                box-shadow: 0 20px 60px rgba(0, 0, 0, 0.3);
                animation: slideUp 0.4s ease;
            ">
                <div style="text-align: center; margin-bottom: 30px;">
                    <div style="font-size: 4rem; margin-bottom: 10px;">${saludo.icono}</div>
                    <h2 style="color: #8B5CF6; margin-bottom: 10px;">${saludo.texto}</h2>
                    <p style="color: #666; font-size: 1.1rem;">${this.obtenerFechaFormateado(ahora)}</p>
                </div>
                
                <div style="background: linear-gradient(135deg, #1E3A8A, #3B82F6); color: white; padding: 25px; border-radius: 15px; margin-bottom: 25px;">
                    <div style="font-size: 1.3rem; font-weight: 600; margin-bottom: 15px;">📊 Resumen del Día</div>
                    <div style="display: grid; grid-template-columns: repeat(3, 1fr); gap: 15px;">
                        <div>
                            <div style="font-size: 2rem; font-weight: bold;">${eventosHoy.length}</div>
                            <div style="font-size: 0.9rem; opacity: 0.9;">Eventos</div>
                        </div>
                        <div>
                            <div style="font-size: 2rem; font-weight: bold;">${prioridadAlta.length}</div>
                            <div style="font-size: 0.9rem; opacity: 0.9;">Prioritarios</div>
                        </div>
                        <div>
                            <div style="font-size: 2rem; font-weight: bold;">${proximos.length}</div>
                            <div style="font-size: 0.9rem; opacity: 0.9;">Próximos</div>
                        </div>
                    </div>
                </div>
                
                ${prioridadAlta.length > 0 ? `
                    <div style="background: #fef3c7; padding: 20px; border-radius: 12px; margin-bottom: 25px; border-left: 4px solid #f59e0b;">
                        <div style="font-weight: 600; color: #333; margin-bottom: 15px; font-size: 1.1rem;">🔥 Tareas Prioritarias</div>
                        ${prioridadAlta.map(e => `
                            <div style="background: white; padding: 12px; border-radius: 8px; margin-bottom: 10px;">
                                <div style="font-weight: 600; color: #333;">${e.titulo}</div>
                                <div style="color: #666; font-size: 0.9rem; margin-top: 5px;">
                                    🕐 ${e.hora_inicio || e.horaInicio} - ${e.hora_fin || e.horaFin}
                                </div>
                            </div>
                        `).join('')}
                    </div>
                ` : ''}
                
                ${proximos.length > 0 ? `
                    <div style="background: #e0e7ff; padding: 20px; border-radius: 12px; margin-bottom: 25px;">
                        <div style="font-weight: 600; color: #333; margin-bottom: 15px;">⏰ Próximos Eventos</div>
                        ${proximos.map(e => `
                            <div style="background: white; padding: 12px; border-radius: 8px; margin-bottom: 10px;">
                                <div style="font-weight: 600; color: #333;">${e.titulo}</div>
                                <div style="color: #666; font-size: 0.9rem; margin-top: 5px;">
                                    🕐 ${e.hora_inicio || e.horaInicio}
                                </div>
                            </div>
                        `).join('')}
                    </div>
                ` : ''}
                
                <div style="background: #f0f9ff; padding: 20px; border-radius: 12px; margin-bottom: 25px;">
                    <div style="font-weight: 600; color: #333; margin-bottom: 10px;">💡 Sugerencia de IA</div>
                    <div style="color: #666; line-height: 1.6;">${this.generarSugerenciaInicial(eventosHoy, horaActual)}</div>
                </div>
                
                <div style="display: grid; grid-template-columns: repeat(2, 1fr); gap: 10px; margin-bottom: 20px;">
                    <button id="btn-ia-optimizar" style="
                        background: linear-gradient(135deg, #1E3A8A, #3B82F6);
                        color: white;
                        border: none;
                        padding: 15px;
                        border-radius: 10px;
                        font-size: 1rem;
                        font-weight: 600;
                        cursor: pointer;
                    ">
                        🚀 Optimizar Día
                    </button>
                    <button id="btn-ia-asistente" style="
                        background: linear-gradient(135deg, #8B5CF6, #A78BFA);
                        color: white;
                        border: none;
                        padding: 15px;
                        border-radius: 10px;
                        font-size: 1rem;
                        font-weight: 600;
                        cursor: pointer;
                        box-shadow: 0 4px 12px rgba(139, 92, 246, 0.3);
                    ">
                        🧠 Hablar con IA
                    </button>
                </div>
                
                <button id="btn-cerrar-resumen" style="
                    width: 100%;
                    background: #f3f4f6;
                    color: #666;
                    border: none;
                    padding: 15px;
                    border-radius: 10px;
                    font-size: 1rem;
                    font-weight: 600;
                    cursor: pointer;
                ">
                    Comenzar a Trabajar
                </button>
            </div>
        `;
        
        document.body.appendChild(panel);
        
        panel.querySelector('#btn-cerrar-resumen').addEventListener('click', () => {
            panel.style.animation = 'fadeOut 0.3s ease';
            setTimeout(() => panel.remove(), 300);
        });
        
        panel.querySelector('#btn-ia-optimizar').addEventListener('click', async () => {
            const respuesta = await this.consultaOptimizacion('optimiza mi día');
            panel.querySelector('#btn-ia-asistente').click();
            setTimeout(() => {
                document.getElementById('asistente-input').value = 'Optimiza mi día';
                this.enviarMensajeAsistente();
            }, 500);
        });
        
        panel.querySelector('#btn-ia-asistente').addEventListener('click', () => {
            panel.style.animation = 'fadeOut 0.3s ease';
            setTimeout(() => panel.remove(), 300);
            this.toggleAsistente();
        });
    }

    obtenerSaludo(hora) {
        if (hora < 12) {
            return { texto: '¡Buenos días!', icono: '🌅' };
        } else if (hora < 18) {
            return { texto: '¡Buenas tardes!', icono: '☀️' };
        } else {
            return { texto: '¡Buenas noches!', icono: '🌙' };
        }
    }

    obtenerFechaFormateado(fecha) {
        const dias = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
        const meses = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
        
        return `${dias[fecha.getDay()]}, ${fecha.getDate()} de ${meses[fecha.getMonth()]} de ${fecha.getFullYear()}`;
    }

    generarSugerenciaInicial(eventosHoy, horaActual) {
        if (eventosHoy.length === 0) {
            return "No tienes eventos programados para hoy. Es un buen día para planificar tus objetivos a largo plazo o trabajar en tareas sin fecha límite.";
        }
        
        const altaPrioridad = eventosHoy.filter(e => e.prioridad === 'alta' || e.prioridad === 'urgente').length;
        
        if (altaPrioridad > 2) {
            return `Tienes ${altaPrioridad} tareas de alta prioridad hoy. Te recomiendo comenzar por la más temprano posible y delegar o reprogramar las de menor prioridad.`;
        }
        
        if (horaActual < 10) {
            return "Es temprano, tienes el día por delante. Comienza con tus tareas más importantes cuando tu energía está en su punto máximo.";
        }
        
        if (horaActual >= 12 && horaActual < 14) {
            return "Es hora de almuerzo. Si tienes eventos pendientes, considera tomar un descanso primero para mantener tu productividad.";
        }
        
        const pendientes = eventosHoy.filter(e => {
            const [hora, min] = (e.hora_inicio || e.horaInicio).split(':').map(Number);
            return (hora * 60 + min) > horaActual;
        });
        
        if (pendientes.length > 0) {
            return `Te quedan ${pendientes.length} eventos para el resto del día. ¡Mantén el enfoque y recuerda tomar pausas activas!`;
        }
        
        return "Has completado tus eventos del día. ¡Excelente trabajo! Es momento de descansar o planificar mañana.";
    }

    async mostrarPlanes() {
        const modal = document.getElementById('modal-planes');
        modal.classList.add('active');
        
        try {
            const response = await fetch(`${this.API_URL}?action=planes_disponibles`);
            const data = await response.json();
            
            if (data.success) {
                const planes = data.data;
                const container = document.getElementById('planes-container');
                
                const planActual = await this.obtenerPlanActual();
                
                container.innerHTML = `
                    <div class="planes-grid">
                        ${Object.entries(planes).map(([key, plan]) => `
                            <div class="plan-card ${plan.popular ? 'popular' : ''}">
                                ${plan.popular ? '<div class="plan-badge">⭐ Más Popular</div>' : ''}
                                ${key === 'coaching' ? '<div class="plan-badge" style="background: linear-gradient(135deg, #f59e0b, #d97706); right: 20px;">🎓 Coaching</div>' : ''}
                                ${key === 'crm' ? '<div class="plan-badge" style="background: linear-gradient(135deg, #10b981, #059669); right: 20px;">💼 Negocios</div>' : ''}
                                ${key === 'empresarial' ? '<div class="plan-badge" style="background: linear-gradient(135deg, #3b82f6, #2563eb); right: 20px;">🏢 Empresas</div>' : ''}
                                <div class="plan-nombre">${plan.nombre}</div>
                                <div class="plan-precio">
                                    ${plan.precio === 0 ? 'Gratis' : '$' + plan.precio}
                                    ${plan.precio > 0 ? `<span class="periodo">/${plan.periodo}</span>` : ''}
                                </div>
                                <div class="plan-descripcion">${plan.descripcion}</div>
                                <ul class="plan-caracteristicas">
                                    ${plan.caracteristicas.map(c => `<li>${c}</li>`).join('')}
                                </ul>
                                ${planActual === key ? 
                                    '<div class="plan-actual">✓ Plan Actual</div>' :
                                    `<button class="btn-plan-actualizar ${key}" data-plan="${key}">
                                        ${key === 'gratis' ? 'Bajar a Gratis' : 
                                          key === 'premium' ? 'Actualizar a Premium' :
                                          key === 'coaching' ? 'Agregar Coaching' :
                                          key === 'crm' ? 'Agregar CRM' :
                                          'Actualizar a Empresarial'}
                                    </button>`
                                }
                            </div>
                        `).join('')}
                    </div>
                    
                    <div style="margin-top: 30px; padding: 20px; background: #f9fafb; border-radius: 12px;">
                        <h4 style="margin-bottom: 15px; color: #333;">📊 Comparativa Rápida</h4>
                        <table style="width: 100%; border-collapse: collapse; font-size: 14px;">
                            <thead>
                                <tr style="border-bottom: 2px solid #e5e7eb;">
                                    <th style="padding: 10px; text-align: left;">Característica</th>
                                    <th style="padding: 10px; text-align: center;">Gratis</th>
                                    <th style="padding: 10px; text-align: center;">Premium</th>
                                    <th style="padding: 10px; text-align: center;">CRM</th>
                                    <th style="padding: 10px; text-align: center;">Coaching</th>
                                    <th style="padding: 10px; text-align: center;">Empresarial</th>
                                </tr>
                            </thead>
                            <tbody>
                                <tr style="border-bottom: 1px solid #f3f4f6;">
                                    <td style="padding: 10px;">Eventos ilimitados</td>
                                    <td style="padding: 10px; text-align: center;">✅</td>
                                    <td style="padding: 10px; text-align: center;">✅</td>
                                    <td style="padding: 10px; text-align: center;">✅</td>
                                    <td style="padding: 10px; text-align: center;">✅</td>
                                    <td style="padding: 10px; text-align: center;">✅</td>
                                </tr>
                                <tr style="border-bottom: 1px solid #f3f4f6;">
                                    <td style="padding: 10px;">IA avanzada</td>
                                    <td style="padding: 10px; text-align: center;">❌</td>
                                    <td style="padding: 10px; text-align: center;">✅</td>
                                    <td style="padding: 10px; text-align: center;">✅</td>
                                    <td style="padding: 10px; text-align: center;">✅</td>
                                    <td style="padding: 10px; text-align: center;">✅</td>
                                </tr>
                                <tr style="border-bottom: 1px solid #f3f4f6;">
                                    <td style="padding: 10px;">Pipeline de ventas</td>
                                    <td style="padding: 10px; text-align: center;">❌</td>
                                    <td style="padding: 10px; text-align: center;">❌</td>
                                    <td style="padding: 10px; text-align: center;">✅</td>
                                    <td style="padding: 10px; text-align: center;">❌</td>
                                    <td style="padding: 10px; text-align: center;">✅</td>
                                </tr>
                                <tr style="border-bottom: 1px solid #f3f4f6;">
                                    <td style="padding: 10px;">Sesiones coaching</td>
                                    <td style="padding: 10px; text-align: center;">❌</td>
                                    <td style="padding: 10px; text-align: center;">❌</td>
                                    <td style="padding: 10px; text-align: center;">❌</td>
                                    <td style="padding: 10px; text-align: center;">✅</td>
                                    <td style="padding: 10px; text-align: center;">✅</td>
                                </tr>
                                <tr>
                                    <td style="padding: 10px;">Usuarios de equipo</td>
                                    <td style="padding: 10px; text-align: center;">1</td>
                                    <td style="padding: 10px; text-align: center;">1</td>
                                    <td style="padding: 10px; text-align: center;">1</td>
                                    <td style="padding: 10px; text-align: center;">1</td>
                                    <td style="padding: 10px; text-align: center;">10</td>
                                </tr>
                            </tbody>
                        </table>
                    </div>
                `;
                
                document.querySelectorAll('.btn-plan-actualizar').forEach(btn => {
                    btn.addEventListener('click', async () => {
                        const plan = btn.getAttribute('data-plan');
                        await this.actualizarPlan(plan);
                    });
                });
            }
        } catch (error) {
            console.error('Error cargando planes:', error);
        }
    }

    async obtenerPlanActual() {
        try {
            const response = await fetch(`${this.API_URL}?action=verificar_plan`);
            const data = await response.json();
            
            if (data.success) {
                return data.data.plan;
            }
        } catch (error) {
            console.error('Error obteniendo plan:', error);
        }
        return 'gratis';
    }

    async actualizarPlan(plan) {
        try {
            const response = await fetch(`${this.API_URL}?action=actualizar_plan`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ plan })
            });
            
            const data = await response.json();
            
            if (data.success) {
                document.getElementById('modal-planes').classList.remove('active');
                this.mostrarNotificacion(`¡Plan actualizado a ${plan.toUpperCase()}!`, 'success');
                
                if (plan === 'gratis') {
                    this.desactivarFuncionesPremium();
                } else {
                    this.activarFuncionesPremium();
                }
            }
        } catch (error) {
            console.error('Error actualizando plan:', error);
            this.mostrarNotificacion('Error al actualizar el plan', 'error');
        }
    }

    activarFuncionesPremium() {
        document.querySelectorAll('.btn-view[data-view="analisis"], .btn-view[data-view="pausas"]').forEach(btn => {
            btn.style.display = '';
        });
        
        const asistente = document.getElementById('asistente-ia');
        if (asistente) asistente.style.display = '';
    }

    desactivarFuncionesPremium() {
        document.querySelectorAll('.btn-view[data-view="analisis"], .btn-view[data-view="pausas"]').forEach(btn => {
            btn.style.opacity = '0.5';
            btn.style.pointerEvents = 'none';
            btn.title = 'Función Premium - Actualiza tu plan';
        });
        
        const asistente = document.getElementById('asistente-ia');
        if (asistente) {
            asistente.style.opacity = '0.5';
            asistente.style.pointerEvents = 'none';
        }
    }

    async renderizarTareas() {
        const container = document.getElementById('calendar-view');
        
        try {
            const response = await fetch(`${this.API_URL}?action=tareas_todo&estado=pendiente`);
            const data = await response.json();
            
            if (data.success) {
                const tareas = data.data;
                const stats = data.stats;
                
                container.innerHTML = `
                    <div class="tareas-container">
                        <div class="tareas-header">
                            <h2>✓ Gestor de Tareas con IA</h2>
                            <button id="btn-nueva-tarea" class="btn btn-primary">+ Nueva Tarea</button>
                        </div>
                        
                        <div class="tareas-stats">
                            <div class="stat-badge stat-urgente">
                                <div class="stat-number">${stats.urgentes || 0}</div>
                                <div class="stat-label">Urgentes</div>
                            </div>
                            <div class="stat-badge stat-import">
                                <div class="stat-number">${stats.importantes || 0}</div>
                                <div class="stat-label">Importantes</div>
                            </div>
                            <div class="stat-badge stat-deleg">
                                <div class="stat-number">${stats.delegables || 0}</div>
                                <div class="stat-label">Delegables</div>
                            </div>
                            <div class="stat-badge stat-repet">
                                <div class="stat-number">${stats.repetitivas || 0}</div>
                                <div class="stat-label">Repetitivas</div>
                            </div>
                        </div>
                        
                        <div class="tareas-filtros">
                            <button class="btn-filtro active" data-filtro="todas">Todas</button>
                            <button class="btn-filtro" data-filtro="urgente">Urgentes</button>
                            <button class="btn-filtro" data-filtro="importante">Importantes</button>
                            <button class="btn-filtro" data-filtro="delegable">Delegables</button>
                        </div>
                        
                        <div class="tareas-lista">
                            ${tareas.length === 0 ? '<p class="no-tareas">No hay tareas pendientes. ¡Excelente!</p>' : ''}
                            ${tareas.map(tarea => `
                                <div class="tarea-card tarea-${tarea.prioridad}" data-id="${tarea.id}">
                                    <div class="tatarea-check">
                                        <input type="checkbox" class="tarea-checkbox" data-id="${tarea.id}" />
                                    </div>
                                    <div class="tarea-info">
                                        <div class="tarea-titulo">${tarea.titulo}</div>
                                        ${tarea.descripcion ? `<div class="tarea-desc">${tarea.descripcion}</div>` : ''}
                                        <div class="tarea-meta">
                                            <span class="tarea-prioridad-badge prioridad-${tarea.prioridad}">${tarea.prioridad}</span>
                                            ${tarea.fecha_limite ? `<span class="tarea-fecha">📅 ${tarea.fecha_limite}</span>` : ''}
                                            ${tarea.repetitiva == 1 ? '<span class="tarea-repet">🔄 Repetitiva</span>' : ''}
                                        </div>
                                    </div>
                                    <div class="tarea-actions">
                                        <button class="btn-tarea-edit" data-id="${tarea.id}">✏️</button>
                                        <button class="btn-tarea-delete" data-id="${tarea.id}">🗑️</button>
                                    </div>
                                </div>
                            `).join('')}
                        </div>
                    </div>
                `;
                
                document.querySelectorAll('.tarea-checkbox').forEach(cb => {
                    cb.addEventListener('change', async () => {
                        if (cb.checked) {
                            await this.completarTarea(cb.getAttribute('data-id'));
                            cb.closest('.tarea-card').style.opacity = '0.5';
                            setTimeout(() => cb.closest('.tarea-card').remove(), 500);
                        }
                    });
                });
                
                document.querySelectorAll('.btn-tarea-delete').forEach(btn => {
                    btn.addEventListener('click', async () => {
                        if (confirm('¿Eliminar esta tarea?')) {
                            await this.eliminarTarea(btn.getAttribute('data-id'));
                            btn.closest('.tarea-card').remove();
                        }
                    });
                });
                
                document.querySelectorAll('.btn-filtro').forEach(btn => {
                    btn.addEventListener('click', () => {
                        document.querySelectorAll('.btn-filtro').forEach(b => b.classList.remove('active'));
                        btn.classList.add('active');
                        this.filtrarTareas(btn.getAttribute('data-filtro'));
                    });
                });
            }
        } catch (error) {
            console.error('Error cargando tareas:', error);
        }
    }

    async completarTarea(id) {
        try {
            const response = await fetch(`${this.API_URL}?action=tarea_completar`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ id })
            });
            
            if ((await response.json()).success) {
                this.mostrarNotificacion('Tarea completada', 'success');
            }
        } catch (error) {
            console.error('Error completando tarea:', error);
        }
    }

    async eliminarTarea(id) {
        try {
            const response = await fetch(`${this.API_URL}?action=tarea_eliminar`, {
                method: 'DELETE',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ id })
            });
            
            if ((await response.json()).success) {
                this.mostrarNotificacion('Tarea eliminada', 'success');
            }
        } catch (error) {
            console.error('Error eliminando tarea:', error);
        }
    }

    filtrarTareas(filtro) {
        document.querySelectorAll('.tarea-card').forEach(card => {
            if (filtro === 'todas') {
                card.style.display = '';
            } else {
                card.style.display = card.classList.contains(`tarea-${filtro}`) ? '' : 'none';
            }
        });
    }

    toggleDarkMode() {
        document.body.classList.toggle('dark-mode');
        const btnToggle = document.getElementById('btn-toggle-dark');
        const isDark = document.body.classList.contains('dark-mode');
        
        if (btnToggle) {
            btnToggle.textContent = isDark ? '☀️' : '🌙';
        }
        
        localStorage.setItem('darkMode', isDark ? 'enabled' : 'disabled');
        
        this.mostrarNotificacion(
            isDark ? 'Modo oscuro activado' : 'Modo claro activado', 
            'success'
        );
    }
    
    cargarPreferenciasTema() {
        const darkMode = localStorage.getItem('darkMode');
        if (darkMode === 'enabled') {
            document.body.classList.add('dark-mode');
            const btnToggle = document.getElementById('btn-toggle-dark');
            if (btnToggle) {
                btnToggle.textContent = '☀️';
            }
        }
    }
}

document.addEventListener('DOMContentLoaded', () => {
    new AgendaInteligente();
});

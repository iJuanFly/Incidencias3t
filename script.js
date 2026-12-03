document.addEventListener('DOMContentLoaded', () => {
    // =========================================================
    // 1. CONFIGURACIÓN DE BASE DE DATOS EXTERNA (SUPABASE)
    // =========================================================
    const DB_CONFIG = {
        USE_EXTERNAL_DB: true,
        SUPABASE_URL: "https://owjnyddzfuwefdlclifb.supabase.co",
        SUPABASE_ANON_KEY: "sb_publishable_2TdlVGtruiezFxZO_eH1mQ_EcpTlbG2",
        INCIDENCIAS_TABLE: "incidencias",
        USUARIOS_TABLE: "usuarios"
    };

    function formatearHoraMilitar(fecha = new Date()) {
        const hh = String(fecha.getHours()).padStart(2, '0');
        const mm = String(fecha.getMinutes()).padStart(2, '0');
        return `${hh}:${mm}`;
    }

    function formatearFechaLocal(fecha = new Date()) {
        const yyyy = fecha.getFullYear();
        const mm = String(fecha.getMonth() + 1).padStart(2, '0');
        const dd = String(fecha.getDate()).padStart(2, '0');
        return `${yyyy}-${mm}-${dd}`;
    }

    function extraerFechaRegistro(registro, fechaRespaldo = formatearFechaLocal()) {
        const directa = registro?.fecha_registro || registro?.fecha;
        if (directa) {
            return String(directa).slice(0, 10);
        }
        if (registro?.created_at) {
            const parsed = new Date(registro.created_at);
            if (!Number.isNaN(parsed.getTime())) {
                return formatearFechaLocal(parsed);
            }
            return String(registro.created_at).slice(0, 10);
        }
        return fechaRespaldo;
    }

    const DB_SERVICE = {
        getHeaders(extra = {}) {
            return {
                apikey: DB_CONFIG.SUPABASE_ANON_KEY,
                Authorization: `Bearer ${DB_CONFIG.SUPABASE_ANON_KEY}`,
                ...extra
            };
        },

        async autenticarUsuario(usuarioInput, passwordInput) {
            const userKey = (usuarioInput || "").trim().toLowerCase();
            if (!userKey || !passwordInput) return null;

            const rpcUrl = `${DB_CONFIG.SUPABASE_URL}/rest/v1/rpc/login_3t`;
            const rpcRes = await fetch(rpcUrl, {
                method: "POST",
                headers: this.getHeaders({ "Content-Type": "application/json" }),
                body: JSON.stringify({
                    p_usuario: userKey,
                    p_password: passwordInput
                })
            });

            if (rpcRes.ok) {
                const rows = await rpcRes.json();
                if (Array.isArray(rows) && rows.length > 0) {
                    const u = rows[0];
                    return {
                        usuario: u.usuario,
                        nombre: u.nombre,
                        rol: u.rol === "admin" ? "admin" : "monitorista"
                    };
                }
                return null;
            }

            const queryUrl = `${DB_CONFIG.SUPABASE_URL}/rest/v1/${DB_CONFIG.USUARIOS_TABLE}?usuario=eq.${encodeURIComponent(userKey)}&activo=eq.true&select=usuario,nombre,rol`;
            const res = await fetch(queryUrl, { headers: this.getHeaders() });
            if (!res.ok) {
                const errText = await rpcRes.text();
                throw new Error(errText || "Error al validar credenciales");
            }
            const rows = await res.json();
            if (Array.isArray(rows) && rows.length > 0) {
                const u = rows[0];
                return {
                    usuario: u.usuario,
                    nombre: u.nombre,
                    rol: u.rol === "admin" ? "admin" : "monitorista"
                };
            }
            return null;
        },

        async listarUsuariosRegistrados() {
            const url = `${DB_CONFIG.SUPABASE_URL}/rest/v1/${DB_CONFIG.USUARIOS_TABLE}?select=id,usuario,nombre,rol,activo&order=id.asc`;
            const res = await fetch(url, { headers: this.getHeaders() });
            if (!res.ok) {
                const errText = await res.text();
                throw new Error(errText || "Error al consultar usuarios");
            }
            const rows = await res.json();
            return Array.isArray(rows) ? rows : [];
        },

        async actualizarUsuario(id, updates) {
            const url = `${DB_CONFIG.SUPABASE_URL}/rest/v1/${DB_CONFIG.USUARIOS_TABLE}?id=eq.${encodeURIComponent(id)}`;
            const res = await fetch(url, {
                method: "PATCH",
                headers: this.getHeaders({
                    "Content-Type": "application/json",
                    Prefer: "return=representation"
                }),
                body: JSON.stringify(updates)
            });
            if (!res.ok) {
                const errText = await res.text();
                throw new Error(errText || "Error al actualizar usuario");
            }
            return await res.json();
        },

        async crearUsuario({ nombre, usuario, password, rol }) {
            const payload = {
                nombre: nombre.trim(),
                usuario: usuario.trim().toLowerCase(),
                password_hash: password,
                rol: rol === "admin" ? "admin" : "monitorista",
                activo: true
            };

            const url = `${DB_CONFIG.SUPABASE_URL}/rest/v1/${DB_CONFIG.USUARIOS_TABLE}`;
            const res = await fetch(url, {
                method: "POST",
                headers: this.getHeaders({
                    "Content-Type": "application/json",
                    Prefer: "return=representation"
                }),
                body: JSON.stringify(payload)
            });
            if (!res.ok) {
                const errText = await res.text();
                throw new Error(errText || "Error al crear usuario en base de datos");
            }
            const data = await res.json();
            return Array.isArray(data) ? data[0] : data;
        },

        async listarIncidencias() {
            const url = `${DB_CONFIG.SUPABASE_URL}/rest/v1/${DB_CONFIG.INCIDENCIAS_TABLE}?select=*&order=id.desc`;
            const res = await fetch(url, { headers: this.getHeaders() });
            if (!res.ok) {
                const errText = await res.text();
                throw new Error(errText || "Error al consultar la base de datos externa");
            }
            return await res.json();
        },

        async crearIncidencia(payload) {
            const url = `${DB_CONFIG.SUPABASE_URL}/rest/v1/${DB_CONFIG.INCIDENCIAS_TABLE}`;
            const res = await fetch(url, {
                method: "POST",
                headers: this.getHeaders({
                    "Content-Type": "application/json",
                    Prefer: "return=representation"
                }),
                body: JSON.stringify(payload)
            });
            if (!res.ok) {
                const errText = await res.text();
                throw new Error(errText || "Error al guardar en la base de datos externa");
            }
            const data = await res.json();
            return Array.isArray(data) ? data[0] : data;
        },

        async actualizarIncidencia(id, updates) {
            const url = `${DB_CONFIG.SUPABASE_URL}/rest/v1/${DB_CONFIG.INCIDENCIAS_TABLE}?id=eq.${encodeURIComponent(id)}`;
            const res = await fetch(url, {
                method: "PATCH",
                headers: this.getHeaders({
                    "Content-Type": "application/json",
                    Prefer: "return=representation"
                }),
                body: JSON.stringify(updates)
            });
            if (!res.ok) {
                const errText = await res.text();
                throw new Error(errText || "Error al actualizar incidencia");
            }
            return await res.json();
        },

        async eliminarIncidencia(id) {
            const url = `${DB_CONFIG.SUPABASE_URL}/rest/v1/${DB_CONFIG.INCIDENCIAS_TABLE}?id=eq.${encodeURIComponent(id)}`;
            const res = await fetch(url, {
                method: "DELETE",
                headers: this.getHeaders()
            });
            if (!res.ok) {
                const errText = await res.text();
                throw new Error(errText || "Error al eliminar incidencia");
            }
            return true;
        }
    };

    // =========================================================
    // 2. CATÁLOGOS DE MONITOREO
    // =========================================================
    const SUBTEMAS_POR_CATEGORIA = {
        "Atencion de Alertas": [
            "Exceso de velocidad",
            "Botón de pánico",
            "Detenida en zona de riesgo",
            "Desvío de ruta",
            "Parada no autorizada",
            "Unidad detenida"
        ],
        "Siniestros": [
            "Accidente",
            "Robo",
            "Intento de robo",
            "Daños a unidad",
            "Vandalismo"
        ],
        "Atencion al Operador": [
            "Falla de unidad",
            "Operador enfermo",
            "Tarjeta IAVE",
            "Orientación",
            "Falta de combustible",
            "Gastos",
            "Pensión"
        ],
        "Atencion a servicio a cliente": [
            "Ubicación",
            "ETA",
            "Casetas / Espejo",
            "Cambio de ruta",
            "Validación de estatus"
        ],
        "Revision de Camaras": [
            "Cámara obstruida",
            "Sin cinturón de seguridad",
            "Terceras personas",
            "Personal somnoliento",
            "Uso de celular",
            "Ausencia de conductor"
        ]
    };

    // =========================================================
    // 3. CATÁLOGO DE ECONÓMICOS Y OPERADORES
    // =========================================================
    const LISTA_TXT_DATA = `TLM-001	TREJO REQUENA MODESTO
TLM-002	APARICIO CHAVEZ AARON JOSUE
TLM-003	MARTINEZ RODRIGUEZ OCTAVIO
TLM-004	HERNANDEZ HERNANDEZ ENRIQUE
TLM-005	VAZQUEZ GONZALEZ DIEGO ARMANDO
TLM-006 (B&A) (PUERTAS)	RAMOS GONZALEZ JORGE ALBERTO
TLM-007	ORTIZ SOSA DANIEL
TLM-008	GARRIDO TREJO PEDRO
TLM-009 (B&A)	BAUTISTA GARCIA JULIO CESAR
TLM-011	MARTINEZ DE LEON CHRISTIAN HERIBERTO
TLM-012	PEREZ SILVA MARCO ANTONIO
TLM-014 (B&A)	ORTIZ GARRIDO OSCAR HIGINIO
TLM-015	FERRER SALAS RAUL
TLM-016	ESQUIVEL ZAVALA JOEL
TLM-017 (B&A)	PEREZ BRICEÑO JAIRO DANIEL
TLM-018	ECHEVERRIA AGUILAR JULIO CESAR
TLM-020	PUENDIA JUAN PABLO
TLM-021 (B&A)	MARTINEZ DEL ANGEL ROBERTO
TLM-022 (B&A)	HERNANDEZ MORENO MARCOS ARIEL
TLM-023 (B&A)	ORTIZ URBAN DANIEL URIEL
TLM-024 (B&A)	GUTIERREZ JIMENEZ JOSE LUIS
TLM-025	LOMAS SALDAÑA DILAN NORBERTO
TLM-026 (B&A)	ESQUIVEL ZAVALA JOEL
TLM-027	HERNANDEZ BERMUDEZ MAURICIO
TLM-028	SANCHEZ MOLAR PEDRO ALBERTO
TLM-030	QUINTERO MEZA HIPOLITO
TLM-031 (B&A)	
TLM-032	GARCIA VALDEZ JUAN ALONSO
TLM-034 (B&A)	ZAMUDIO FALCON RICARDO
TLM-035 (B&A)	ANGUIANO RODRIGUEZ JUAN RAMON
TLM-036	ZAVALA ALONSO JOSE JUAN
TLM-037	AVILA RODRIGUEZ MIGUEL
TLM-038	MARQUEZ SOTO EDUARDO DAMIAN
TLM-039 (B&A)	LOMAS PEREZ OSCAR ROBERTO
TLM-040	GALVEZ MEZA FERNANDO
TLM-041	ARRIETA CRUZ CESAR
TLM-042 (B&A)	MIRANDA GONZALEZ ISRAEL
TLM-043 (B&A)	MAYO LEAL JULIAN
TLM-044	BAUTISTA GONZALEZ EDUARDO MISAEL
TLM-045	HERNANDEZ AMATON EDUARDO SALVADOR
TLM-046 (B&A)	MARQUEZ GOMEZ RAMON
TLM-047 (B&A)	MENDEZ ROJAS JOSE OSCAR
TLM-048	RIVEROS OROPEZA LORENZO
TLM-049	URESTI MUÑIZ VICTOR
TLM-050 (B&A)	ORTEGA ALONSO RICARDO
TLM-051 (B&A)	RODRIGUEZ CRUZ RAYMUNDO
TLM-052 (B&A)	ORTEGA ALONSO JOSE MARTIN
TLM-053 (B&A)	GARCIA RUIZ JULIO CESAR
TLM-054	PEREZ GARZA OTILIO ALEJANDRO
TLM-056	VARGAS DIAZ AGUSTIN
TLM-057 (B&A)	TORRES GARCIA CRISTOFER ISAI
TLM-059	ROBADA 
TLM-062 (B&A)	CASTAÑON ACEVEDO MIGUEL ANGEL
TLM-063 (B&A)	ARRIETA DE JESUS HECTOR
TLM-064	JIMENEZ ORTEGA JOSE ALFREDO
TLM-065	BECERRA GUTIERREZ ANTONIO
TLM-066 (B&A)	SAENZ RODRIGUEZ SILVANO
TLM-067 (B&A)	JIMENEZ SOTO JOSE ALBERTO
TLM-068	GUZMAN MEDINA ALEJANDRO
TLM-071 (B&A)	BAUTISTA GONZALEZ LUIS CARLOS
TLM-072 (B&A)	
TLM-074	MEDELLIN PEREZ RAMON
TLM-075	
TLM-076	
TLM-079	GARCIA COLIN MIGUEL ANGEL
TLM-080 (B&A)	ECHEVERRIA GARCIA DANIEL
TLM-085	MORALES GARCIA GABRIEL
TLM-086	
TLM-089	VALLEJO CERON VICTOR ALFONSO
TLM-090	LOPEZ HERNANDEZ JORGE
TLM-091	ZUÑIGA BLANCO JOEL
TLM-092	
TLM-094	ESPINOZA MEJIA JASINTO
TLM-095	SANCHEZ GRAJALES GIOVANNY MARIANO
TLM-096	SERRATO CORONA ULISES EDUARDO
TLM-097	VAZQUEZ REYES JOSE SANTOS
TLM-098	BAUTISTA GARCIA JULIO CESAR
TLM-099	
TLM-100	
TLM-101	GONZALEZ PEÑA ROGELIO
TLM-102	LARA GOMEZ CASIMIRO
TLM-103	GARCIA GAMAS JOSUE
TLM-104	HERNANDEZ GARCES MIGUEL ANGEL
TLM-105	SAUCEDO NUÑEZ JORGE IVAN
TLM-106	
TLM-107	CONDE MOLINAR ALEJANDRO
TLM-109	DE LEON RODRIGUEZ PEDRO
TLM-110 (B&A)	GARCIA CABRAL ISRAEL
TLM-112	
TLM-113	RODRIGUEZ MARTINEZ ALFREDO
TLM-114	ROSALES MORENO JUAN MANUEL
TLM-115	MONTIEL BONILLA EMILIO
TLM-116	SANDOVAL CARREÑO NOLBERTO
TLM-117	VENTURA RIVERA LUIS ANGEL
TLM-118	
TLM-120	
TLM-123	APARICIO CHAVEZ AARON JOSUE
TLM-124	ESQUIVEL ZAVALA JOEL
TLM-126	MAYO LEAL JULIAN
TLM-127	DAVISH GONZALEZ JUAN MANUEL
TLM-128	MARTINEZ MONTAGNER MIGUEL ANGEL
TLM-129	
TLM-131	
TLM-132	LOPEZ CISNEROS JOSE LUIS
TLM-133	
TLM-134	PINEDA MARTINEZ IGNACIO
TLM-136 (B&A)	HERRERA CRUZ ORLANDO
TLM-138	RIVERA RODRIGUEZ ANDRES ARMANDO
TLM-139	RANGEL CASTILLO JAVIER
TLM-140	ORTEGA GIJON LUIS ALBERTO
TLM-141	SANCHEZ RODRIGUEZ VICTOR MANUEL
TLM-143	
TLM-144 (B&A)	ESPINOZA ALONSO FRANCISCO
TLM-145	TEPOX URBINA JOSE ANTONIO
TLM-146	ROQUE VARGAS JAIME
TLM-147	ROQUE VARGAS JAIME
TLM-148	ORDUÑO DE LA RIVA MIGUEL ANGEL
TLM-149	RENDON SALAZAR JOSE MAGDALENO
TLM-150	GONZALEZ VARGAS CELESTINO
TLM-151	RODRIGUEZ RIVEROLL RUBEN
TLM-152	LOPEZ CISNEROS JOSE LUIS
TLM-153	
TLM-154	ESPINOSA GARAY JUAN GABRIEL
TLM-155	DE LA PAZ CASTRUITA JOSE
TLM-156	GALINDO GARCIA JULIO CESAR
TLM-158	SANCHEZ MENCHACA ALEXANDER
TLM-159	ACOSTA RADILLA SERGIO ENRIQUE
TLM-160	MALDONADO MARTINEZ FRANCISCO EUGENIO
TLM-161	GARCIA ALVARADO FRANCISCO JAVIER
TLM-162 (B&A)	
TLM-163 (B&A)	ESQUIVEL ZAVALA JOEL
TLM-164	PAZ DEL RAZO JOSE ALBERTO
TLM-165	
TLM-166 (B&A)	GONZALEZ VARGAS CELESTINO
TLM-168 (B&A)	VEGA DEL ANGEL MARCOS OMAR
TLM-169 (B&A)	MORALES CRUZ ALVARO
TLM-170 (B&A)	
TLM-171 (B&A)	
TLM-172	GUTIERREZ MENDOZA JOSE LUIS
TLM-173 (B&A)	
TLM-174	ESQUIVEL SAUCEDO JOSE ANTONIO
TLM-175 (B&A)	
TLM-176	GALICIA HERNANDEZ EDGAR SALVADOR
TLM-177 (B&A)	
TLM-178 (B&A)	
TLM-179 (B&A)	
TLM-180 (B&A)	JIMENEZ GONZALEZ JONATHAN JOSAPHAT
TLM-181 (B&A)	
TLM-182	
TLM-183	ROSAS YAÑEZ ALEJANDRO
TLM-184 (B&A)	HERNANDEZ CEBALLOS RAFAEL
TLM-185 (B&A)	HERNANDEZ MARTINEZ ALBERTO
TLM-186	
TLM-251 (B&A)	ESPARZA VALDERAS JOSE GUADALUPE
TLM-252 (B&A)	ZEPEDA ZAMORA ERICK
TLM-253	RODRIGUEZ ALARCON VICTOR MANUEL
TLM-254 (B&A)	YAÑEZ OLVERA ENRIQUE
TLM-255 (B&A)	DE LA CRUZ GOMEZ SILVERIO
TLM-256 (B&A)	
TLM-257 (B&A)	HERNANDEZ DE LOS SANTOS DAVID
TLM-258 (B&A)	
TLM-259 (B&A)	MAYO LEAL FILIBERTO
TLM-260 (B&A)	DELGADO RODRIGUEZ ARTURO`;

    function normalizarClave(str) {
        return (str || '')
            .toUpperCase()
            .replace(/\(.*?\)/g, '')
            .replace(/[^A-Z0-9]/g, '');
    }

    function parsearListaTxt(texto) {
        const registros = [];
        const lineas = texto.split(/\r?\n/);

        for (const linea of lineas) {
            if (!linea.trim()) continue;
            const partes = linea.split('\t');
            const rawEco = (partes[0] || '').trim();
            const rawOp = (partes[1] || '').trim();
            if (!rawEco) continue;

            const tags = [...rawEco.matchAll(/\(([^)]+)\)/g)].map(m => m[1].trim());
            const codigoBase = rawEco.replace(/\(.*?\)/g, '').trim();

            registros.push({
                rawEconomico: rawEco,
                codigoBase,
                claveNormalizada: normalizarClave(codigoBase),
                prefijos: tags,
                operador: rawOp || 'SIN OPERADOR ASIGNADO'
            });
        }
        return registros;
    }

    const catalogUnidades = parsearListaTxt(LISTA_TXT_DATA);
    const datalist = document.getElementById('economicosList');
    catalogUnidades.forEach(item => {
        const option = document.createElement('option');
        option.value = item.codigoBase;
        option.label = `${item.rawEconomico} — ${item.operador}`;
        datalist.appendChild(option);
    });

    // =========================================================
    // 4. DETECCIÓN AUTOMÁTICA DE TURNO POR HORA DE LA PC (24H)
    // =========================================================
    const turnoInput = document.getElementById('turno');
    const horaPcInfo = document.getElementById('horaPcInfo');

    function obtenerTurnoPorHoraPC(fecha = new Date()) {
        const minutosTotales = fecha.getHours() * 60 + fecha.getMinutes();
        const inicioDia = 7 * 60 + 30;  // 07:30
        const finDia = 19 * 60 + 30;    // 19:30
        return (minutosTotales >= inicioDia && minutosTotales <= finDia) ? 'Día' : 'Noche';
    }

    function actualizarTurnoAutomatico() {
        const ahora = new Date();
        turnoInput.value = obtenerTurnoPorHoraPC(ahora);
        const horaMilitar = formatearHoraMilitar(ahora);
        horaPcInfo.textContent = `Hora PC: ${horaMilitar} • Día: 07:30 - 19:30 • Noche: 19:31 - 07:29`;
    }

    actualizarTurnoAutomatico();
    setInterval(actualizarTurnoAutomatico, 60000);

    // =========================================================
    // 5. SESIÓN + 10 MIN INACTIVIDAD + LISTA DE USUARIOS
    // =========================================================
    const SESSION_KEY = '3t_monitoreo_user';
    const loginGate = document.getElementById('loginGate');
    const monitoringWorkspace = document.getElementById('monitoringWorkspace');
    const employeeLoginForm = document.getElementById('employeeLoginForm');
    const loginError = document.getElementById('loginError');
    const activeUserName = document.getElementById('activeUserName');
    const activeRoleBadge = document.getElementById('activeRoleBadge');
    const logoutBtn = document.getElementById('logoutBtn');
    const quienRecibeInput = document.getElementById('quienRecibe');
    const adminToolbar = document.getElementById('adminToolbar');
    const monitorReadonlyBadge = document.getElementById('monitorReadonlyBadge');
    const bitacoraHead = document.getElementById('bitacoraHead');
    const bitacoraBody = document.getElementById('bitacoraBody');
    const navAnalyticsItem = document.getElementById('navAnalyticsItem');
    const btnIrAnalitica = document.getElementById('btnIrAnalitica');
    const adminUsersPanel = document.getElementById('adminUsersPanel');
    const usuariosAdminBody = document.getElementById('usuariosAdminBody');
    const createUserForm = document.getElementById('createUserForm');
    const userAdminFeedback = document.getElementById('userAdminFeedback');

    const TIEMPO_INACTIVIDAD_MS = 10 * 60 * 1000;
    let temporizadorInactividad = null;
    let sesionActiva = null;
    let incidenciasCache = [];
    let usuariosCache = [];

    function limpiarTemporizadorInactividad() {
        if (temporizadorInactividad) {
            clearTimeout(temporizadorInactividad);
            temporizadorInactividad = null;
        }
    }

    function reiniciarTemporizadorInactividad() {
        limpiarTemporizadorInactividad();
        if (!sesionActiva) return;

        temporizadorInactividad = setTimeout(() => {
            if (sesionActiva) {
                cerrarSesion('Sesión cerrada automáticamente tras 10 minutos de inactividad.');
            }
        }, TIEMPO_INACTIVIDAD_MS);
    }

    ['mousemove', 'mousedown', 'keydown', 'scroll', 'touchstart'].forEach(evento => {
        document.addEventListener(evento, () => {
            if (sesionActiva) {
                reiniciarTemporizadorInactividad();
            }
        }, { passive: true });
    });

    function esAdmin() {
        return sesionActiva && sesionActiva.rol === "admin";
    }

    function renderUsuariosAdmin() {
        if (!esAdmin() || !usuariosAdminBody) return;
        if (!usuariosCache.length) {
            usuariosAdminBody.innerHTML = `<tr class="empty-row"><td colspan="5">Sin filas visibles en usuarios (revisa las políticas RLS de lectura en Supabase).</td></tr>`;
            return;
        }

        usuariosAdminBody.innerHTML = usuariosCache.map(u => {
            const estaActivo = Boolean(u.activo);
            return `
                <tr>
                    <td><strong>${u.nombre || ""}</strong></td>
                    <td>${u.usuario || ""}</td>
                    <td>
                        <select class="user-rol-select" data-id="${u.id}">
                            <option value="monitorista" ${u.rol === "monitorista" ? "selected" : ""}>Monitorista</option>
                            <option value="admin" ${u.rol === "admin" ? "selected" : ""}>Administrador</option>
                        </select>
                    </td>
                    <td>
                        <span class="${estaActivo ? "status-pill-active" : "status-pill-inactive"}">
                            ${estaActivo ? "Activo" : "Inactivo"}
                        </span>
                    </td>
                    <td>
                        <button type="button" class="action-btn btn-edit toggle-user-status" data-id="${u.id}" data-activo="${estaActivo ? "true" : "false"}">
                            ${estaActivo ? "Desactivar" : "Activar"}
                        </button>
                    </td>
                </tr>
            `;
        }).join("");
    }

    async function cargarUsuariosAdmin() {
        if (!esAdmin() || !usuariosAdminBody) return;
        try {
            usuariosCache = await DB_SERVICE.listarUsuariosRegistrados();
            renderUsuariosAdmin();
        } catch (err) {
            usuariosAdminBody.innerHTML = `<tr class="empty-row"><td colspan="5">Error al cargar usuarios: ${err.message}</td></tr>`;
        }
    }

    function aplicarPermisosPorRol() {
        const admin = esAdmin();
        activeRoleBadge.textContent = admin ? "ADMINISTRADOR" : "MONITORISTA";
        activeRoleBadge.className = `role-pill ${admin ? "role-admin" : "role-monitorista"}`;

        if (navAnalyticsItem) navAnalyticsItem.style.display = admin ? "list-item" : "none";
        if (btnIrAnalitica) btnIrAnalitica.style.display = admin ? "inline-block" : "none";

        adminToolbar.style.display = admin ? "flex" : "none";
        monitorReadonlyBadge.style.display = admin ? "none" : "inline-block";
        if (adminUsersPanel) adminUsersPanel.style.display = admin ? "block" : "none";

        bitacoraHead.innerHTML = `
            <tr>
                <th>Hora (24h)</th>
                <th>Económico</th>
                <th>Operador</th>
                <th>Quien recibe</th>
                <th>Turno</th>
                <th>Medio</th>
                <th>Empresa</th>
                <th>Categoría</th>
                <th>SubTema / Motor</th>
                ${admin ? "<th>Acciones</th>" : ""}
            </tr>
        `;
    }

    function renderBitacora() {
        const admin = esAdmin();
        const cols = admin ? 10 : 9;

        if (!incidenciasCache.length) {
            bitacoraBody.innerHTML = `<tr class="empty-row"><td colspan="${cols}">No hay incidencias registradas en la base de datos.</td></tr>`;
            return;
        }

        bitacoraBody.innerHTML = incidenciasCache.map(r => `
            <tr>
                <td>${r.hora_registro || ""}</td>
                <td><strong>${r.economico || ""}</strong></td>
                <td>${r.operador || ""}</td>
                <td>${r.quien_recibe || ""}</td>
                <td>${r.turno || ""}</td>
                <td>${r.medio_recepcion || ""}</td>
                <td>${r.empresa || ""}</td>
                <td>${r.categoria || ""}</td>
                <td>${r.subtema_motor || ""}</td>
                ${admin ? `
                    <td>
                        <button type="button" class="action-btn btn-edit" data-id="${r.id}">
                            <i class="fas fa-pen"></i> Editar
                        </button>
                        <button type="button" class="action-btn btn-delete" data-id="${r.id}">
                            <i class="fas fa-trash"></i> Eliminar
                        </button>
                    </td>
                ` : ""}
            </tr>
        `).join("");
    }

    async function cargarIncidencias() {
        try {
            incidenciasCache = await DB_SERVICE.listarIncidencias();
            renderBitacora();
        } catch (err) {
            bitacoraBody.innerHTML = `<tr class="empty-row"><td colspan="9">Error al cargar incidencias: ${err.message}</td></tr>`;
        }
    }

    async function activarSesion(empleado) {
        sesionActiva = {
            usuario: empleado.usuario,
            nombre: empleado.nombre,
            rol: empleado.rol
        };
        try {
            sessionStorage.setItem(SESSION_KEY, JSON.stringify(sesionActiva));
        } catch {}

        loginGate.style.display = 'none';
        monitoringWorkspace.style.display = 'block';
        activeUserName.textContent = sesionActiva.nombre;
        quienRecibeInput.value = sesionActiva.nombre;
        loginError.textContent = '';
        employeeLoginForm.reset();
        actualizarTurnoAutomatico();
        aplicarPermisosPorRol();
        reiniciarTemporizadorInactividad();
        await cargarIncidencias();
        if (esAdmin()) {
            await cargarUsuariosAdmin();
        }
    }

    function cerrarSesion(mensaje = '') {
        limpiarTemporizadorInactividad();
        sesionActiva = null;
        incidenciasCache = [];
        usuariosCache = [];
        try {
            sessionStorage.removeItem(SESSION_KEY);
        } catch {}

        if (navAnalyticsItem) navAnalyticsItem.style.display = "none";
        if (btnIrAnalitica) btnIrAnalitica.style.display = "none";
        if (adminUsersPanel) adminUsersPanel.style.display = "none";
        monitoringWorkspace.style.display = 'none';
        loginGate.style.display = 'block';
        quienRecibeInput.value = '';
        employeeLoginForm.reset();
        loginError.textContent = mensaje;
    }

    try {
        const guardada = JSON.parse(sessionStorage.getItem(SESSION_KEY) || 'null');
        if (guardada && guardada.usuario && guardada.nombre) {
            activarSesion(guardada);
        }
    } catch {}

    employeeLoginForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const userKey = document.getElementById('empUsuario').value.trim().toLowerCase();
        const pass = document.getElementById('empPassword').value;

        try {
            const cuenta = await DB_SERVICE.autenticarUsuario(userKey, pass);
            if (cuenta) {
                await activarSesion(cuenta);
            } else {
                loginError.textContent = 'Usuario o contraseña incorrectos.';
            }
        } catch (err) {
            loginError.textContent = `Error al validar usuario: ${err.message}`;
        }
    });

    logoutBtn.addEventListener('click', () => cerrarSesion());

    // =========================================================
    // 6. AUTO-PREFIJO DE OPERADOR POR NÚMERO ECONÓMICO
    // =========================================================
    const numEconomicoInput = document.getElementById('numEconomico');
    const operadorAsignadoInput = document.getElementById('operadorAsignado');
    const estadoUnidadListaInput = document.getElementById('estadoUnidadLista');
    const empresaIncSelect = document.getElementById('empresaInc');

    let unidadEncontradaActual = null;

    function resolverUnidadPorEconomico(valor) {
        const limpio = (valor || '').trim();
        if (!limpio) return null;

        const claveBuscada = normalizarClave(limpio);
        let encontrado = catalogUnidades.find(u => u.claveNormalizada === claveBuscada);

        if (!encontrado && /^\d+$/.test(claveBuscada)) {
            const padded = claveBuscada.padStart(3, '0');
            encontrado = catalogUnidades.find(u => u.claveNormalizada === `TLM${padded}`);
        }

        return encontrado || null;
    }

    function buscarOperadorPorEconomico(valor) {
        const limpio = valor.trim();
        operadorAsignadoInput.classList.remove('input-matched', 'input-warning');
        unidadEncontradaActual = null;

        if (!limpio) {
            operadorAsignadoInput.value = '';
            estadoUnidadListaInput.value = 'Sin consultar';
            return;
        }

        const encontrado = resolverUnidadPorEconomico(limpio);

        if (encontrado) {
            unidadEncontradaActual = encontrado;
            const prefijoTexto = encontrado.prefijos.length ? `[${encontrado.prefijos.join(' / ')}] ` : '';
            operadorAsignadoInput.value = `${prefijoTexto}${encontrado.operador}`;
            operadorAsignadoInput.classList.add('input-matched');
            estadoUnidadListaInput.value = encontrado.rawEconomico;

            const prefixEmpresa = encontrado.codigoBase.split('-')[0].toUpperCase();
            if (['TLM', 'SET', 'ETO'].includes(prefixEmpresa)) {
                empresaIncSelect.value = prefixEmpresa;
            }
        } else {
            operadorAsignadoInput.value = 'No encontrado en lista';
            operadorAsignadoInput.classList.add('input-warning');
            estadoUnidadListaInput.value = 'Sin registro en lista';
        }
    }

    numEconomicoInput.addEventListener('input', (e) => {
        buscarOperadorPorEconomico(e.target.value);
    });

    // =========================================================
    // 7. CATEGORÍA -> SUBTEMA (OCULTO EN PARO DE MOTOR) Y REGISTRO
    // =========================================================
    const categoriaSubtemaRow = document.getElementById('categoriaSubtemaRow');
    const categoriaSelect = document.getElementById('categoriaInc');
    const subTemaGroup = document.getElementById('subTemaGroup');
    const subTemaSelect = document.getElementById('subTemaInc');
    const paroMotorBox = document.getElementById('paroMotorBox');
    const accionParoMotorSelect = document.getElementById('accionParoMotor');
    const incidenciaForm = document.getElementById('incidenciaForm');
    const incidenciaFeedback = document.getElementById('incidenciaFeedback');

    function sincronizarCategoria() {
        const cat = categoriaSelect.value;
        const esParoMotor = cat === 'Paro de Motor';

        if (esParoMotor) {
            subTemaGroup.style.display = 'none';
            subTemaSelect.required = false;
            subTemaSelect.disabled = true;
            subTemaSelect.innerHTML = '<option value="">No aplica en Paro de Motor</option>';
            categoriaSubtemaRow.classList.remove('form-grid-2');
            categoriaSubtemaRow.classList.add('form-grid-1');

            paroMotorBox.style.display = 'block';
            accionParoMotorSelect.required = true;
            return;
        }

        paroMotorBox.style.display = 'none';
        accionParoMotorSelect.required = false;
        accionParoMotorSelect.value = '';

        subTemaGroup.style.display = 'block';
        categoriaSubtemaRow.classList.remove('form-grid-1');
        categoriaSubtemaRow.classList.add('form-grid-2');

        subTemaSelect.innerHTML = '';
        if (!cat || !SUBTEMAS_POR_CATEGORIA[cat]) {
            subTemaSelect.disabled = true;
            subTemaSelect.required = true;
            subTemaSelect.innerHTML = '<option value="">Primero elige una categoría...</option>';
            return;
        }

        subTemaSelect.disabled = false;
        subTemaSelect.required = true;
        const placeholder = document.createElement('option');
        placeholder.value = '';
        placeholder.textContent = 'Selecciona un SubTema...';
        subTemaSelect.appendChild(placeholder);

        SUBTEMAS_POR_CATEGORIA[cat].forEach(sub => {
            const opt = document.createElement('option');
            opt.value = sub;
            opt.textContent = sub;
            subTemaSelect.appendChild(opt);
        });
    }

    categoriaSelect.addEventListener('change', sincronizarCategoria);

    incidenciaForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        if (!sesionActiva) return;

        const esParoMotor = categoriaSelect.value === 'Paro de Motor';
        if (esParoMotor && !accionParoMotorSelect.value) {
            incidenciaFeedback.style.color = '#b45309';
            incidenciaFeedback.textContent = 'Selecciona si se encenderá o apagará el motor.';
            accionParoMotorSelect.focus();
            return;
        }

        actualizarTurnoAutomatico();
        const ahora = new Date();
        const unidadResuelta = unidadEncontradaActual || resolverUnidadPorEconomico(numEconomicoInput.value);
        const economicoFinal = unidadResuelta
            ? unidadResuelta.codigoBase
            : numEconomicoInput.value.trim().toUpperCase();

        const payload = {
            hora_registro: formatearHoraMilitar(ahora),
            economico: economicoFinal,
            operador: operadorAsignadoInput.value,
            quien_recibe: sesionActiva.nombre,
            turno: turnoInput.value,
            medio_recepcion: document.getElementById('medioRecepcion').value,
            empresa: empresaIncSelect.value,
            categoria: categoriaSelect.value,
            subtema_motor: esParoMotor ? `Motor: ${accionParoMotorSelect.value}` : subTemaSelect.value,
            observaciones: document.getElementById('observacionesInc').value.trim()
        };

        try {
            await DB_SERVICE.crearIncidencia(payload);
            await cargarIncidencias();

            incidenciaFeedback.style.color = '#15803d';
            incidenciaFeedback.textContent = `Incidencia guardada en Supabase (${payload.economico} • ${payload.hora_registro} — ${payload.subtema_motor}).`;

            incidenciaForm.reset();
            unidadEncontradaActual = null;
            operadorAsignadoInput.value = '';
            estadoUnidadListaInput.value = 'Sin consultar';
            operadorAsignadoInput.classList.remove('input-matched', 'input-warning');
            sincronizarCategoria();

            quienRecibeInput.value = sesionActiva.nombre;
            actualizarTurnoAutomatico();
        } catch (err) {
            incidenciaFeedback.style.color = '#b91c1c';
            incidenciaFeedback.textContent = `Error al registrar: ${err.message}`;
        }
    });

    // =========================================================
    // 8. PRIVILEGIOS DE ADMIN: DESCARGAR, EDITAR, ELIMINAR Y USUARIOS
    // =========================================================
    const exportCsvAdminBtn = document.getElementById('exportCsvAdminBtn');
    const editModal = document.getElementById('editModal');
    const editIncidenciaForm = document.getElementById('editIncidenciaForm');
    const closeEditModal = document.getElementById('closeEditModal');
    const cancelEditBtn = document.getElementById('cancelEditBtn');

    exportCsvAdminBtn.addEventListener('click', () => {
        if (!esAdmin()) return;

        const fechaExportacion = formatearFechaLocal();
        const headers = [
            "ID", "Fecha", "Hora_24h", "Economico", "Operador", "Quien Recibe",
            "Turno", "Medio Recepcion", "Empresa", "Categoria", "SubTema_Motor", "Observaciones"
        ];

        const escapeCsv = (val) => `"${String(val ?? "").replace(/"/g, '""')}"`;

        const lines = [
            headers.map(escapeCsv).join(","),
            ...incidenciasCache.map(r => [
                r.id,
                extraerFechaRegistro(r, fechaExportacion),
                r.hora_registro,
                r.economico,
                r.operador,
                r.quien_recibe,
                r.turno,
                r.medio_recepcion,
                r.empresa,
                r.categoria,
                r.subtema_motor,
                r.observaciones
            ].map(escapeCsv).join(","))
        ];

        const blob = new Blob(["\uFEFF" + lines.join("\n")], { type: "text/csv;charset=utf-8;" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `incidencias_3t_${fechaExportacion}.csv`;
        a.click();
        URL.revokeObjectURL(url);
    });

    function cerrarModalEdicion() {
        editModal.style.display = "none";
        editIncidenciaForm.reset();
    }

    closeEditModal.addEventListener('click', cerrarModalEdicion);
    cancelEditBtn.addEventListener('click', cerrarModalEdicion);

    bitacoraBody.addEventListener('click', async (e) => {
        if (!esAdmin()) return;

        const editBtn = e.target.closest('.btn-edit');
        const deleteBtn = e.target.closest('.btn-delete');

        if (editBtn) {
            const id = editBtn.getAttribute('data-id');
            const registro = incidenciasCache.find(r => String(r.id) === String(id));
            if (!registro) return;

            document.getElementById('editId').value = registro.id;
            document.getElementById('editEconomico').value = registro.economico || '';
            document.getElementById('editOperador').value = registro.operador || '';
            document.getElementById('editTurno').value = registro.turno || 'Día';
            document.getElementById('editMedio').value = registro.medio_recepcion || 'Operador';
            document.getElementById('editEmpresa').value = registro.empresa || 'TLM';
            document.getElementById('editCategoria').value = registro.categoria || 'Atencion de Alertas';
            document.getElementById('editSubtemaMotor').value = registro.subtema_motor || '';
            document.getElementById('editObservaciones').value = registro.observaciones || '';
            editModal.style.display = 'flex';
        }

        if (deleteBtn) {
            const id = deleteBtn.getAttribute('data-id');
            const confirmar = confirm("¿Seguro que deseas eliminar esta incidencia de la base de datos?");
            if (!confirmar) return;

            try {
                await DB_SERVICE.eliminarIncidencia(id);
                await cargarIncidencias();
            } catch (err) {
                alert(`No se pudo eliminar: ${err.message}`);
            }
        }
    });

    editIncidenciaForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        if (!esAdmin()) return;

        const id = document.getElementById('editId').value;
        const unidadEdit = resolverUnidadPorEconomico(document.getElementById('editEconomico').value);
        const economicoEdit = unidadEdit
            ? unidadEdit.codigoBase
            : document.getElementById('editEconomico').value.trim().toUpperCase();

        const updates = {
            economico: economicoEdit,
            operador: document.getElementById('editOperador').value.trim(),
            turno: document.getElementById('editTurno').value,
            medio_recepcion: document.getElementById('editMedio').value,
            empresa: document.getElementById('editEmpresa').value,
            categoria: document.getElementById('editCategoria').value,
            subtema_motor: document.getElementById('editSubtemaMotor').value.trim(),
            observaciones: document.getElementById('editObservaciones').value.trim()
        };

        try {
            await DB_SERVICE.actualizarIncidencia(id, updates);
            await cargarIncidencias();
            cerrarModalEdicion();
        } catch (err) {
            alert(`No se pudo actualizar: ${err.message}`);
        }
    });

    if (createUserForm) {
        createUserForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            if (!esAdmin()) return;

            const nombre = document.getElementById('newUserNombre').value.trim();
            const usuario = document.getElementById('newUserLogin').value.trim().toLowerCase();
            const password = document.getElementById('newUserPassword').value;
            const rol = document.getElementById('newUserRol').value;

            try {
                await DB_SERVICE.crearUsuario({ nombre, usuario, password, rol });
                if (userAdminFeedback) {
                    userAdminFeedback.style.color = '#15803d';
                    userAdminFeedback.textContent = `Usuario "${usuario}" creado con rol "${rol}".`;
                }
                createUserForm.reset();
                await cargarUsuariosAdmin();
            } catch (err) {
                if (userAdminFeedback) {
                    userAdminFeedback.style.color = '#b91c1c';
                    userAdminFeedback.textContent = `Error al crear usuario: ${err.message}`;
                }
            }
        });
    }

    if (usuariosAdminBody) {
        usuariosAdminBody.addEventListener('change', async (e) => {
            if (!esAdmin()) return;
            const sel = e.target.closest('.user-rol-select');
            if (!sel) return;

            const id = sel.getAttribute('data-id');
            const nuevoRol = sel.value;
            try {
                await DB_SERVICE.actualizarUsuario(id, { rol: nuevoRol });
                await cargarUsuariosAdmin();
            } catch (err) {
                alert(`No se pudo cambiar el rol: ${err.message}`);
            }
        });

        usuariosAdminBody.addEventListener('click', async (e) => {
            if (!esAdmin()) return;
            const btn = e.target.closest('.toggle-user-status');
            if (!btn) return;

            const id = btn.getAttribute('data-id');
            const activoActual = btn.getAttribute('data-activo') === 'true';
            try {
                await DB_SERVICE.actualizarUsuario(id, { activo: !activoActual });
                await cargarUsuariosAdmin();
            } catch (err) {
                alert(`No se pudo actualizar el estado: ${err.message}`);
            }
        });
    }

    // =========================================================
    // 9. MENÚ MÓVIL
    // =========================================================
    const menuToggle = document.getElementById('menuToggle');
    const navMenu = document.getElementById('navMenu');

    menuToggle.addEventListener('click', () => {
        navMenu.classList.toggle('active');
    });

    document.querySelectorAll('.nav-menu a').forEach(link => {
        link.addEventListener('click', () => {
            navMenu.classList.remove('active');
        });
    });
});
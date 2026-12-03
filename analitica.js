document.addEventListener('DOMContentLoaded', () => {
    const DB_CONFIG = {
        SUPABASE_URL: "https://owjnyddzfuwefdlclifb.supabase.co",
        SUPABASE_ANON_KEY: "sb_publishable_2TdlVGtruiezFxZO_eH1mQ_EcpTlbG2",
        INCIDENCIAS_TABLE: "incidencias",
        USUARIOS_TABLE: "usuarios"
    };

    const SESSION_KEY = '3t_monitoreo_user';
    const accessGate = document.getElementById('analyticsAccessGate');
    const workspace = document.getElementById('analyticsWorkspace');
    const loginForm = document.getElementById('analyticsLoginForm');
    const loginError = document.getElementById('anaLoginError');
    const anaUserName = document.getElementById('anaUserName');
    const logoutBtn = document.getElementById('anaLogoutBtn');

    const filtroCategoria = document.getElementById('filtroCategoria');
    const filtroTipoEspecifico = document.getElementById('filtroTipoEspecifico');
    const filtroTurno = document.getElementById('filtroTurno');
    const limpiarFiltrosBtn = document.getElementById('limpiarFiltrosBtn');

    const kpiTotal = document.getElementById('kpiTotal');
    const kpiTopMonitor = document.getElementById('kpiTopMonitor');
    const kpiTopOperador = document.getElementById('kpiTopOperador');
    const topMonitoristasList = document.getElementById('topMonitoristasList');
    const topOperadoresList = document.getElementById('topOperadoresList');
    const detalleFiltradoBody = document.getElementById('detalleFiltradoBody');

    const TIEMPO_INACTIVIDAD_MS = 10 * 60 * 1000;
    let temporizadorAna = null;
    let adminLogueado = false;
    let todasLasIncidencias = [];

    function limpiarTemporizadorAna() {
        if (temporizadorAna) {
            clearTimeout(temporizadorAna);
            temporizadorAna = null;
        }
    }

    function cerrarSesionAna(mensaje = '') {
        limpiarTemporizadorAna();
        adminLogueado = false;
        todasLasIncidencias = [];
        try {
            sessionStorage.removeItem(SESSION_KEY);
        } catch {}
        workspace.style.display = 'none';
        accessGate.style.display = 'block';
        loginForm.reset();
        loginError.textContent = mensaje;
    }

    function reiniciarTemporizadorAna() {
        limpiarTemporizadorAna();
        if (!adminLogueado) return;

        temporizadorAna = setTimeout(() => {
            if (adminLogueado) {
                cerrarSesionAna('Sesión cerrada automáticamente tras 10 minutos de inactividad.');
            }
        }, TIEMPO_INACTIVIDAD_MS);
    }

    ['mousemove', 'mousedown', 'keydown', 'scroll', 'touchstart'].forEach(evento => {
        document.addEventListener(evento, () => {
            if (adminLogueado) {
                reiniciarTemporizadorAna();
            }
        }, { passive: true });
    });

    function getHeaders() {
        return {
            apikey: DB_CONFIG.SUPABASE_ANON_KEY,
            Authorization: `Bearer ${DB_CONFIG.SUPABASE_ANON_KEY}`
        };
    }

    async function autenticarAdmin(usuarioInput, passwordInput) {
        const userKey = (usuarioInput || "").trim().toLowerCase();
        if (!userKey || !passwordInput) return null;

        const rpcUrl = `${DB_CONFIG.SUPABASE_URL}/rest/v1/rpc/login_3t`;
        const rpcRes = await fetch(rpcUrl, {
            method: "POST",
            headers: {
                ...getHeaders(),
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                p_usuario: userKey,
                p_password: passwordInput
            })
        });

        if (rpcRes.ok) {
            const rows = await rpcRes.json();
            if (!Array.isArray(rows) || rows.length === 0) return null;
            const u = rows[0];
            if (u.rol !== "admin") return null;
            return { usuario: u.usuario, nombre: u.nombre, rol: "admin" };
        }

        const queryUrl = `${DB_CONFIG.SUPABASE_URL}/rest/v1/${DB_CONFIG.USUARIOS_TABLE}?usuario=eq.${encodeURIComponent(userKey)}&activo=eq.true&select=usuario,nombre,rol`;
        const res = await fetch(queryUrl, { headers: getHeaders() });
        if (!res.ok) {
            const errText = await rpcRes.text();
            throw new Error(errText || "Error al validar administrador");
        }
        const rows = await res.json();
        if (!Array.isArray(rows) || rows.length === 0) return null;
        const u = rows[0];
        if (u.rol !== "admin") return null;
        return { usuario: u.usuario, nombre: u.nombre, rol: "admin" };
    }

    async function obtenerIncidencias() {
        const url = `${DB_CONFIG.SUPABASE_URL}/rest/v1/${DB_CONFIG.INCIDENCIAS_TABLE}?select=*&order=id.desc`;
        const res = await fetch(url, { headers: getHeaders() });
        if (!res.ok) {
            const errText = await res.text();
            throw new Error(errText || "No se pudieron cargar las incidencias de Supabase.");
        }
        return await res.json();
    }

    function construirTop(registros, campoClave, fallbackTexto) {
        const conteo = new Map();
        for (const r of registros) {
            const clave = (r[campoClave] || "").trim() || fallbackTexto;
            conteo.set(clave, (conteo.get(clave) || 0) + 1);
        }
        return [...conteo.entries()]
            .map(([nombre, total]) => ({ nombre, total }))
            .sort((a, b) => b.total - a.total || a.nombre.localeCompare(b.nombre));
    }

    function renderRanking(contenedor, items, vacioMsg) {
        if (!items.length) {
            contenedor.innerHTML = `<p class="empty-hint">${vacioMsg}</p>`;
            return;
        }
        contenedor.innerHTML = items.slice(0, 10).map((item, idx) => `
            <div class="ranking-item">
                <div>
                    <span class="ranking-pos">${idx + 1}</span>
                    <strong>${item.nombre}</strong>
                </div>
                <span class="ranking-count">${item.total} ${item.total === 1 ? 'incidencia' : 'incidencias'}</span>
            </div>
        `).join('');
    }

    function aplicarFiltrosYRenderizar() {
        const catSel = filtroCategoria.value;
        const tipoSel = filtroTipoEspecifico.value;
        const turnoSel = filtroTurno.value;

        const filtradas = todasLasIncidencias.filter(r => {
            const matchCat = catSel === "TODAS" || r.categoria === catSel;
            const sub = (r.subtema_motor || "").toLowerCase();
            const matchTipo =
                tipoSel === "TODOS" ||
                sub === tipoSel.toLowerCase() ||
                sub.includes(tipoSel.toLowerCase());
            const matchTurno = turnoSel === "TODOS" || r.turno === turnoSel;
            return matchCat && matchTipo && matchTurno;
        });

        const topMonitores = construirTop(filtradas, "quien_recibe", "Sin monitorista");
        const topOperadores = construirTop(filtradas, "operador", "Sin operador asignado");

        kpiTotal.textContent = String(filtradas.length);
        kpiTopMonitor.textContent = topMonitores[0]
            ? `${topMonitores[0].nombre} (${topMonitores[0].total})`
            : "—";
        kpiTopOperador.textContent = topOperadores[0]
            ? `${topOperadores[0].nombre} (${topOperadores[0].total})`
            : "—";

        renderRanking(topMonitoristasList, topMonitores, "No hay incidencias de monitoristas con este filtro.");
        renderRanking(topOperadoresList, topOperadores, "No hay incidencias de operadores con este filtro.");

        if (!filtradas.length) {
            detalleFiltradoBody.innerHTML = `<tr class="empty-row"><td colspan="7">Sin registros que coincidan con el filtro seleccionado.</td></tr>`;
            return;
        }

        detalleFiltradoBody.innerHTML = filtradas.map(r => `
            <tr>
                <td>${r.hora_registro || ""}</td>
                <td>${r.turno || ""}</td>
                <td><strong>${r.economico || ""}</strong></td>
                <td>${r.operador || ""}</td>
                <td>${r.quien_recibe || ""}</td>
                <td>${r.categoria || ""}</td>
                <td>${r.subtema_motor || ""}</td>
            </tr>
        `).join('');
    }

    async function abrirDashboard(adminUser) {
        adminLogueado = true;
        try {
            sessionStorage.setItem(SESSION_KEY, JSON.stringify(adminUser));
        } catch {}

        accessGate.style.display = 'none';
        workspace.style.display = 'block';
        anaUserName.textContent = adminUser.nombre;
        loginError.textContent = '';
        loginForm.reset();
        reiniciarTemporizadorAna();

        try {
            todasLasIncidencias = await obtenerIncidencias();
            aplicarFiltrosYRenderizar();
        } catch (err) {
            detalleFiltradoBody.innerHTML = `<tr class="empty-row"><td colspan="7">Error al consultar Supabase: ${err.message}</td></tr>`;
        }
    }

    try {
        const guardada = JSON.parse(sessionStorage.getItem(SESSION_KEY) || 'null');
        if (guardada && guardada.rol === 'admin' && guardada.nombre) {
            abrirDashboard(guardada);
        }
    } catch {}

    loginForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const userKey = document.getElementById('anaUsuario').value.trim().toLowerCase();
        const pass = document.getElementById('anaPassword').value;

        try {
            const cuenta = await autenticarAdmin(userKey, pass);
            if (cuenta) {
                await abrirDashboard(cuenta);
            } else {
                loginError.textContent = 'Credenciales inválidas o sin rol de Administrador.';
            }
        } catch (err) {
            loginError.textContent = `Error al validar administrador: ${err.message}`;
        }
    });

    logoutBtn.addEventListener('click', () => cerrarSesionAna());

    filtroCategoria.addEventListener('change', aplicarFiltrosYRenderizar);
    filtroTipoEspecifico.addEventListener('change', aplicarFiltrosYRenderizar);
    filtroTurno.addEventListener('change', aplicarFiltrosYRenderizar);

    limpiarFiltrosBtn.addEventListener('click', () => {
        filtroCategoria.value = "TODAS";
        filtroTipoEspecifico.value = "TODOS";
        filtroTurno.value = "TODOS";
        aplicarFiltrosYRenderizar();
    });

    const menuToggle = document.getElementById('menuToggle');
    const navMenu = document.getElementById('navMenu');
    if (menuToggle && navMenu) {
        menuToggle.addEventListener('click', () => navMenu.classList.toggle('active'));
    }
});
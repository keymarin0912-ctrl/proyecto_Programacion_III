/**
 * Módulo principal de EcoEnvíos S.A. (Green-Logistics)
 * Gestiona el cambio exclusivo de pantalla por perfil RBAC (Sección 1.3),
 * la cotización y registro de envíos (M1/M5), el inventario y estados (M7/M6),
 * la consolidación de rutas y métricas (M4/M8/M9) con persistencia en localStorage.
 */

const PERFILES = Object.freeze({
  AGENTE: "agente-servicio",
  BODEGA: "encargado-bodega",
  SUPERVISOR: "supervisor-operaciones"
});

const DESCRIPCION_PERFIL = Object.freeze({
  [PERFILES.AGENTE]: "Vista activa: Agente de servicio — Registro de solicitudes, gestión de clientes y cotización frente al cliente.",
  [PERFILES.BODEGA]: "Vista activa: Encargado de bodega — Consulta de inventario almacenado y cambio de estados de los paquetes.",
  [PERFILES.SUPERVISOR]: "Vista activa: Supervisor de operaciones — Armado de rutas, consolidación de envíos y métricas ambientales."
});

const CLAVE_ESTADO = "ecoenvios_rbac_estado_v1";
const CLAVE_PERFIL = "ecoenvios_rbac_perfil_v1";
const CLAVE_TEMA = "ecoenvios_rbac_tema_v1";

const TARIFA_MODALIDAD = Object.freeze({
  "bicicleta-carga": { nombre: "Bicicleta de carga eléctrica", base: 1800, porKg: 350, factorCO2: 0.02, eco: true, refrigerado: false },
  "furgoneta-electrica": { nombre: "Furgoneta eléctrica refrigerada", base: 2600, porKg: 480, factorCO2: 0.06, eco: true, refrigerado: true },
  "camion-hibrido": { nombre: "Camión híbrido", base: 3200, porKg: 600, factorCO2: 0.14, eco: false, refrigerado: true }
});

const FLUJO_ESTADOS = ["Registrado", "En bodega", "Asignado a ruta", "En ruta", "Entregado"];

let estado = cargarEstadoInicial();

function cargarEstadoInicial() {
  try {
    const guardado = JSON.parse(localStorage.getItem(CLAVE_ESTADO));
    if (guardado && Array.isArray(guardado.envios)) {
      return guardado;
    }
  } catch {
    // Si localStorage está vacío o corrupto se restauran datos base
  }
  return {
    consecutivoGuia: 2,
    rutasConsolidadas: 1,
    envios: [
      {
        guia: "ENV-2026-00001",
        identificacion: "1-1111-1111",
        telefono: "8888-8888",
        origen: "SJO",
        destino: "ALA",
        pesoKg: 3.2,
        contenido: "cadena-frio",
        modalidad: "furgoneta-electrica",
        totalColones: 4636,
        emisionesKg: 0.19,
        estado: "En bodega",
        historial: ["Registrado (08:15)", "En bodega (09:00)"]
      },
      {
        guia: "ENV-2026-00002",
        identificacion: "2-2222-2222",
        telefono: "8777-6655",
        origen: "SJO",
        destino: "HER",
        pesoKg: 1.5,
        contenido: "general",
        modalidad: "bicicleta-carga",
        totalColones: 2093,
        emisionesKg: 0.03,
        estado: "Registrado",
        historial: ["Registrado (09:30)"]
      }
    ]
  };
}

function guardarEstado() {
  localStorage.setItem(CLAVE_ESTADO, JSON.stringify(estado));
}

function formatearMoneda(monto) {
  return `₡${Math.round(monto).toLocaleString("es-CR")}`;
}

/**
 * Cambia el atributo data-perfil en <html> y oculta por completo (hidden + CSS display:none)
 * todas las secciones y enlaces que no correspondan al perfil seleccionado.
 */
function aplicarPerfil(perfil) {
  const perfilValido = Object.values(PERFILES).includes(perfil) ? perfil : PERFILES.AGENTE;
  document.documentElement.setAttribute("data-perfil", perfilValido);
  localStorage.setItem(CLAVE_PERFIL, perfilValido);

  // Actualiza estado visual y accesible de los botones de perfil
  document.querySelectorAll(".btn-perfil").forEach((btn) => {
    const activo = btn.dataset.perfil === perfilValido;
    btn.setAttribute("aria-pressed", String(activo));
  });

  // Sincroniza el atributo hidden en cada módulo/enlace con data-rol para lectores de pantalla
  document.querySelectorAll("[data-rol]").forEach((el) => {
    const roles = el.dataset.rol.split(" ");
    el.hidden = !roles.includes(perfilValido);
  });

  const avisoPerfil = document.getElementById("aviso-perfil");
  if (avisoPerfil) {
    avisoPerfil.textContent = DESCRIPCION_PERFIL[perfilValido];
  }

  notificarSistema(`Perfil cambiado a: ${perfilValido.replace("-", " ")}.`);
}

function notificarSistema(texto) {
  const msg = document.getElementById("mensaje-sistema");
  if (msg) msg.textContent = texto;
}

/**
 * Calcula cotización y emisiones en tiempo real para el Agente de servicio (M1 / M5).
 */
function calcularCotizacion({ pesoKg, contenido, modalidad }) {
  const cfg = TARIFA_MODALIDAD[modalidad] || TARIFA_MODALIDAD["bicicleta-carga"];
  const subtotal = cfg.base + pesoKg * cfg.porKg;
  const recargo = contenido === "fragil" ? 600 : contenido === "cadena-frio" ? 950 : 0;
  const descuentoEco = cfg.eco ? Math.round((subtotal + recargo) * 0.1) : 0;
  const totalColones = subtotal + recargo - descuentoEco;
  const emisionesKg = Number((pesoKg * cfg.factorCO2).toFixed(2));
  return { cfg, subtotal, recargo, descuentoEco, totalColones, emisionesKg };
}

function actualizarResumenCotizacion() {
  const resumenEl = document.getElementById("resumen-tarifa");
  if (!resumenEl) return;

  const pesoKg = Number(document.getElementById("peso-real")?.value) || 0;
  const contenido = document.getElementById("tipo-contenido")?.value || "general";
  const modalidad = document.getElementById("modalidad-envio")?.value || "bicicleta-carga";
  const { cfg, subtotal, recargo, descuentoEco, totalColones, emisionesKg } = calcularCotizacion({
    pesoKg,
    contenido,
    modalidad
  });

  const alertaFrio =
    contenido === "cadena-frio" && !cfg.refrigerado
      ? " [Advertencia RN-06: Cadena de frío requiere modalidad refrigerada]."
      : "";

  resumenEl.textContent =
    `Modalidad: ${cfg.nombre} | Base + peso: ${formatearMoneda(subtotal)} | Recargo contenido: ${formatearMoneda(recargo)} | ` +
    `Descuento ecológico (10%): -${formatearMoneda(descuentoEco)} | Total: ${formatearMoneda(totalColones)} | ` +
    `Emisiones estimadas: ${emisionesKg} kg CO₂e.${alertaFrio}`;
}

function renderizarClientes(filtro = "") {
  const tbody = document.getElementById("cuerpo-tabla-clientes");
  if (!tbody) return;

  const mapaClientes = new Map();
  estado.envios.forEach((envio) => {
    const actual = mapaClientes.get(envio.identificacion) || {
      identificacion: envio.identificacion,
      telefono: envio.telefono,
      cantidad: 0,
      total: 0
    };
    actual.cantidad += 1;
    actual.total += envio.totalColones;
    mapaClientes.set(envio.identificacion, actual);
  });

  const lista = Array.from(mapaClientes.values()).filter((c) =>
    c.identificacion.toLowerCase().includes(filtro.trim().toLowerCase())
  );

  tbody.innerHTML = lista
    .map(
      (c) => `
      <tr>
        <td>${c.identificacion}</td>
        <td>${c.telefono}</td>
        <td>${c.cantidad}</td>
        <td>${formatearMoneda(c.total)}</td>
      </tr>`
    )
    .join("");
}

function renderizarInventario() {
  const tbody = document.getElementById("cuerpo-tabla-inventario");
  const alertaOcupacion = document.getElementById("alerta-ocupacion");
  if (!tbody) return;

  const enBodega = estado.envios.filter((e) => e.estado !== "Entregado");
  const capacidadMax = 10;
  const porcentajeOcupacion = Math.min(100, Math.round((enBodega.length / capacidadMax) * 100));

  if (alertaOcupacion) {
    alertaOcupacion.textContent = `Paquetes activos en centro de distribución: ${enBodega.length} de ${capacidadMax} (${porcentajeOcupacion}% de ocupación).`;
  }

  tbody.innerHTML = estado.envios
    .map((e) => {
      const esUltimo = e.estado === "Entregado";
      return `
      <tr>
        <td>${e.guia}</td>
        <td>${e.origen} → ${e.destino}</td>
        <td>${e.contenido}</td>
        <td>${e.estado}</td>
        <td>
          <button type="button" class="btn-secundario btn-avanzar-estado" data-guia="${e.guia}" ${esUltimo ? "disabled" : ""}>
            ${esUltimo ? "Completado" : "Avanzar estado"}
          </button>
        </td>
      </tr>`;
    })
    .join("");
}

function mostrarTrazabilidad(codigo = "") {
  const panel = document.getElementById("detalle-trazabilidad");
  if (!panel) return;

  const envio = estado.envios.find((e) => e.guia.toLowerCase() === codigo.trim().toLowerCase()) || estado.envios[0];
  if (!envio) {
    panel.innerHTML = `<p class="aviso-mensaje">No hay envíos registrados.</p>`;
    return;
  }

  panel.innerHTML = `
    <p class="aviso-mensaje"><strong>Guía:</strong> ${envio.guia} (${envio.origen} → ${envio.destino}) — <strong>Estado actual:</strong> ${envio.estado}</p>
    <p class="aviso-mensaje"><strong>Historial:</strong> ${envio.historial.join(" → ")}</p>
  `;
}

function renderizarSupervisor() {
  const resumenEl = document.getElementById("resumen-consolidacion");
  const metricasEl = document.getElementById("contenedor-metricas");

  const pendientes = estado.envios.filter((e) => e.estado === "Registrado" || e.estado === "En bodega");
  const ecoEnvios = estado.envios.filter((e) => TARIFA_MODALIDAD[e.modalidad]?.eco);
  const pctEco = estado.envios.length ? Math.round((ecoEnvios.length / estado.envios.length) * 100) : 0;
  const emisionesTotales = estado.envios.reduce((acc, e) => acc + e.emisionesKg, 0).toFixed(2);

  if (resumenEl) {
    resumenEl.textContent = `Envíos listos para consolidar en ruta: ${pendientes.length} | Rutas consolidadas: ${estado.rutasConsolidadas} | Emisiones acumuladas: ${emisionesTotales} kg CO₂e.`;
  }

  if (metricasEl) {
    metricasEl.innerHTML = `
      <div class="grafico-barras__item">
        <span class="campo-etiqueta">Participación de modalidades bajas en emisiones: ${pctEco}% (${ecoEnvios.length}/${estado.envios.length} envíos)</span>
        <div class="grafico-barras__pista" role="progressbar" aria-valuenow="${pctEco}" aria-valuemin="0" aria-valuemax="100">
          <div class="grafico-barras__relleno" style="width: ${pctEco}%;"></div>
        </div>
      </div>
    `;
  }
}

function refrescarTodo() {
  actualizarResumenCotizacion();
  renderizarClientes(document.getElementById("buscar-cliente")?.value || "");
  renderizarInventario();
  mostrarTrazabilidad(document.getElementById("consulta-guia")?.value || "");
  renderizarSupervisor();
}

function inicializarEventos() {
  // Cambio de perfil RBAC
  document.querySelectorAll(".btn-perfil").forEach((btn) => {
    btn.addEventListener("click", () => {
      aplicarPerfil(btn.dataset.perfil);
    });
  });

  // Alternancia de tema claro/oscuro persistente
  const btnTema = document.getElementById("btn-tema");
  btnTema?.addEventListener("click", () => {
    const actual = document.documentElement.getAttribute("data-tema");
    const siguiente = actual === "dark" ? "light" : "dark";
    document.documentElement.setAttribute("data-tema", siguiente);
    localStorage.setItem(CLAVE_TEMA, siguiente);
    btnTema.setAttribute("aria-pressed", String(siguiente === "dark"));
  });

  // Actualización en vivo de cotización (Agente de servicio)
  ["peso-real", "tipo-contenido", "modalidad-envio"].forEach((id) => {
    document.getElementById(id)?.addEventListener("input", actualizarResumenCotizacion);
    document.getElementById(id)?.addEventListener("change", actualizarResumenCotizacion);
  });

  // Registro de nuevo envío (Agente de servicio)
  const formEnvio = document.getElementById("form-envio");
  formEnvio?.addEventListener("submit", (e) => {
    e.preventDefault();
    if (document.documentElement.getAttribute("data-perfil") !== PERFILES.AGENTE) return;

    const origen = document.getElementById("sucursal-origen").value;
    const destino = document.getElementById("sucursal-destino").value;
    const contenido = document.getElementById("tipo-contenido").value;
    const modalidad = document.getElementById("modalidad-envio").value;
    const pesoKg = Number(document.getElementById("peso-real").value);

    if (!formEnvio.checkValidity()) {
      formEnvio.reportValidity();
      notificarSistema("Revise los campos obligatorios marcados antes de registrar.");
      return;
    }

    if (origen === destino) {
      notificarSistema("Regla RN-02: La sucursal de origen y destino no pueden ser iguales.");
      return;
    }

    if (contenido === "cadena-frio" && !TARIFA_MODALIDAD[modalidad]?.refrigerado) {
      notificarSistema("Regla RN-06: Los paquetes con cadena de frío requieren transporte refrigerado.");
      return;
    }

    estado.consecutivoGuia += 1;
    const guia = `ENV-2026-${String(estado.consecutivoGuia).padStart(5, "0")}`;
    const cot = calcularCotizacion({ pesoKg, contenido, modalidad });
    const hora = new Date().toLocaleTimeString("es-CR", { hour: "2-digit", minute: "2-digit" });

    estado.envios.unshift({
      guia,
      identificacion: document.getElementById("identificacion-cliente").value.trim(),
      telefono: document.getElementById("telefono-cliente").value.trim(),
      origen,
      destino,
      pesoKg,
      contenido,
      modalidad,
      totalColones: cot.totalColones,
      emisionesKg: cot.emisionesKg,
      estado: "Registrado",
      historial: [`Registrado (${hora})`]
    });

    guardarEstado();
    refrescarTodo();
    notificarSistema(`Envío ${guia} registrado exitosamente por ${formatearMoneda(cot.totalColones)}.`);
  });

  // Imprimir guía (Agente de servicio)
  document.getElementById("btn-imprimir-guia")?.addEventListener("click", () => {
    window.print();
  });

  // Filtro de clientes (Agente de servicio)
  document.getElementById("buscar-cliente")?.addEventListener("input", (e) => {
    renderizarClientes(e.target.value);
  });

  // Avance de estado en bodega (Encargado de bodega - delegación de eventos)
  document.getElementById("cuerpo-tabla-inventario")?.addEventListener("click", (e) => {
    const btn = e.target.closest(".btn-avanzar-estado");
    if (!btn || document.documentElement.getAttribute("data-perfil") !== PERFILES.BODEGA) return;

    const envio = estado.envios.find((item) => item.guia === btn.dataset.guia);
    if (!envio) return;

    const idx = FLUJO_ESTADOS.indexOf(envio.estado);
    if (idx >= 0 && idx < FLUJO_ESTADOS.length - 1) {
      envio.estado = FLUJO_ESTADOS[idx + 1];
      const hora = new Date().toLocaleTimeString("es-CR", { hour: "2-digit", minute: "2-digit" });
      envio.historial.push(`${envio.estado} (${hora})`);
      guardarEstado();
      refrescarTodo();
      notificarSistema(`Guía ${envio.guia} actualizada a estado: ${envio.estado}.`);
    }
  });

  // Consulta de trazabilidad (Encargado de bodega)
  document.getElementById("consulta-guia")?.addEventListener("input", (e) => {
    mostrarTrazabilidad(e.target.value);
  });

  // Consolidación de rutas (Supervisor de operaciones)
  document.getElementById("btn-consolidar-ruta")?.addEventListener("click", () => {
    if (document.documentElement.getAttribute("data-perfil") !== PERFILES.SUPERVISOR) return;

    const hora = new Date().toLocaleTimeString("es-CR", { hour: "2-digit", minute: "2-digit" });
    let consolidados = 0;

    estado.envios.forEach((envio) => {
      if (envio.estado === "Registrado" || envio.estado === "En bodega") {
        envio.estado = "Asignado a ruta";
        envio.historial.push(`Asignado a ruta (${hora})`);
        consolidados += 1;
      }
    });

    if (consolidados === 0) {
      notificarSistema("No hay envíos pendientes para consolidar en este momento.");
      return;
    }

    estado.rutasConsolidadas += 1;
    guardarEstado();
    refrescarTodo();
    notificarSistema(`Ruta consolidada con ${consolidados} envío(s) asignados.`);
  });

  // Exportar JSON y reiniciar demo (Supervisor de operaciones)
  document.getElementById("btn-exportar-json")?.addEventListener("click", () => {
    const blob = new Blob([JSON.stringify(estado, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const enlace = document.createElement("a");
    enlace.href = url;
    enlace.download = "respaldo-ecoenvios.json";
    enlace.click();
    URL.revokeObjectURL(url);
    notificarSistema("Respaldo JSON descargado.");
  });

  document.getElementById("btn-reiniciar-demo")?.addEventListener("click", () => {
    localStorage.removeItem(CLAVE_ESTADO);
    estado = cargarEstadoInicial();
    guardarEstado();
    refrescarTodo();
    notificarSistema("Datos de demostración restablecidos.");
  });
}

// Inicialización al cargar el DOM
const temaGuardado = localStorage.getItem(CLAVE_TEMA);
if (temaGuardado) {
  document.documentElement.setAttribute("data-tema", temaGuardado);
}

aplicarPerfil(localStorage.getItem(CLAVE_PERFIL) || PERFILES.AGENTE);
refrescarTodo();
inicializarEventos();
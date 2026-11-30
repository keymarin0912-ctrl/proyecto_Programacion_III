// Importa las funciones de carga, validación y vista del catálogo institucional (M3) desde ./catalogo.js
import {
  cargarCatalogoInstitucional,
  renderizarVistaCatalogo,
  actualizarConsultaDistancia
} from "./catalogo.js";

// Importa las funciones de validación, propagación y renderizado de clientes (M2) desde ./clientes.js
import {
  validarDatosCliente,
  propagarClienteAEnvios,
  clienteTieneEnviosActivos,
  renderizarDatalistClientes,
  renderizarTablaClientes,
  mostrarHistorialCliente
} from "./clientes.js";

// [INSERCIÓN M4-RUTAS]: Funciones de rutas, capacidad, consolidación, retiro y cierre
import{
  generarCodigoRuta,
  calcularCapacidadRuta,
  validarAsignacionEnvioARuta,
  calcularAhorroConsolidacion,
  retirarEnvioDeRuta,
  cerrarRutaDespacho
} from "./rutas.js";


// Importa las funciones de cotización, reglas de negocio y generación de guía (M1/M5) desde ./envios.js
import {
  cotizarEnvio,
  validarReglasNegocioEnvio,
  generarCodigoGuia
} from "./envios.js";

// [INSERCIÓN M6-M7]: Importa las funciones de trazabilidad, filtros/paginación e inventario avanzado
import {
  TRANSICIONES_VALIDAS,
  puedeTransicionarEstado,
  renderizarFichaTrazabilidad,
  renderizarTablaSeguimientoM6,
  renderizarInventarioCompletoM7
} from "./seguimiento-inventario.js";

// [INSERCIÓN M8-M9]: Importa las funciones de métricas, tema, respaldo y almacenamiento de M8 y M9
import {
  renderizarPanelMetricasM8,
  aplicarTemaM9,
  exportarOperacionJSON,
  importarOperacionJSON,
  actualizarEspacioStorageM9
} from "./metricas-config.js";

// [INSERCIÓN M9 · RF-58]: Importa el generador del conjunto de demostración realista
import { crearConjuntoDemostracion } from "./datos-demo.js";

// Define los tres perfiles operativos permitidos por el sistema RBAC de forma inmutable
const PERFILES = Object.freeze({
  AGENTE: "agente-servicio",
  BODEGA: "encargado-bodega",
  SUPERVISOR: "supervisor-operaciones"
});

// Asocia cada perfil con el mensaje descriptivo que se muestra en la barra de perfil
const DESCRIPCION_PERFIL = Object.freeze({
  [PERFILES.AGENTE]: "Vista activa: Agente de servicio — Registro de solicitudes, gestión de clientes y cotización frente al cliente.",
  [PERFILES.BODEGA]: "Vista activa: Encargado de bodega — Consulta de inventario almacenado y cambio de estados de los paquetes.",
  [PERFILES.SUPERVISOR]: "Vista activa: Supervisor de operaciones — Armado de rutas, consolidación de envíos y métricas ambientales."
});

// Constantes de versión de esquema y claves usadas en localStorage para persistir estado, perfil y tema
const VERSION_ESQUEMA = 2;
const CLAVE_ESTADO = "ecoenvios_rbac_estado_v2";
const CLAVE_PERFIL = "ecoenvios_rbac_perfil_v1";
const CLAVE_TEMA = "ecoenvios_rbac_tema_v1";

// Lista ordenada de estados válidos en el ciclo de vida de un envío
const FLUJO_ESTADOS = ["Registrado", "En bodega", "Asignado a ruta", "En ruta", "Entregado"];

// Variable que almacenará el catálogo cargado desde datos/datos.json; inicia en null hasta cargar
let catalogo = null;

// Carga el estado inicial desde localStorage o usa los datos base de demostración
let estado = cargarEstadoInicial();

// [INSERCIÓN M4-RUTAS]: Garantiza arreglos para rutas en estado persistido
if (!Array.isArray(estado.rutas)) {
  estado.rutas = [];
}

// [INSERCIÓN M8 · RF-51]: Filtros activos del panel de métricas del Supervisor
const filtrosMetricasM8 = {
  fechaInicio: "",
  fechaFin: "",
  sucursal: "todas"
};

// [INSERCIÓN M9 · RF-57]: Marca si el usuario ya solicitó el primer paso de confirmación para reiniciar
let pendienteConfirmacionReinicio = false;



// [INSERCIÓN M6-M7]: Estado de filtros, ordenamiento, paginación y selección de diálogo para M6
const filtrosM6 = {
  texto: "",
  estado: "",
  sucursal: "",
  modalidad: "",
  desde: "",
  hasta: "",
  campoOrden: "guia",
  dirOrden: -1,
  pagina: 1,
  tamano: 5
};
let guiaSeleccionadaModalM6 = null;


// Retorna la estructura base de demostración con clientes y envíos iniciales
function datosBaseDemostracion() {
  return {
    // Versión del esquema de datos para control de compatibilidad
    version: VERSION_ESQUEMA,
    // Último número correlativo de guía utilizado
    consecutivoGuia: 2,
    // Contador de rutas consolidadas por el supervisor
    rutasConsolidadas: 1,
    // Catálogo operativo inicial de clientes
    clientes: [
      {
        identificacion: "1-1111-1111",
        nombre: "Ana María Rojas",
        telefono: "8888-8888",
        correo: "ana.rojas@ecoenvios.cr",
        direccion: "San José Centro, 100m norte del parque",
        provincia: "San José",
        activo: true,
        fechaRegistro: "2026-09-10"
      },
      {
        identificacion: "2-2222-2222",
        nombre: "Carlos Méndez Solís",
        telefono: "8777-6655",
        correo: "cmendez@ecoenvios.cr",
        direccion: "Alajuela Centro, frente al mercado",
        provincia: "Alajuela",
        activo: true,
        fechaRegistro: "2026-09-12"
      }
    ],
    // Lista inicial de envíos registrados
    envios: [
      {
        guia: "ENV-2026-00001",
        identificacion: "1-1111-1111",
        nombreRemitente: "Ana María Rojas",
        telefono: "8888-8888",
        correoRemitente: "ana.rojas@ecoenvios.cr",
        direccionRemitente: "San José Centro, 100m norte del parque",
        provinciaRemitente: "San José",
        destinatarioNombre: "Clínica Verde",
        destinatarioTelefono: "2440-1010",
        codigoPostal: "20101",
        origen: "SJO",
        destino: "ALA",
        pesoRealKg: 3.2,
        largoCm: 30,
        anchoCm: 25,
        altoCm: 20,
        pesoFacturableKg: 3.2,
        contenido: "cadena-frio",
        urgente: false,
        modalidad: "furgoneta-electrica",
        totalColones: 4636,
        emisionesKg: 1.1,
        estado: "En bodega",
        historial: ["Registrado (08:15)", "En bodega (09:00)"]
      },
      {
        guia: "ENV-2026-00002",
        identificacion: "2-2222-2222",
        nombreRemitente: "Carlos Méndez Solís",
        telefono: "8777-6655",
        correoRemitente: "cmendez@ecoenvios.cr",
        direccionRemitente: "Alajuela Centro, frente al mercado",
        provinciaRemitente: "Alajuela",
        destinatarioNombre: "Librería Heredia",
        destinatarioTelefono: "2260-3030",
        codigoPostal: "40101",
        origen: "SJO",
        destino: "HER",
        pesoRealKg: 1.5,
        largoCm: 25,
        anchoCm: 20,
        altoCm: 10,
        pesoFacturableKg: 1.5,
        contenido: "general",
        urgente: false,
        modalidad: "bicicleta-carga",
        totalColones: 2093,
        emisionesKg: 0.165,
        estado: "Registrado",
        historial: ["Registrado (09:30)"]
      }
    ]
  };
}

// Recupera y valida el estado guardado en localStorage; si no existe o está corrupto, devuelve los datos base
function cargarEstadoInicial() {
  try {
    // Lee la cadena JSON almacenada bajo CLAVE_ESTADO
    const raw = localStorage.getItem(CLAVE_ESTADO);
    if (raw) {
      // Convierte el texto JSON en objeto JavaScript
      const parsed = JSON.parse(raw);
      // Verifica que coincida la versión del esquema y que envios y clientes sean arreglos
      if (
        parsed &&
        parsed.version === VERSION_ESQUEMA &&
        Array.isArray(parsed.envios) &&
        Array.isArray(parsed.clientes)
      ) {
        return parsed;
      }
    }
  } catch {
    // Si el JSON está corrupto o falla el acceso, se cae de forma segura a los datos base
  }
  return datosBaseDemostracion();
}

// Serializa y guarda el objeto estado en localStorage
function guardarEstado() {
  localStorage.setItem(CLAVE_ESTADO, JSON.stringify(estado));
}

// Formatea un número como moneda en colones costarricenses sin decimales (RF-33)
export function formatearMoneda(monto) {
  return `₡${Math.round(Number(monto) || 0).toLocaleString("es-CR")}`;
}

// Actualiza el mensaje de la región global de avisos del sistema
function notificarSistema(texto) {
  const msg = document.getElementById("mensaje-sistema");
  if (msg) msg.textContent = texto;
}

// Actualiza el panel visual de carga/error del catálogo y bloquea o habilita formularios dependientes
function establecerEstadoCatalogo(modo, mensaje) {
  const sec = document.getElementById("estado-catalogo");
  const txt = document.getElementById("texto-estado-catalogo");
  const btn = document.getElementById("btn-reintentar-catalogo");
  if (!sec || !txt || !btn) return;

  // Aplica estilo de error solo cuando el modo es "error"
  sec.classList.toggle("estado-catalogo--error", modo === "error");
  txt.textContent = mensaje;
  // Muestra el botón de reintentar únicamente si hubo error
  btn.hidden = modo !== "error";

  // Bloquea los controles marcados con data-requiere-catalogo="true" mientras no esté "listo"
  const bloquear = modo !== "listo";
  document
    .querySelectorAll(
      "[data-requiere-catalogo='true'] input, [data-requiere-catalogo='true'] select, [data-requiere-catalogo='true'] button[type='submit']"
    )
    .forEach((el) => {
      el.disabled = bloquear;
    });
}

// Llena los <select> de sucursales y modalidades del formulario de envío con los datos del catálogo
function poblarSelectoresDesdeCatalogo() {
  if (!catalogo) return;
  const selOrigen = document.getElementById("sucursal-origen");
  const selDestino = document.getElementById("sucursal-destino");
  const selModalidad = document.getElementById("modalidad-envio");

  if (selOrigen && selDestino) {
    // Construye las opciones de sucursal a partir de catalogo.sucursales
    const opsSuc = catalogo.sucursales
      .map((s) => `<option value="${s.codigo}">${s.nombre} (${s.codigo})</option>`)
      .join("");
    selOrigen.innerHTML = opsSuc;
    selDestino.innerHTML = opsSuc;
    // Selecciona por defecto SJO como origen y ALA como destino (evitando que sean iguales al inicio)
    selOrigen.value = "SJO";
    selDestino.value = "ALA";
  }

  if (selModalidad) {
    // Construye las opciones de modalidad indicando si son ecológicas
    selModalidad.innerHTML = catalogo.modalidades
      .map((m) => `<option value="${m.id}">${m.nombre}${m.eco ? " (Eco)" : ""}</option>`)
      .join("");
  }

  // [INSERCIÓN M6-M7]: Puebla también los filtros de sucursal y modalidad en la tabla de Seguimiento (M6)
  const selSucM6 = document.getElementById("m6-filtro-sucursal");
  const selModM6 = document.getElementById("m6-filtro-modalidad");
  if (selSucM6) {
    selSucM6.innerHTML =
      `<option value="">Todas</option>` +
      catalogo.sucursales.map((s) => `<option value="${s.codigo}">${s.nombre} (${s.codigo})</option>`).join("");
  }
  if (selModM6) {
    selModM6.innerHTML =
      `<option value="">Todas</option>` +
      catalogo.modalidades.map((m) => `<option value="${m.id}">${m.nombre}</option>`).join("");
  }

// [INSERCIÓN M4-RUTAS]: Llena sucursales y modalidades del formulario "Crear nueva ruta de despacho"
  const selRutaDestino = document.getElementById("ruta-destino");
  const selRutaModalidad = document.getElementById("ruta-modalidad");
  if (selRutaDestino && catalogo?.sucursales) {
    selRutaDestino.innerHTML = catalogo.sucursales
      .map((s) => `<option value="${s.codigo}">${s.nombre} (${s.codigo})</option>`)
      .join("");
  }
  if (selRutaModalidad && catalogo?.modalidades) {
    selRutaModalidad.innerHTML = catalogo.modalidades
      .map((m) => `<option value="${m.id}">${m.nombre}</option>`)
      .join("");
  }

}

// Lee y normaliza todos los campos del formulario de envío (M1)
function obtenerDatosFormularioEnvio() {
  return {
    identificacion: document.getElementById("identificacion-cliente").value.trim(),
    nombreRemitente: document.getElementById("nombre-remitente").value.trim(),
    telefono: document.getElementById("telefono-cliente").value.trim(),
    correoRemitente: document.getElementById("correo-remitente").value.trim(),
    direccionRemitente: document.getElementById("direccion-remitente").value.trim(),
    provinciaRemitente: document.getElementById("provincia-remitente").value,
    destinatarioNombre: document.getElementById("destinatario-nombre").value.trim(),
    destinatarioTelefono: document.getElementById("destinatario-telefono").value.trim(),
    codigoPostal: document.getElementById("codigo-postal").value.trim(),
    origen: document.getElementById("sucursal-origen").value,
    destino: document.getElementById("sucursal-destino").value,
    pesoRealKg: Number(document.getElementById("peso-real").value) || 0,
    largoCm: Number(document.getElementById("largo-cm").value) || 0,
    anchoCm: Number(document.getElementById("ancho-cm").value) || 0,
    altoCm: Number(document.getElementById("alto-cm").value) || 0,
    contenido: document.getElementById("tipo-contenido").value,
    urgente: Boolean(document.getElementById("envio-urgente").checked),
    modalidad: document.getElementById("modalidad-envio").value
  };
}

// Calcula y muestra en vivo el resumen de tarifa, pesos, recargos, descuento eco y emisiones (RF-06)
function actualizarResumenCotizacion() {
  const resumenEl = document.getElementById("resumen-tarifa");
  if (!resumenEl || !catalogo) return;

  const datos = obtenerDatosFormularioEnvio();
  const cot = cotizarEnvio(catalogo, datos);

  resumenEl.innerHTML = `
    <p><strong>Modalidad:</strong> ${cot.modalidadNombre} | <strong>Distancia:</strong> ${cot.distanciaKm} km | <strong>Peso facturable:</strong> ${cot.pesoFacturableKg} kg (Volumétrico: ${cot.pesoVolumetricoKg} kg)</p>
    <p>Base: ${formatearMoneda(cot.tarifaBase)} + Peso: ${formatearMoneda(cot.costoPeso)} + Distancia: ${formatearMoneda(cot.costoDistancia)}</p>
    <p>Recargos (Frágil: ${formatearMoneda(cot.recargoFragil)} | Frío: ${formatearMoneda(cot.recargoFrio)} | Urgente: ${formatearMoneda(cot.recargoUrgente)} | Sobredimensión: ${formatearMoneda(cot.recargoSobredimension)})</p>
    <p>Descuento ecológico: -${formatearMoneda(cot.descuentoEcologico)} | <strong>Total estimado: ${formatearMoneda(cot.totalColones)}</strong> | <strong>Emisiones:</strong> ${cot.emisionesKg} kg CO₂e</p>
  `;
}

// Completa automáticamente los datos del remitente si la cédula corresponde a un cliente activo
function autocompletarClientePorCedula(cedula) {
  const cliente = estado.clientes.find((c) => c.identificacion === cedula.trim() && c.activo);
  if (!cliente) return;
  document.getElementById("nombre-remitente").value = cliente.nombre;
  document.getElementById("telefono-cliente").value = cliente.telefono;
  document.getElementById("correo-remitente").value = cliente.correo;
  document.getElementById("direccion-remitente").value = cliente.direccion;
  document.getElementById("provincia-remitente").value = cliente.provincia;
  notificarSistema(`Datos autocompletados para ${cliente.nombre} (${cliente.identificacion}).`);
}

// Crea el cliente si no existía o actualiza sus datos y los propaga a sus envíos previos
function asegurarClienteDesdeEnvio(datos) {
  const existente = estado.clientes.find((c) => c.identificacion === datos.identificacion);
  if (existente) {
    existente.nombre = datos.nombreRemitente;
    existente.telefono = datos.telefono;
    existente.correo = datos.correoRemitente;
    existente.direccion = datos.direccionRemitente;
    existente.provincia = datos.provinciaRemitente;
    existente.activo = true;
    propagarClienteAEnvios(estado.envios, existente);
  } else {
    estado.clientes.push({
      identificacion: datos.identificacion,
      nombre: datos.nombreRemitente,
      telefono: datos.telefono,
      correo: datos.correoRemitente,
      direccion: datos.direccionRemitente,
      provincia: datos.provinciaRemitente,
      activo: true,
      fechaRegistro: new Date().toISOString().slice(0, 10)
    });
  }
}

// Renderiza la tabla de solicitudes en M1 y habilita "Editar" solo cuando el estado es "Registrado" (RF-08)
function renderizarSolicitudesM1() {
  const tbody = document.getElementById("cuerpo-tabla-envios-m1");
  if (!tbody) return;

  tbody.innerHTML = estado.envios
    .map((e) => {
      const puedeEditar = e.estado === "Registrado";
      return `
        <tr>
          <td><strong>${e.guia}</strong></td>
          <td>${e.nombreRemitente || e.identificacion}</td>
          <td>${e.origen} → ${e.destino}</td>
          <td>${e.pesoFacturableKg ?? e.pesoRealKg ?? e.pesoKg} kg</td>
          <td>${formatearMoneda(e.totalColones)}</td>
          <td>${e.estado}</td>
          <td>
            <button type="button" class="btn-secundario btn-compacto btn-editar-envio" data-guia="${e.guia}" ${puedeEditar ? "" : "disabled"}>
              ${puedeEditar ? "Editar" : "Bloqueado"}
            </button>
          </td>
        </tr>`;
    })
    .join("");
}

// Carga los datos de un envío en estado "Registrado" en el formulario para corregirlo conservando la guía
function cargarEnvioEnFormulario(guia) {
  const envio = estado.envios.find((e) => e.guia === guia && e.estado === "Registrado");
  if (!envio) return;

  document.getElementById("guia-edicion").value = envio.guia;
  document.getElementById("identificacion-cliente").value = envio.identificacion;
  document.getElementById("nombre-remitente").value = envio.nombreRemitente || "";
  document.getElementById("telefono-cliente").value = envio.telefono;
  document.getElementById("correo-remitente").value = envio.correoRemitente || "";
  document.getElementById("direccion-remitente").value = envio.direccionRemitente || "";
  document.getElementById("provincia-remitente").value = envio.provinciaRemitente || "San José";
  document.getElementById("destinatario-nombre").value = envio.destinatarioNombre || "";
  document.getElementById("destinatario-telefono").value = envio.destinatarioTelefono || "";
  document.getElementById("codigo-postal").value = envio.codigoPostal || "";
  document.getElementById("sucursal-origen").value = envio.origen;
  document.getElementById("sucursal-destino").value = envio.destino;
  document.getElementById("peso-real").value = envio.pesoRealKg ?? envio.pesoKg;
  document.getElementById("largo-cm").value = envio.largoCm ?? 20;
  document.getElementById("ancho-cm").value = envio.anchoCm ?? 20;
  document.getElementById("alto-cm").value = envio.altoCm ?? 15;
  document.getElementById("tipo-contenido").value = envio.contenido;
  document.getElementById("envio-urgente").checked = Boolean(envio.urgente);
  document.getElementById("modalidad-envio").value = envio.modalidad;

  document.getElementById("btn-registrar-envio").textContent = `Guardar cambios (${envio.guia})`;
  document.getElementById("btn-cancelar-edicion").hidden = false;
  actualizarResumenCotizacion();
  document.getElementById("registro").scrollIntoView({ behavior: "smooth" });
}

// Restablece el formulario de envío a su estado de creación nuevo y limpia errores
function limpiarFormularioEnvio() {
  document.getElementById("form-envio")?.reset();
  document.getElementById("guia-edicion").value = "";
  const errEl = document.getElementById("error-formulario-envio");
  if (errEl) errEl.textContent = "";
  document.getElementById("btn-registrar-envio").textContent = "Registrar envío";
  document.getElementById("btn-cancelar-edicion").hidden = true;
  poblarSelectoresDesdeCatalogo();
  actualizarResumenCotizacion();
}

// Restablece el formulario de clientes a su estado inicial
function limpiarFormularioCliente() {
  document.getElementById("form-cliente")?.reset();
  document.getElementById("cliente-modo-edicion").value = "";
  document.getElementById("leyenda-form-cliente").textContent = "Registrar cliente";
  document.getElementById("btn-guardar-cliente").textContent = "Guardar cliente";
  document.getElementById("btn-cancelar-cliente").hidden = true;
  document.getElementById("error-formulario-cliente").textContent = "";
}

// Aplica el perfil RBAC seleccionado en <html>, guarda preferencia y oculta vistas/enlaces no correspondientes
function aplicarPerfil(perfil) {
  const perfilValido = Object.values(PERFILES).includes(perfil) ? perfil : PERFILES.AGENTE;
  document.documentElement.setAttribute("data-perfil", perfilValido);
  localStorage.setItem(CLAVE_PERFIL, perfilValido);

  document.querySelectorAll(".btn-perfil").forEach((btn) => {
    btn.setAttribute("aria-pressed", String(btn.dataset.perfil === perfilValido));
  });

  document.querySelectorAll("[data-rol]").forEach((el) => {
    const roles = el.dataset.rol.split(" ");
    el.hidden = !roles.includes(perfilValido);
  });

  const avisoPerfil = document.getElementById("aviso-perfil");
  if (avisoPerfil) avisoPerfil.textContent = DESCRIPCION_PERFIL[perfilValido];
  notificarSistema(`Perfil cambiado a: ${perfilValido.replace("-", " ")}.`);
}

// Renderiza la tabla de inventario para el Encargado de bodega
function renderizarInventario() {
  const tbody = document.getElementById("cuerpo-tabla-inventario");
  const alertaOcupacion = document.getElementById("alerta-ocupacion");
  if (!tbody) return;

  const activos = estado.envios.filter((e) => e.estado !== "Entregado");
  if (alertaOcupacion) {
    alertaOcupacion.textContent = `Paquetes activos en operación: ${activos.length} de ${estado.envios.length} totales.`;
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
            <button type="button" class="btn-secundario btn-compacto btn-avanzar-estado" data-guia="${e.guia}" ${esUltimo ? "disabled" : ""}>
              ${esUltimo ? "Completado" : "Avanzar estado"}
            </button>
          </td>
        </tr>`;
    })
    .join("");
}

// Muestra el estado actual y el historial cronológico de una guía en Seguimiento
function mostrarTrazabilidad(codigo = "") {
  const panel = document.getElementById("detalle-trazabilidad");
  if (!panel) return;
  const envio =
    estado.envios.find((e) => e.guia.toLowerCase() === codigo.trim().toLowerCase()) ||
    estado.envios[0];
  if (!envio) {
    panel.innerHTML = `<p class="aviso-mensaje">No hay envíos registrados.</p>`;
    return;
  }
  panel.innerHTML = `
    <p class="aviso-mensaje"><strong>Guía:</strong> ${envio.guia} (${envio.origen} → ${envio.destino}) — <strong>Estado:</strong> ${envio.estado}</p>
    <p class="aviso-mensaje"><strong>Historial:</strong> ${envio.historial.join(" → ")}</p>
  `;

  // [INSERCIÓN M6-M7]: Renderiza además la ficha estructurada y línea de tiempo en #ficha-trazabilidad
  renderizarFichaTrazabilidad(envio, catalogo);

}

// Renderiza la consolidación pendiente y el indicador de participación ecológica del Supervisor
function renderizarSupervisor() {
  const resumenEl = document.getElementById("resumen-consolidacion");
  const metricasEl = document.getElementById("contenedor-metricas");
  const pendientes = estado.envios.filter((e) => e.estado === "Registrado" || e.estado === "En bodega");
  const ecoEnvios = estado.envios.filter((e) =>
    catalogo?.modalidades.find((m) => m.id === e.modalidad)?.eco
  );
  const pctEco = estado.envios.length ? Math.round((ecoEnvios.length / estado.envios.length) * 100) : 0;
  const emisionesTotales = estado.envios.reduce((acc, e) => acc + (Number(e.emisionesKg) || 0), 0).toFixed(2);

  if (resumenEl) {
    resumenEl.textContent = `Pendientes: ${pendientes.length} | Rutas consolidadas: ${estado.rutasConsolidadas} | Emisiones: ${emisionesTotales} kg CO₂e.`;
  }
  if (metricasEl) {
    metricasEl.innerHTML = `
      <div class="grafico-barras__item">
        <span class="campo-etiqueta">Modalidades bajas en emisiones: ${pctEco}% (${ecoEnvios.length}/${estado.envios.length})</span>
        <div class="grafico-barras__pista" role="progressbar" aria-valuenow="${pctEco}" aria-valuemin="0" aria-valuemax="100">
          <div class="grafico-barras__relleno" style="width: ${pctEco}%;"></div>
        </div>
      </div>`;
  }
}

// Actualiza todas las vistas y tablas a partir del estado y el catálogo vigentes
function refrescarTodo() {
  renderizarDatalistClientes(estado.clientes);
  renderizarTablaClientes(estado, document.getElementById("buscar-cliente")?.value || "", formatearMoneda);
  renderizarSolicitudesM1();
  actualizarResumenCotizacion();
  renderizarInventario();
  mostrarTrazabilidad(document.getElementById("consulta-guia")?.value || "");
  renderizarSupervisor();
  if (catalogo) {
    renderizarVistaCatalogo(catalogo, formatearMoneda);
  }
  // [INSERCIÓN M6-M7]: Actualiza la tabla filtrable/paginada de M6 y el tablero completo de inventario M7
  renderizarTablaSeguimientoM6(estado, catalogo, filtrosM6);
  renderizarInventarioCompletoM7(estado, catalogo);

  // [INSERCIÓN M8-M9]: Recalcula M8 automáticamente al cambiar envíos y actualiza el espacio de localStorage
  renderizarPanelMetricasM8(estado.envios, catalogo, filtrosMetricasM8, formatearMoneda);
  actualizarEspacioStorageM9();
// [INSERCIÓN M4-RUTAS]: Refresca formulario y listado de rutas
  renderizarRutasM4();

}
// [INSERCIÓN M4-RUTAS]: Actualiza selectores de asignación y listado de rutas creadas
function renderizarRutasM4() {
  const selRuta = document.getElementById("sel-ruta-asignar");
  const selEnvio = document.getElementById("sel-envio-asignar");
  const contRutas = document.getElementById("contenedor-rutas");
  const resumenCons = document.getElementById("resumen-consolidacion");

  const rutasAbiertas = (estado.rutas || []).filter((r) => !r.cerrada && r.estado !== "Cerrada");
  if (selRuta) {
    selRuta.innerHTML = rutasAbiertas.length
      ? rutasAbiertas
          .map((r) => `<option value="${r.codigo}">${r.codigo} · Destino ${r.destino} (${r.fechaSalida})</option>`)
          .join("")
      : `<option value="">No hay rutas abiertas</option>`;
  }

  const rutaActiva = rutasAbiertas.find((r) => r.codigo === selRuta?.value) || rutasAbiertas[0];
  const enviosDisponibles = (estado.envios || []).filter(
    (e) =>
      ["Registrado", "En bodega"].includes(e.estado) &&
      (!rutaActiva || e.destino === rutaActiva.destino) &&
      !(rutaActiva?.guias || []).includes(e.guia)
  );

  if (selEnvio) {
    selEnvio.innerHTML = enviosDisponibles.length
      ? enviosDisponibles
          .map(
            (e) =>
              `<option value="${e.guia}">${e.guia} (${e.origen} → ${e.destino}, ${e.pesoFacturableKg ?? e.pesoRealKg ?? e.pesoKg ?? 0} kg)</option>`
          )
          .join("")
      : `<option value="">Sin envíos compatibles disponibles</option>`;
  }

  if (resumenCons) {
    if (!rutaActiva) {
      resumenCons.textContent = "Crea una ruta abierta para asignar envíos y ver capacidad o ahorro por consolidación.";
    } else {
      const cap = calcularCapacidadRuta(rutaActiva, estado.envios, catalogo);
      const ahorro = calcularAhorroConsolidacion(rutaActiva, estado.envios, catalogo);
      resumenCons.textContent = `Ruta ${rutaActiva.codigo}: ${cap.paquetesActuales}/${cap.maxPaquetes} paquetes (${cap.paquetesLibres} libres) · ${cap.pesoActualKg}/${cap.maxPesoKg} kg (${cap.pesoLibreKg} kg libres) | Ahorro consolidación: ${formatearMoneda(ahorro.ahorroColones)} y ${ahorro.ahorroEmisionesKg} kg CO₂e.`;
    }
  }

  if (contRutas) {
    if (!estado.rutas || estado.rutas.length === 0) {
      contRutas.innerHTML = `<p class="aviso-mensaje">Aún no se han creado rutas de despacho.</p>`;
      return;
    }

    contRutas.innerHTML = estado.rutas
      .map((r) => {
        const cap = calcularCapacidadRuta(r, estado.envios, catalogo);
        const ahorro = calcularAhorroConsolidacion(r, estado.envios, catalogo);
        const estaCerrada = Boolean(r.cerrada || r.estado === "Cerrada");
        const guiasHtml = (r.guias || [])
          .map(
            (g) =>
              `<li>${g} ${
                !estaCerrada
                  ? `<button type="button" class="btn-secundario btn-retirar-guia" data-ruta="${r.codigo}" data-guia="${g}">Retirar</button>`
                  : ""
              }</li>`
          )
          .join("");

        return `
          <article class="desglose-panel">
            <h4 class="subseccion-titulo">${r.codigo} · Destino ${r.destino} · Salida ${r.fechaSalida} (${r.estado || "Abierta"})</h4>
            <p class="aviso-mensaje">Modalidad: ${r.modalidadId} | Capacidad: ${cap.pesoActualKg}/${cap.maxPesoKg} kg (${cap.pesoLibreKg} kg libres) y ${cap.paquetesActuales}/${cap.maxPaquetes} paquetes (${cap.paquetesLibres} libres)</p>
            <p class="aviso-mensaje">Ahorro vs. furgoneta individual: ${formatearMoneda(ahorro.ahorroColones)} · ${ahorro.ahorroEmisionesKg} kg CO₂e</p>
            <ul>${guiasHtml || "<li>Sin envíos asignados</li>"}</ul>
            ${
              !estaCerrada
                ? `<button type="button" class="btn-accion btn-cerrar-ruta" data-ruta="${r.codigo}">Cerrar ruta</button>`
                : ""
            }
          </article>
        `;
      })
      .join("");
  }

// [INSERCIÓN M4-RUTAS]: Crear ruta de despacho
  document.getElementById("form-crear-ruta")?.addEventListener("submit", (e) => {
    e.preventDefault();
    const fechaSalida = document.getElementById("ruta-fecha-salida")?.value;
    const destino = document.getElementById("ruta-destino")?.value;
    const modalidadId = document.getElementById("ruta-modalidad")?.value;
    const capacidadMaxKg = Number(document.getElementById("ruta-max-kg")?.value) || 150;
    const capacidadMaxPaquetes = Number(document.getElementById("ruta-max-paquetes")?.value) || 10;

    if (!fechaSalida || !destino || !modalidadId) {
      notificarSistema("Complete fecha de salida, destino y modalidad para crear la ruta.");
      return;
    }

    const nuevaRuta = {
      codigo: generarCodigoRuta(estado),
      fechaSalida,
      destino,
      modalidadId,
      capacidadMaxKg,
      capacidadMaxPaquetes,
      cerrada: false,
      estado: "Abierta",
      guias: [],
      estadosPrevios: {}
    };

    estado.rutas.push(nuevaRuta);
    guardarEstado();
    refrescarTodo();
    notificarSistema(`Ruta ${nuevaRuta.codigo} creada hacia ${destino}.`);
  });

  // [INSERCIÓN M4-RUTAS]: Asignar envío a ruta abierta
  document.getElementById("btn-asignar-envio-ruta")?.addEventListener("click", () => {
    const codRuta = document.getElementById("sel-ruta-asignar")?.value;
    const guia = document.getElementById("sel-envio-asignar")?.value;
    const ruta = (estado.rutas || []).find((r) => r.codigo === codRuta);
    const envio = (estado.envios || []).find((ev) => ev.guia === guia);

    const validacion = validarAsignacionEnvioARuta(ruta, envio, estado.envios, catalogo);
    if (!validacion.ok) {
      notificarSistema(validacion.motivo);
      return;
    }

    const hora = new Date().toLocaleTimeString("es-CR", { hour: "2-digit", minute: "2-digit" });
    ruta.estadosPrevios = ruta.estadosPrevios || {};
    ruta.estadosPrevios[envio.guia] = envio.estado;
    ruta.guias.push(envio.guia);
    envio.rutaCodigo = ruta.codigo;
    envio.historial.push(`Agregado a ruta ${ruta.codigo} (${hora})`);

    guardarEstado();
    refrescarTodo();
    notificarSistema(`Envío ${envio.guia} asignado a la ruta ${ruta.codigo}.`);
  });

  // [INSERCIÓN M4-RUTAS]: Retirar envío o cerrar ruta desde el listado
  document.getElementById("contenedor-rutas")?.addEventListener("click", (e) => {
    const btnRetirar = e.target.closest(".btn-retirar-guia");
    if (btnRetirar) {
      const ruta = (estado.rutas || []).find((r) => r.codigo === btnRetirar.dataset.ruta);
      const hora = new Date().toLocaleTimeString("es-CR", { hour: "2-digit", minute: "2-digit" });
      const res = retirarEnvioDeRuta(ruta, btnRetirar.dataset.guia, estado.envios, hora);
      if (!res.ok) {
        notificarSistema(res.motivo);
        return;
      }
      guardarEstado();
      refrescarTodo();
      notificarSistema(`Envío ${btnRetirar.dataset.guia} retirado de ${ruta.codigo}.`);
      return;
    }

    const btnCerrar = e.target.closest(".btn-cerrar-ruta");
    if (btnCerrar) {
      const ruta = (estado.rutas || []).find((r) => r.codigo === btnCerrar.dataset.ruta);
      const hora = new Date().toLocaleTimeString("es-CR", { hour: "2-digit", minute: "2-digit" });
      const res = cerrarRutaDespacho(ruta, estado.envios, hora);
      if (res.ok) {
        estado.rutasConsolidadas = (estado.rutasConsolidadas || 0) + 1;
        guardarEstado();
        refrescarTodo();
        notificarSistema(`Ruta ${ruta.codigo} cerrada (${res.cantidad} envío(s) actualizados).`);
      }
    }
  });

}




// Carga y valida el catálogo de forma asíncrona antes de habilitar los formularios que dependen de él
async function iniciarCatalogo() {
  establecerEstadoCatalogo("cargando", "Cargando catálogo institucional desde datos/datos.json...");
  try {
    catalogo = await cargarCatalogoInstitucional();
    poblarSelectoresDesdeCatalogo();
    renderizarVistaCatalogo(catalogo, formatearMoneda);
    establecerEstadoCatalogo("listo", "Catálogo institucional cargado y validado correctamente.");
    actualizarResumenCotizacion();
    renderizarSupervisor();
  } catch (err) {
    // [FALLA 3]: Si datos/datos.json falla o no existe, catalogo queda null y se avisa con opción de reintentar
    catalogo = null;
    establecerEstadoCatalogo("error", `No se pudo cargar el catálogo institucional: ${err.message}`);
    notificarSistema("Error al cargar el catálogo. Use 'Reintentar carga'.");
  }
}

// Registra todos los escuchas de eventos (DOM events) de la aplicación
function inicializarEventos() {
  // Eventos de cambio de perfil RBAC
  document.querySelectorAll(".btn-perfil").forEach((btn) => {
    btn.addEventListener("click", () => aplicarPerfil(btn.dataset.perfil));
  });

  // Evento para alternar y persistir tema claro/oscuro
  const btnTema = document.getElementById("btn-tema");
  btnTema?.addEventListener("click", () => {
    const actual = document.documentElement.getAttribute("data-tema");
    const siguiente = actual === "dark" ? "light" : "dark";
    document.documentElement.setAttribute("data-tema", siguiente);
    localStorage.setItem(CLAVE_TEMA, siguiente);
    btnTema.setAttribute("aria-pressed", String(siguiente === "dark"));
  });

  // Reintenta cargar el catálogo cuando el usuario pulsa "Reintentar carga"
  document.getElementById("btn-reintentar-catalogo")?.addEventListener("click", iniciarCatalogo);

  // Recalcula la distancia consultada en el catálogo al cambiar origen o destino
  ["dist-origen", "dist-destino"].forEach((id) => {
    document.getElementById(id)?.addEventListener("change", () => actualizarConsultaDistancia(catalogo));
  });

  // Autocompleta datos del cliente al cambiar o salir del campo identificación en M1
  const inputCedulaEnvio = document.getElementById("identificacion-cliente");
  inputCedulaEnvio?.addEventListener("change", (e) => autocompletarClientePorCedula(e.target.value));
  inputCedulaEnvio?.addEventListener("blur", (e) => autocompletarClientePorCedula(e.target.value));

  // Actualiza el desglose de cotización en vivo cuando cambia cualquier parámetro de cálculo
  [
    "peso-real",
    "largo-cm",
    "ancho-cm",
    "alto-cm",
    "tipo-contenido",
    "envio-urgente",
    "modalidad-envio",
    "sucursal-origen",
    "sucursal-destino"
  ].forEach((id) => {
    document.getElementById(id)?.addEventListener("input", actualizarResumenCotizacion);
    document.getElementById(id)?.addEventListener("change", actualizarResumenCotizacion);
  });

  // Envío del formulario de registro o edición de envío (botón "Registrar envío")
  const formEnvio = document.getElementById("form-envio");
  formEnvio?.addEventListener("submit", (e) => {
    // Impide que el navegador recargue la página o limpie campos de forma nativa
    e.preventDefault();

    const errEl = document.getElementById("error-formulario-envio");
    if (errEl) errEl.textContent = "";

    // [FALLA 1]: Antes solo hacía "return;" sin avisar si catalogo era null o el perfil no era agente
    if (!catalogo) {
      const msgCat = "No se puede registrar: el catálogo institucional aún no está cargado.";
      if (errEl) errEl.textContent = msgCat;
      notificarSistema(msgCat);
      return;
    }

    if (document.documentElement.getAttribute("data-perfil") !== PERFILES.AGENTE) {
      const msgPerfil = "Solo el perfil Agente de servicio puede registrar o editar envíos.";
      if (errEl) errEl.textContent = msgPerfil;
      notificarSistema(msgPerfil);
      return;
    }

    // Valida restricciones HTML5 (required, pattern, min, max, type)
    if (!formEnvio.checkValidity()) {
      formEnvio.reportValidity();
      if (errEl) errEl.textContent = "Revise los campos con formato o valores inválidos.";
      return;
    }

    const datos = obtenerDatosFormularioEnvio();

    // [FALLA 2]: Valida reglas de negocio (RN-02, RN-04, RN-05, RN-06) y muestra regla + campo afectado
    const erroresRN = validarReglasNegocioEnvio(catalogo, datos);
    if (erroresRN.length > 0) {
      if (errEl) errEl.textContent = erroresRN.map((r) => r.mensaje).join(" ");
      document.getElementById(erroresRN[0].campo)?.focus();
      notificarSistema(erroresRN[0].mensaje);
      return;
    }

    // Calcula tarifa final y emisiones con los datos validados
    const cot = cotizarEnvio(catalogo, datos);
    const guiaEdicion = document.getElementById("guia-edicion").value;
    const hora = new Date().toLocaleTimeString("es-CR", { hour: "2-digit", minute: "2-digit" });

    // Registra o actualiza el cliente remitente en el estado
    asegurarClienteDesdeEnvio(datos);

    // Si hay una guía en edición, actualiza el envío existente conservando su código de guía
    if (guiaEdicion) {
      const idx = estado.envios.findIndex((item) => item.guia === guiaEdicion && item.estado === "Registrado");
      if (idx === -1) {
        if (errEl) errEl.textContent = "Solo se pueden editar envíos en estado 'Registrado'.";
        return;
      }
      estado.envios[idx] = {
        ...estado.envios[idx],
        ...datos,
        pesoFacturableKg: cot.pesoFacturableKg,
        totalColones: cot.totalColones,
        emisionesKg: cot.emisionesKg,
        historial: [...estado.envios[idx].historial, `Corregido (${hora})`]
      };
      guardarEstado();
      limpiarFormularioEnvio();
      refrescarTodo();
      notificarSistema(`Solicitud ${guiaEdicion} actualizada conservando su guía.`);
      return;
    }

    // Genera un nuevo código correlativo ENV-AAAA-NNNNN y agrega el envío al inicio de estado.envios
    const guia = generarCodigoGuia(estado);
    estado.envios.unshift({
      guia,
      ...datos,
      pesoFacturableKg: cot.pesoFacturableKg,
      totalColones: cot.totalColones,
      emisionesKg: cot.emisionesKg,
      estado: "Registrado",
      historial: [`Registrado (${hora})`]
    });

    // Persiste en localStorage, limpia el formulario, refresca tablas y notifica
    guardarEstado();
    limpiarFormularioEnvio();
    refrescarTodo();
    notificarSistema(`Envío ${guia} registrado por ${formatearMoneda(cot.totalColones)}.`);
  });

  // Cancela el modo de edición de envío
  document.getElementById("btn-cancelar-edicion")?.addEventListener("click", limpiarFormularioEnvio);

  // Carga una guía editable al pulsar "Editar" en la tabla de solicitudes
  document.getElementById("cuerpo-tabla-envios-m1")?.addEventListener("click", (e) => {
    const btn = e.target.closest(".btn-editar-envio");
    if (!btn) return;
    cargarEnvioEnFormulario(btn.dataset.guia);
  });

  // Abre el diálogo de impresión para la guía/vista
  document.getElementById("btn-imprimir-guia")?.addEventListener("click", () => window.print());

  // Alta y edición de clientes (M2)
  const formCliente = document.getElementById("form-cliente");
  formCliente?.addEventListener("submit", (e) => {
    e.preventDefault();
    if (document.documentElement.getAttribute("data-perfil") !== PERFILES.AGENTE) return;

    const errEl = document.getElementById("error-formulario-cliente");
    const modoEdicion = document.getElementById("cliente-modo-edicion").value;

    const datosCli = {
      identificacion: document.getElementById("cli-identificacion").value.trim(),
      nombre: document.getElementById("cli-nombre").value.trim(),
      telefono: document.getElementById("cli-telefono").value.trim(),
      correo: document.getElementById("cli-correo").value.trim(),
      direccion: document.getElementById("cli-direccion").value.trim(),
      provincia: document.getElementById("cli-provincia").value
    };

    const errores = validarDatosCliente(datosCli, estado.clientes, modoEdicion);
    if (errores.length > 0) {
      errEl.textContent = errores.join(" ");
      return;
    }

    if (modoEdicion) {
      const cli = estado.clientes.find((c) => c.identificacion === modoEdicion);
      if (cli) {
        Object.assign(cli, datosCli);
        propagarClienteAEnvios(estado.envios, cli);
      }
      notificarSistema(`Cliente ${datosCli.nombre} actualizado y propagado a sus envíos.`);
    } else {
      estado.clientes.push({
        ...datosCli,
        activo: true,
        fechaRegistro: new Date().toISOString().slice(0, 10)
      });
      notificarSistema(`Cliente ${datosCli.nombre} registrado.`);
    }

    guardarEstado();
    limpiarFormularioCliente();
    refrescarTodo();
  });

  // Cancela la edición de cliente
  document.getElementById("btn-cancelar-cliente")?.addEventListener("click", limpiarFormularioCliente);

  // Filtra en tiempo real la tabla de clientes conforme se escribe
  document.getElementById("buscar-cliente")?.addEventListener("input", (e) => {
    renderizarTablaClientes(estado, e.target.value, formatearMoneda);
  });

  // Delegación de eventos para acciones por fila en la tabla de clientes (Editar, Historial, Activar/Inactivo, Eliminar)
  document.getElementById("cuerpo-tabla-clientes")?.addEventListener("click", (e) => {
    const btn = e.target.closest("button");
    if (!btn) return;
    const id = btn.dataset.id;
    const cli = estado.clientes.find((c) => c.identificacion === id);
    if (!cli) return;

    if (btn.classList.contains("btn-editar-cliente")) {
      document.getElementById("cliente-modo-edicion").value = cli.identificacion;
      document.getElementById("cli-identificacion").value = cli.identificacion;
      document.getElementById("cli-nombre").value = cli.nombre;
      document.getElementById("cli-telefono").value = cli.telefono;
      document.getElementById("cli-correo").value = cli.correo;
      document.getElementById("cli-direccion").value = cli.direccion;
      document.getElementById("cli-provincia").value = cli.provincia;
      document.getElementById("leyenda-form-cliente").textContent = `Editando cliente ${cli.identificacion}`;
      document.getElementById("btn-guardar-cliente").textContent = "Guardar cambios";
      document.getElementById("btn-cancelar-cliente").hidden = false;
    } else if (btn.classList.contains("btn-historial-cliente")) {
      mostrarHistorialCliente(estado, id, formatearMoneda);
    } else if (btn.classList.contains("btn-toggle-activo-cliente")) {
      cli.activo = !cli.activo;
      guardarEstado();
      refrescarTodo();
      notificarSistema(`Cliente ${cli.nombre} marcado como ${cli.activo ? "Activo" : "Inactivo"}.`);
    } else if (btn.classList.contains("btn-eliminar-cliente")) {
      if (clienteTieneEnviosActivos(estado.envios, id)) {
        cli.activo = false;
        guardarEstado();
        refrescarTodo();
        notificarSistema("El cliente tiene envíos activos; no se eliminó y se marcó como Inactivo.");
        return;
      }
      estado.clientes = estado.clientes.filter((c) => c.identificacion !== id);
      guardarEstado();
      refrescarTodo();
      notificarSistema(`Cliente ${id} eliminado.`);
    }
  });

  // Avanza el estado de un paquete en bodega siguiendo FLUJO_ESTADOS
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
    }
  });

  // Consulta trazabilidad al escribir un código de guía
  document.getElementById("consulta-guia")?.addEventListener("input", (e) => mostrarTrazabilidad(e.target.value));

  // Consolida envíos pendientes asignándolos a ruta (Supervisor)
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
    if (consolidados > 0) {
      estado.rutasConsolidadas += 1;
      guardarEstado();
      refrescarTodo();
      notificarSistema(`Ruta consolidada con ${consolidados} envío(s).`);
    }
  });

  // Descarga un respaldo JSON del estado operativo actual
  document.getElementById("btn-exportar-json")?.addEventListener("click", () => {
    const blob = new Blob([JSON.stringify(estado, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "respaldo-ecoenvios.json";
    a.click();
    URL.revokeObjectURL(url);
  });

  // Restablece los datos de demostración eliminando la clave guardada en localStorage
  document.getElementById("btn-reiniciar-demo")?.addEventListener("click", () => {
    localStorage.removeItem(CLAVE_ESTADO);
    estado = datosBaseDemostracion();
    guardarEstado();
    refrescarTodo();
    notificarSistema("Datos de demostración restablecidos.");
  });

// [INSERCIÓN M6-M7]: Eventos de consulta, filtros, ordenamiento, paginación y cambio de estado con diálogo (M6)
  document.getElementById("btn-consultar-guia-m6")?.addEventListener("click", () => {
    const val = document.getElementById("consulta-guia")?.value || "";
    mostrarTrazabilidad(val);
  });

  [
    ["m6-filtro-texto", "texto"],
    ["m6-filtro-estado", "estado"],
    ["m6-filtro-sucursal", "sucursal"],
    ["m6-filtro-modalidad", "modalidad"],
    ["m6-filtro-desde", "desde"],
    ["m6-filtro-hasta", "hasta"]
  ].forEach(([idEl, clave]) => {
    const evento = idEl === "m6-filtro-texto" ? "input" : "change";
    document.getElementById(idEl)?.addEventListener(evento, (e) => {
      filtrosM6[clave] = e.target.value;
      filtrosM6.pagina = 1;
      renderizarTablaSeguimientoM6(estado, catalogo, filtrosM6);
    });
  });

  document.getElementById("m6-btn-limpiar-filtros")?.addEventListener("click", () => {
    filtrosM6.texto = "";
    filtrosM6.estado = "";
    filtrosM6.sucursal = "";
    filtrosM6.modalidad = "";
    filtrosM6.desde = "";
    filtrosM6.hasta = "";
    filtrosM6.pagina = 1;
    ["m6-filtro-texto", "m6-filtro-estado", "m6-filtro-sucursal", "m6-filtro-modalidad", "m6-filtro-desde", "m6-filtro-hasta"].forEach(
      (id) => {
        const el = document.getElementById(id);
        if (el) el.value = "";
      }
    );
    renderizarTablaSeguimientoM6(estado, catalogo, filtrosM6);
  });

  document.querySelectorAll(".m6-sort").forEach((btn) => {
    btn.addEventListener("click", () => {
      const campo = btn.dataset.sort;
      if (filtrosM6.campoOrden === campo) {
        filtrosM6.dirOrden *= -1;
      } else {
        filtrosM6.campoOrden = campo;
        filtrosM6.dirOrden = 1;
      }
      renderizarTablaSeguimientoM6(estado, catalogo, filtrosM6);
    });
  });

  document.getElementById("m6-tamano-pagina")?.addEventListener("change", (e) => {
    filtrosM6.tamano = Number(e.target.value) || 5;
    filtrosM6.pagina = 1;
    renderizarTablaSeguimientoM6(estado, catalogo, filtrosM6);
  });

  document.getElementById("m6-btn-prev")?.addEventListener("click", () => {
    if (filtrosM6.pagina > 1) {
      filtrosM6.pagina -= 1;
      renderizarTablaSeguimientoM6(estado, catalogo, filtrosM6);
    }
  });

  document.getElementById("m6-btn-next")?.addEventListener("click", () => {
    filtrosM6.pagina += 1;
    renderizarTablaSeguimientoM6(estado, catalogo, filtrosM6);
  });

  document.getElementById("cuerpo-tabla-seguimiento-m6")?.addEventListener("click", (e) => {
    const btnVer = e.target.closest(".btn-m6-ver");
    if (btnVer) {
      const inputGuia = document.getElementById("consulta-guia");
      if (inputGuia) inputGuia.value = btnVer.dataset.guia;
      mostrarTrazabilidad(btnVer.dataset.guia);
      document.getElementById("detalle-trazabilidad")?.scrollIntoView({ behavior: "smooth" });
      return;
    }

    const btnEstado = e.target.closest(".btn-m6-estado");
    if (btnEstado) {
      const envio = estado.envios.find((item) => item.guia === btnEstado.dataset.guia);
      const dlg = document.getElementById("dlg-cambio-estado");
      if (!envio || !dlg) return;

      guiaSeleccionadaModalM6 = envio.guia;
      document.getElementById("dlg-estado-guia").textContent = `${envio.guia} · Estado actual: ${envio.estado}`;
      const opciones = TRANSICIONES_VALIDAS[envio.estado] || [];
      document.getElementById("dlg-nuevo-estado").innerHTML = opciones
        .map((st) => `<option value="${st}">${st}</option>`)
        .join("");
      document.getElementById("dlg-nota-estado").value = "";
      document.getElementById("dlg-error-estado").textContent = opciones.length
        ? ""
        : "Este envío no admite más transiciones.";
      dlg.showModal();
    }
  });

  document.getElementById("btn-confirmar-cambio-estado")?.addEventListener("click", () => {
    const envio = estado.envios.find((item) => item.guia === guiaSeleccionadaModalM6);
    const dlg = document.getElementById("dlg-cambio-estado");
    const errEl = document.getElementById("dlg-error-estado");
    if (!envio || !dlg) return;

    const nuevoEstado = document.getElementById("dlg-nuevo-estado").value;
    const nota = document.getElementById("dlg-nota-estado").value.trim();

    if (!puedeTransicionarEstado(envio.estado, nuevoEstado)) {
      errEl.textContent = "Transición no permitida según las reglas del flujo.";
      return;
    }
    if (nuevoEstado === "Devuelto" && !nota) {
      errEl.textContent = "Debe indicar un motivo u observación para marcar como Devuelto.";
      return;
    }

    const hora = new Date().toLocaleTimeString("es-CR", { hour: "2-digit", minute: "2-digit" });
    envio.estado = nuevoEstado;
    if (nuevoEstado === "En bodega" && !envio.fechaIngreso) {
      envio.fechaIngreso = new Date().toISOString().slice(0, 10);
    }
    envio.historial.push(`${nuevoEstado} (${hora})${nota ? " - " + nota : ""}`);

    guardarEstado();
    dlg.close();
    refrescarTodo();
    notificarSistema(`Guía ${envio.guia} actualizada a '${nuevoEstado}'.`);
  });

  document.getElementById("btn-cerrar-dlg-estado")?.addEventListener("click", () => {
    document.getElementById("dlg-cambio-estado")?.close();
  });


// [INSERCIÓN M8 · RF-51]: Aplica filtros de fecha inicial, fecha final y sucursal al panel de métricas
  document.getElementById("btn-aplicar-filtros-metricas")?.addEventListener("click", () => {
    filtrosMetricasM8.fechaInicio = document.getElementById("metrica-fecha-inicio")?.value || "";
    filtrosMetricasM8.fechaFin = document.getElementById("metrica-fecha-fin")?.value || "";
    filtrosMetricasM8.sucursal = document.getElementById("metrica-sucursal")?.value || "todas";
    renderizarPanelMetricasM8(estado.envios, catalogo, filtrosMetricasM8, formatearMoneda);
    notificarSistema("Filtros del panel de métricas aplicados.");
  });

  // [INSERCIÓN M9 · RF-54]: Aplica y persiste la preferencia de tema (claro, oscuro o automático)
  document.querySelectorAll('input[name="tema"]').forEach((radio) => {
    radio.addEventListener("change", (e) => {
      aplicarTemaM9(e.target.value);
      notificarSistema(`Preferencia de tema guardada: ${e.target.value}.`);
    });
  });

  // [INSERCIÓN M9 · RF-55]: Exporta la operación completa a un archivo JSON descargable
  document.getElementById("btn-exportar-json")?.addEventListener("click", () => {
    exportarOperacionJSON(estado, "respaldo-ecoenvios.json");
    actualizarEspacioStorageM9();
    notificarSistema("Respaldo JSON descargado.");
  });

  // [INSERCIÓN M9 · RF-56]: Importa y valida un archivo JSON reemplazando los datos actuales
  document.getElementById("input-importar-json")?.addEventListener("change", async (e) => {
    const archivo = e.target.files?.[0];
    const avisoImp = document.getElementById("aviso-importacion");
    try {
      const importado = await importarOperacionJSON(archivo, VERSION_ESQUEMA);
      estado = importado;
      guardarEstado();
      refrescarTodo();
      if (avisoImp) {
        avisoImp.textContent = `Respaldo importado (${estado.envios.length} envíos cargados). Los datos anteriores fueron reemplazados.`;
      }
      notificarSistema("Respaldo JSON importado correctamente.");
    } catch (err) {
      if (avisoImp) avisoImp.textContent = `Error al importar: ${err.message}`;
      notificarSistema(`Error al importar JSON: ${err.message}`);
    } finally {
      e.target.value = "";
    }
  });

  // [INSERCIÓN M9 · RF-58]: Carga el conjunto de demostración realista (>= 40 envíos, >= 15 clientes, >= 5 rutas)
  document.getElementById("btn-reiniciar-demo")?.addEventListener("click", () => {
    pendienteConfirmacionReinicio = false;
    estado = crearConjuntoDemostracion(VERSION_ESQUEMA);
    guardarEstado();
    refrescarTodo();
    notificarSistema("Datos de demostración cargados (42 envíos, 15 clientes, 6 rutas).");
  });

  // [INSERCIÓN M9 · RF-57]: Reinicia a estado inicial vacío exigiendo doble confirmación en dos pasos
  document.getElementById("btn-reiniciar-total")?.addEventListener("click", (e) => {
    const btn = e.currentTarget;
    if (!pendienteConfirmacionReinicio) {
      pendienteConfirmacionReinicio = true;
      btn.textContent = "Confirmar reinicio total (2.º clic)";
      notificarSistema("Atención (paso 1 de 2): pulse nuevamente «Confirmar reinicio total» para borrar todos los datos.");
      return;
    }

    pendienteConfirmacionReinicio = false;
    btn.textContent = "Reiniciar a estado inicial";
    estado = {
      version: VERSION_ESQUEMA,
      consecutivoGuia: 0,
      consecutivoRuta: 0,
      rutasConsolidadas: 0,
      clientes: [],
      envios: [],
      rutas: []
    };
    guardarEstado();
    refrescarTodo();
    notificarSistema("Aplicación reiniciada a su estado inicial.");
  });

}

// Restaura el tema guardado previamente si existe
const temaGuardado = localStorage.getItem(CLAVE_TEMA);
if (temaGuardado) document.documentElement.setAttribute("data-tema", temaGuardado);

// Aplica el perfil guardado o el agente por defecto, renderiza vistas, enlaza eventos y carga el catálogo
aplicarPerfil(localStorage.getItem(CLAVE_PERFIL) || PERFILES.AGENTE);
refrescarTodo();
inicializarEventos();
iniciarCatalogo();
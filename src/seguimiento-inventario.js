// [INSERCIÓN M6-M7]: Módulo separado para Seguimiento y Trazabilidad (M6: RF-34 a RF-41) e Inventario del Centro de Distribución (M7: RF-42 a RF-46)

// Mapa de transiciones permitidas según reglas de negocio del ciclo de vida del envío (M6: RF-36)
export const TRANSICIONES_VALIDAS = Object.freeze({
  "Registrado": ["En bodega", "Devuelto"],
  "En bodega": ["Asignado a ruta", "Devuelto"],
  "Asignado a ruta": ["En ruta", "En bodega"],
  "En ruta": ["Entregado", "Devuelto"],
  "Entregado": [],
  "Devuelto": []
});

// Umbrales institucionales por defecto si no vienen explícitos en datos/datos.json (M7: RF-43 / RF-44)
const UMBRAL_OCUPACION_DEFAULT = 80;
const PLAZO_MAXIMO_BODEGA_DIAS_DEFAULT = 5;

// Escapa caracteres HTML para evitar inyección al renderizar datos ingresados por el usuario
function escaparHtml(texto) {
  return String(texto ?? "").replace(
    /[&<>"']/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])
  );
}

// Verifica si una transición de estado actual -> estado nuevo es válida
export function puedeTransicionarEstado(estadoActual, estadoNuevo) {
  return (TRANSICIONES_VALIDAS[estadoActual] || []).includes(estadoNuevo);
}

// Obtiene o infiere la fecha ISO (YYYY-MM-DD) de registro o ingreso a bodega para calcular antigüedad (M7: RF-44)
export function obtenerFechaIngresoISO(envio) {
  if (envio.fechaIngreso) return envio.fechaIngreso;
  if (envio.fechaRegistro) return envio.fechaRegistro;
  // Si el envío fue creado antes de agregar fechaIngreso, busca si alguna entrada de historial trae fecha ISO
  if (Array.isArray(envio.historial)) {
    for (let i = envio.historial.length - 1; i >= 0; i -= 1) {
      const h = envio.historial[i];
      if (h && typeof h === "object" && h.fecha) {
        return String(h.fecha).slice(0, 10);
      }
    }
  }
  return new Date().toISOString().slice(0, 10);
}

// Calcula los días transcurridos desde una fecha ISO hasta hoy (M7: RF-44)
export function calcularDiasDesde(fechaISO) {
  if (!fechaISO) return 0;
  const inicio = new Date(`${String(fechaISO).slice(0, 10)}T00:00:00`);
  if (Number.isNaN(inicio.getTime())) return 0;
  const hoy = new Date();
  hoy.setHours(0, 0, 0, 0);
  const diffMs = hoy.getTime() - inicio.getTime();
  return Math.max(0, Math.floor(diffMs / 86400000));
}

// Formatea fecha ISO a formato legible en español de Costa Rica
export function formatearFechaCorta(fechaISO) {
  if (!fechaISO) return "—";
  const f = new Date(`${String(fechaISO).slice(0, 10)}T00:00:00`);
  return Number.isNaN(f.getTime()) ? String(fechaISO) : f.toLocaleDateString("es-CR");
}

// Normaliza tanto entradas antiguas de historial en string ("Registrado (08:15)") como objetos enriquecidos { estado, fecha, nota }
function normalizarEntradaHistorial(item) {
  if (item && typeof item === "object") {
    const fechaTexto = item.fecha
      ? new Date(item.fecha).toLocaleString("es-CR")
      : "";
    return {
      estado: item.estado || "Movimiento",
      detalle: [fechaTexto, item.nota].filter(Boolean).join(" · ")
    };
  }
  return {
    estado: String(item ?? ""),
    detalle: ""
  };
}

// Renderiza la ficha completa de trazabilidad y línea de tiempo de una guía (M6: RF-34 / RF-35)
export function renderizarFichaTrazabilidad(envio, catalogo) {
  const fichaEl = document.getElementById("ficha-trazabilidad");
  if (!fichaEl) return;

  if (!envio) {
    fichaEl.innerHTML = `<p class="aviso-mensaje">Ingrese o seleccione una guía para consultar su ficha y línea de tiempo.</p>`;
    return;
  }

  const nombreModalidad =
    catalogo?.modalidades?.find((m) => m.id === envio.modalidad)?.nombre || envio.modalidad;
  const fechaReg = formatearFechaCorta(envio.fechaRegistro || obtenerFechaIngresoISO(envio));
  const fechaIng = formatearFechaCorta(obtenerFechaIngresoISO(envio));
  const peso = envio.pesoFacturableKg ?? envio.pesoRealKg ?? 0;

  const eventosHtml = (envio.historial || [])
    .map((h) => {
      const norm = normalizarEntradaHistorial(h);
      return `
        <div class="m6-evento">
          <strong>${escaparHtml(norm.estado)}</strong>
          ${norm.detalle ? `<small>${escaparHtml(norm.detalle)}</small>` : ""}
        </div>`;
    })
    .join("");

  fichaEl.innerHTML = `
    <h4 class="subseccion-titulo">${escaparHtml(envio.guia)} · ${escaparHtml(envio.destinatarioNombre || envio.nombreRemitente || envio.identificacion)}</h4>
    <div class="m6-ficha-grid">
      <div class="m6-dato"><small>Estado actual</small><strong>${escaparHtml(envio.estado)}</strong></div>
      <div class="m6-dato"><small>Origen</small><strong>${escaparHtml(envio.origen)}</strong></div>
      <div class="m6-dato"><small>Destino</small><strong>${escaparHtml(envio.destino)}</strong></div>
      <div class="m6-dato"><small>Modalidad</small><strong>${escaparHtml(nombreModalidad)}</strong></div>
      <div class="m6-dato"><small>Contenido</small><strong>${escaparHtml(envio.contenido)}</strong></div>
      <div class="m6-dato"><small>Peso facturable</small><strong>${escaparHtml(peso)} kg</strong></div>
      <div class="m6-dato"><small>Fecha registro</small><strong>${escaparHtml(fechaReg)}</strong></div>
      <div class="m6-dato"><small>Ingreso / ref.</small><strong>${escaparHtml(fechaIng)}</strong></div>
    </div>
    <h4 class="subseccion-titulo">Línea de tiempo de estados</h4>
    <div class="m6-timeline">${eventosHtml}</div>
  `;
}

// Filtra y ordena todos los envíos según los controles combinables de M6 (RF-38 / RF-39)
export function filtrarYOrdenarEnviosM6(envios, filtrosM6) {
  const texto = (filtrosM6.texto || "").trim().toLowerCase();
  const estado = filtrosM6.estado || "";
  const sucursal = filtrosM6.sucursal || "";
  const modalidad = filtrosM6.modalidad || "";
  const desde = filtrosM6.desde || "";
  const hasta = filtrosM6.hasta || "";
  const campoOrden = filtrosM6.campoOrden || "guia";
  const dirOrden = filtrosM6.dirOrden || -1;

  return envios
    .filter((e) => {
      const fechaRef = obtenerFechaIngresoISO(e);
      const coincideTexto =
        !texto ||
        [e.guia, e.destinatarioNombre, e.nombreRemitente, e.identificacion]
          .filter(Boolean)
          .join(" ")
          .toLowerCase()
          .includes(texto);
      const coincideEstado = !estado || e.estado === estado;
      const coincideSucursal = !sucursal || e.origen === sucursal || e.destino === sucursal;
      const coincideModalidad = !modalidad || e.modalidad === modalidad;
      const coincideDesde = !desde || fechaRef >= desde;
      const coincideHasta = !hasta || fechaRef <= hasta;

      return (
        coincideTexto &&
        coincideEstado &&
        coincideSucursal &&
        coincideModalidad &&
        coincideDesde &&
        coincideHasta
      );
    })
    .sort((a, b) => {
      const valA = campoOrden === "fechaRegistro" ? obtenerFechaIngresoISO(a) : (a[campoOrden] ?? "");
      const valB = campoOrden === "fechaRegistro" ? obtenerFechaIngresoISO(b) : (b[campoOrden] ?? "");
      return String(valA).localeCompare(String(valB), "es", { numeric: true }) * dirOrden;
    });
}

// Renderiza la tabla paginada de seguimiento con filtros, ordenamiento y botones Estado / Ver (M6: RF-37 a RF-40)
export function renderizarTablaSeguimientoM6(estado, catalogo, filtrosM6) {
  const tbody = document.getElementById("cuerpo-tabla-seguimiento-m6");
  if (!tbody) return;

  const filtrados = filtrarYOrdenarEnviosM6(estado.envios, filtrosM6);
  const tamano = Number(filtrosM6.tamano) || 5;
  const totalPaginas = Math.max(1, Math.ceil(filtrados.length / tamano));
  filtrosM6.pagina = Math.min(Math.max(1, filtrosM6.pagina || 1), totalPaginas);

  const conteoEl = document.getElementById("m6-conteo-resultados");
  const paginaEl = document.getElementById("m6-info-pagina");
  const btnPrev = document.getElementById("m6-btn-prev");
  const btnNext = document.getElementById("m6-btn-next");

  if (conteoEl) conteoEl.textContent = `${filtrados.length} resultado(s)`;
  if (paginaEl) paginaEl.textContent = `Página ${filtrosM6.pagina} de ${totalPaginas}`;
  if (btnPrev) btnPrev.disabled = filtrosM6.pagina <= 1;
  if (btnNext) btnNext.disabled = filtrosM6.pagina >= totalPaginas;

  const inicio = (filtrosM6.pagina - 1) * tamano;
  const paginaActual = filtrados.slice(inicio, inicio + tamano);

  tbody.innerHTML =
    paginaActual
      .map((e) => {
        const destinatario = e.destinatarioNombre || e.nombreRemitente || e.identificacion;
        const fecha = formatearFechaCorta(e.fechaRegistro || obtenerFechaIngresoISO(e));
        const tieneSiguientes = (TRANSICIONES_VALIDAS[e.estado] || []).length > 0;

        return `
          <tr>
            <td><strong>${escaparHtml(e.guia)}</strong></td>
            <td>${escaparHtml(destinatario)}</td>
            <td>${escaparHtml(e.origen)} → ${escaparHtml(e.destino)}</td>
            <td>${escaparHtml(e.modalidad)}</td>
            <td><span class="m6-badge-estado">${escaparHtml(e.estado)}</span></td>
            <td>${escaparHtml(fecha)}</td>
            <td>
              <div class="barra-acciones">
                <button type="button" class="btn-secundario btn-compacto btn-m6-ver" data-guia="${escaparHtml(e.guia)}">Ver</button>
                <button type="button" class="btn-secundario btn-compacto btn-m6-estado" data-guia="${escaparHtml(e.guia)}" ${tieneSiguientes ? "" : "disabled"}>Estado</button>
              </div>
            </td>
          </tr>`;
      })
      .join("") ||
    `<tr><td colspan="7">No hay envíos que coincidan con los filtros seleccionados.</td></tr>`;
}

// Renderiza un gráfico de barras horizontal puro en HTML/CSS (M7: RF-45)
function renderizarBarrasDistribucion(contenedorId, items, obtenerClave) {
  const el = document.getElementById(contenedorId);
  if (!el) return;

  const conteos = items.reduce((acc, item) => {
    const clave = obtenerClave(item) || "Sin especificar";
    acc[clave] = (acc[clave] || 0) + 1;
    return acc;
  }, {});

  const maximo = Math.max(1, ...Object.values(conteos));
  const entradas = Object.entries(conteos);

  el.innerHTML =
    entradas
      .map(
        ([etiqueta, valor]) => `
        <div class="m7-barra-fila">
          <span>${escaparHtml(etiqueta)}</span>
          <div class="grafico-barras__pista">
            <div class="grafico-barras__relleno" style="width: ${Math.round((valor / maximo) * 100)}%;"></div>
          </div>
          <strong>${valor}</strong>
        </div>`
      )
      .join("") || `<p class="aviso-mensaje">Sin paquetes en bodega para graficar.</p>`;
}

// Renderiza indicadores, alertas por ocupación, tarjetas de sucursal, tabla de antigüedad/retención y distribuciones (M7: RF-42 a RF-46)
export function renderizarInventarioCompletoM7(estado, catalogo) {
  const enBodega = estado.envios.filter((e) => e.estado === "En bodega");
  const umbralOcupacion = Number(catalogo?.umbralOcupacion) || UMBRAL_OCUPACION_DEFAULT;
  const plazoMaxDias = Number(catalogo?.plazoMaximoBodegaDias) || PLAZO_MAXIMO_BODEGA_DIAS_DEFAULT;

  const retenidos = enBodega.filter((e) => calcularDiasDesde(obtenerFechaIngresoISO(e)) > plazoMaxDias);
  const sucursales = catalogo?.sucursales || [];
  const alertas = [];

  // Tarjetas de ocupación por sucursal usando capacidadBodegaKg de datos/datos.json
  const tarjetasHtml = sucursales
    .map((s) => {
      const paquetesSucursal = enBodega.filter((e) => e.origen === s.codigo);
      const kgAcumulados = paquetesSucursal.reduce(
        (acc, e) => acc + (Number(e.pesoFacturableKg ?? e.pesoRealKg) || 0),
        0
      );
      const capacidadKg = Number(s.capacidadBodegaKg) || 1000;
      const pct = Math.round((kgAcumulados / capacidadKg) * 100);

      if (pct >= umbralOcupacion) {
        alertas.push({ sucursal: s, pct, cantidad: paquetesSucursal.length });
      }

      return `
        <article class="m7-sucursal-card">
          <h4 class="subseccion-titulo">${escaparHtml(s.nombre)} (${escaparHtml(s.codigo)})</h4>
          <p class="aviso-mensaje">${paquetesSucursal.length} paquete(s) · ${kgAcumulados.toFixed(1)} kg de ${capacidadKg} kg</p>
          <div class="grafico-barras__pista" role="progressbar" aria-valuenow="${Math.min(100, pct)}" aria-valuemin="0" aria-valuemax="100">
            <div class="grafico-barras__relleno ${pct >= umbralOcupacion ? "m7-barra--alerta" : ""}" style="width: ${Math.min(100, pct)}%;"></div>
          </div>
          <small>Ocupación: <strong>${pct}%</strong></small>
        </article>`;
    })
    .join("");

  // Actualiza indicadores superiores de M7
  const kpiTotal = document.getElementById("m7-kpi-total");
  const kpiBodega = document.getElementById("m7-kpi-bodega");
  const kpiRetenidos = document.getElementById("m7-kpi-retenidos");
  const kpiAlertas = document.getElementById("m7-kpi-alertas");
  if (kpiTotal) kpiTotal.textContent = String(estado.envios.length);
  if (kpiBodega) kpiBodega.textContent = String(enBodega.length);
  if (kpiRetenidos) kpiRetenidos.textContent = String(retenidos.length);
  if (kpiAlertas) kpiAlertas.textContent = String(alertas.length);

  // Alertas de ocupación por sucursal
  const alertasEl = document.getElementById("m7-alertas-ocupacion");
  if (alertasEl) {
    alertasEl.innerHTML =
      alertas
        .map(
          (a) =>
            `<p class="mensaje-error"><strong>Alerta de ocupación (${escaparHtml(a.sucursal.nombre)}):</strong> ${a.pct}% utilizado (${a.cantidad} paquetes). Umbral: ${umbralOcupacion}%.</p>`
        )
        .join("") ||
      `<p class="aviso-mensaje">Todas las sucursales operan bajo el umbral de ocupación (${umbralOcupacion}%).</p>`;
  }

  // Tarjetas por sucursal
  const sucursalesEl = document.getElementById("m7-tarjetas-sucursales");
  if (sucursalesEl) {
    sucursalesEl.innerHTML = tarjetasHtml;
  }

  // Tabla de paquetes en bodega ordenados por antigüedad (más antiguos primero)
  const tbodyBodega = document.getElementById("cuerpo-tabla-bodega-antiguedad");
  if (tbodyBodega) {
    const ordenadosAntiguedad = [...enBodega].sort((a, b) =>
      obtenerFechaIngresoISO(a).localeCompare(obtenerFechaIngresoISO(b))
    );

    tbodyBodega.innerHTML =
      ordenadosAntiguedad
        .map((e) => {
          const fechaIng = obtenerFechaIngresoISO(e);
          const dias = calcularDiasDesde(fechaIng);
          const esRetenido = dias > plazoMaxDias;
          const esFrio = e.contenido === "cadena-frio";

          return `
            <tr>
              <td><strong>${escaparHtml(e.guia)}</strong></td>
              <td>${escaparHtml(e.origen)}</td>
              <td>${escaparHtml(e.contenido)}${esFrio ? " (Frío)" : ""}</td>
              <td>${escaparHtml(formatearFechaCorta(fechaIng))}</td>
              <td>${dias} d</td>
              <td>${esRetenido ? "<strong>Retenido (> " + plazoMaxDias + " d)</strong>" : "En plazo"}</td>
            </tr>`;
        })
        .join("") ||
      `<tr><td colspan="6">No hay paquetes almacenados en bodega actualmente.</td></tr>`;
  }

  // Gráficos de barras puros por tipo de contenido y por sucursal de destino
  renderizarBarrasDistribucion("m7-grafico-contenido", enBodega, (e) => e.contenido);
  renderizarBarrasDistribucion("m7-grafico-destino", enBodega, (e) => e.destino);
}
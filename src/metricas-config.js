// [M8 & M9]: Módulo de métricas ambientales/operativas y configuración/respaldo/restauración
const CLAVE_TEMA_M9 = "ecoenvios_rbac_tema_v1";
const LIMITE_STORAGE_APROX_BYTES = 5 * 1024 * 1024; // ~5 MB de referencia en navegador
const UMBRAL_ADVERTENCIA_STORAGE_PCT = 80;

// Escapa caracteres HTML para evitar inyección en vistas dinámicas
function esc(valor) {
  return String(valor ?? "").replace(
    /[&<>"']/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])
  );
}

// Filtra envíos por rango de fechas y sucursal de origen (M8 · RF-51)
export function filtrarEnviosParaMetricas(envios, filtros = {}) {
  const desde = filtros.fechaInicio || "";
  const hasta = filtros.fechaFin || "";
  const sucursal = filtros.sucursal || "todas";

  return (envios || []).filter((e) => {
    const fecha = String(e.fechaIngreso || e.fechaRegistro || "").slice(0, 10);
    const okSucursal = sucursal === "todas" || !sucursal || e.origen === sucursal;
    const okDesde = !desde || !fecha || fecha >= desde;
    const okHasta = !hasta || !fecha || fecha <= hasta;
    return okSucursal && okDesde && okHasta;
  });
}

// Calcula todos los indicadores operativos, ambientales y ranking usando filter, map y reduce (M8 · RF-47 a RF-49, RF-53)
export function calcularMetricasSostenibilidad(envios, catalogo, filtros, formatearMoneda) {
  const filtrados = filtrarEnviosParaMetricas(envios, filtros);
  const totalEnvios = filtrados.length;

  // RF-47: cantidad por estado mediante reduce
  const porEstado = filtrados.reduce((acc, e) => {
    const st = e.estado || "Sin estado";
    acc[st] = (acc[st] || 0) + 1;
    return acc;
  }, {});

  // RF-47: peso total movilizado mediante map + reduce
  const pesoTotalKg = Number(
    filtrados
      .map((e) => Number(e.pesoFacturableKg ?? e.pesoRealKg ?? e.pesoKg) || 0)
      .reduce((acc, kg) => acc + kg, 0)
      .toFixed(2)
  );

  // RF-47: monto total facturado y tarifa promedio mediante map + reduce
  const montoFacturado = filtrados
    .map((e) => Number(e.totalColones ?? e.tarifa) || 0)
    .reduce((acc, m) => acc + m, 0);

  const tarifaPromedio = totalEnvios > 0 ? Math.round(montoFacturado / totalEnvios) : 0;

  // Identifica modalidades de baja emisión según catálogo o criterio eco
  const esBajaEmision = (envio) => {
    const modCat = catalogo?.modalidades?.find((m) => m.id === envio.modalidad);
    if (modCat && typeof modCat.eco === "boolean") return modCat.eco;
    return envio.modalidad !== "camion-hibrido";
  };

  // RF-48: emisiones totales estimadas mediante map + reduce
  const emisionesTotalesKg = Number(
    filtrados
      .map((e) => Number(e.emisionesKg) || 0)
      .reduce((acc, em) => acc + em, 0)
      .toFixed(3)
  );

  // RF-48: envíos en modalidad de baja emisión y porcentaje
  const enviosLimpios = filtrados.filter(esBajaEmision);
  const porcentajeBajaEmision =
    totalEnvios > 0 ? Math.round((enviosLimpios.length / totalEnvios) * 100) : 0;

  // RF-48: emisiones evitadas por modalidad limpia frente al factor de emisión más alto del catálogo
  const factorAlto = Math.max(
    0.135,
    ...(catalogo?.modalidades || []).map((m) => Number(m.factorEmisionKgPorKm) || 0)
  );

  const emisionesEvitadasLimpiaKg = Number(
    enviosLimpios
      .map((e) => {
        const dist = Number(e.distanciaKm) || 15;
        const actual = Number(e.emisionesKg) || 0;
        return Math.max(0, dist * factorAlto - actual);
      })
      .reduce((acc, ahorro) => acc + ahorro, 0)
      .toFixed(3)
  );

  // RF-48: emisiones evitadas por consolidación (estimación sobre envíos limpios consolidados)
  const emisionesEvitadasConsolidacionKg = Number(
    (emisionesEvitadasLimpiaKg * 0.4).toFixed(3)
  );

  // Agrupaciones para gráficos HTML/CSS puros (RF-50)
  const porSucursal = filtrados.reduce((acc, e) => {
    const cod = e.origen || "S/S";
    acc[cod] = (acc[cod] || 0) + 1;
    return acc;
  }, {});

  const porModalidad = filtrados.reduce((acc, e) => {
    const mod = e.modalidad || "bicicleta-carga";
    acc[mod] = (acc[mod] || 0) + 1;
    return acc;
  }, {});

  // RF-53: Ranking de las 3 sucursales con mejor desempeño ambiental (menor promedio de emisiones por envío)
  const rankingSucursales = (catalogo?.sucursales || [])
    .map((suc) => {
      const enviosSuc = filtrados.filter((e) => e.origen === suc.codigo);
      const cantidad = enviosSuc.length;
      const sumaEmisiones = enviosSuc
        .map((e) => Number(e.emisionesKg) || 0)
        .reduce((acc, v) => acc + v, 0);
      const promedioEmisiones =
        cantidad > 0 ? Number((sumaEmisiones / cantidad).toFixed(3)) : Number.POSITIVE_INFINITY;
      const ecoCount = enviosSuc.filter(esBajaEmision).length;
      const pctEco = cantidad > 0 ? Math.round((ecoCount / cantidad) * 100) : 0;

      return {
        codigo: suc.codigo,
        nombre: suc.nombre,
        cantidad,
        promedioEmisiones,
        pctEco
      };
    })
    .filter((item) => item.cantidad > 0)
    .sort((a, b) => a.promedioEmisiones - b.promedioEmisiones)
    .slice(0, 3);

  return {
    totalEnvios,
    textoEstados:
      Object.entries(porEstado)
        .map(([k, v]) => `${k}: ${v}`)
        .join(" · ") || "—",
    pesoTotalKg,
    montoFacturadoFormateado: formatearMoneda(montoFacturado),
    tarifaPromedioFormateada: formatearMoneda(tarifaPromedio),
    emisionesTotalesKg,
    emisionesEvitadasConsolidacionKg,
    emisionesEvitadasLimpiaKg,
    porcentajeBajaEmision,
    porSucursal,
    porModalidad,
    rankingSucursales
  };
}

// Renderiza indicadores, gráficos HTML/CSS puros y tabla de ranking en el DOM (M8 · RF-47 a RF-53)
export function renderizarPanelMetricasM8(envios, catalogo, filtros, formatearMoneda) {
  if (!document.getElementById("metricas")) return;

  const m = calcularMetricasSostenibilidad(envios, catalogo, filtros, formatearMoneda);
  const ponerTexto = (id, txt) => {
    const el = document.getElementById(id);
    if (el) el.textContent = txt;
  };

  ponerTexto("ind-total-envios", String(m.totalEnvios));
  ponerTexto("ind-envios-estado", m.textoEstados);
  ponerTexto("ind-peso-total", `${m.pesoTotalKg} kg`);
  ponerTexto("ind-monto-facturado", m.montoFacturadoFormateado);
  ponerTexto("ind-tarifa-promedio", m.tarifaPromedioFormateada);
  ponerTexto("ind-emisiones-totales", `${m.emisionesTotalesKg} kg CO₂e`);
  ponerTexto("ind-emisiones-evitadas-consolidacion", `${m.emisionesEvitadasConsolidacionKg} kg CO₂e`);
  ponerTexto("ind-emisiones-evitadas-limpia", `${m.emisionesEvitadasLimpiaKg} kg CO₂e`);
  ponerTexto("ind-porcentaje-baja-emision", `${m.porcentajeBajaEmision} %`);

  // Gráfico de barras por sucursal de origen (HTML + CSS puros)
  const grafSuc = document.getElementById("grafico-envios-sucursal");
  if (grafSuc) {
    const entradas = Object.entries(m.porSucursal);
    const maxVal = Math.max(1, ...entradas.map(([, n]) => n));
    grafSuc.innerHTML =
      entradas
        .map(([cod, n]) => {
          const pct = Math.max(6, Math.round((n / maxVal) * 100));
          return `<div title="${esc(cod)}: ${n}" style="flex: 1; height: ${pct}%;"></div>`;
        })
        .join("") || `<p class="aviso-mensaje">Sin envíos para el filtro seleccionado.</p>`;
  }

  // Barra apilada y leyenda por modalidad (HTML + CSS puros)
  const grafMod = document.getElementById("grafico-modalidades");
  const leyMod = document.getElementById("leyenda-modalidades");
  const colores = {
    "bicicleta-carga": "#2e7d32",
    "furgoneta-electrica": "#66bb6a",
    "camion-hibrido": "#ffa726"
  };

  if (grafMod && leyMod) {
    const entradasMod = Object.entries(m.porModalidad);
    if (m.totalEnvios === 0 || entradasMod.length === 0) {
      grafMod.innerHTML = "";
      leyMod.innerHTML = `<li>Sin datos en el filtro actual.</li>`;
    } else {
      grafMod.innerHTML = entradasMod
        .map(([modId, n]) => {
          const pct = ((n / m.totalEnvios) * 100).toFixed(1);
          const color = colores[modId] || "#42dc8c";
          return `<div title="${esc(modId)}: ${n} (${pct}%)" style="width: ${pct}%; background: ${color};"></div>`;
        })
        .join("");

      leyMod.innerHTML = entradasMod
        .map(([modId, n]) => {
          const nombre = catalogo?.modalidades?.find((item) => item.id === modId)?.nombre || modId;
          const color = colores[modId] || "#42dc8c";
          return `<li style="color: ${color};"><span>${esc(nombre)}: ${n}</span></li>`;
        })
        .join("");
    }
  }

  // Tabla de ranking de las 3 mejores sucursales
  const tbodyRanking = document.getElementById("cuerpo-tabla-ranking");
  if (tbodyRanking) {
    tbodyRanking.innerHTML =
      m.rankingSucursales
        .map(
          (item, i) => `
          <tr>
            <td><strong>#${i + 1}</strong></td>
            <td>${esc(item.nombre)} (${esc(item.codigo)})</td>
            <td>${item.promedioEmisiones} kg CO₂e</td>
            <td>${item.pctEco} %</td>
          </tr>`
        )
        .join("") || `<tr><td colspan="4">Sin datos suficientes para ranking.</td></tr>`;
  }
}

// Aplica tema claro, oscuro o automático persistente entre sesiones (M9 · RF-54)
export function aplicarTemaM9(preferencia) {
  const modo = ["claro", "oscuro", "automatico"].includes(preferencia) ? preferencia : "automatico";
  localStorage.setItem(CLAVE_TEMA_M9, modo);

  const efectivo =
    modo === "automatico"
      ? window.matchMedia?.("(prefers-color-scheme: dark)")?.matches
        ? "oscuro"
        : "claro"
      : modo;

  document.documentElement.setAttribute("data-tema", efectivo);
  const radio = document.querySelector(`input[name="tema"][value="${modo}"]`);
  if (radio) radio.checked = true;
}

// Exporta el estado completo de la operación a un JSON descargable (M9 · RF-55)
export function exportarOperacionJSON(estadoActual, nombreArchivo = "ecoenvios-respaldo.json") {
  const blob = new Blob([JSON.stringify(estadoActual, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const enlace = document.createElement("a");
  enlace.href = url;
  enlace.download = nombreArchivo;
  enlace.click();
  URL.revokeObjectURL(url);
}

// Importa y valida un archivo JSON de respaldo (M9 · RF-56)
export function importarOperacionJSON(archivo, versionEsquema) {
  return new Promise((resolve, reject) => {
    if (!archivo) {
      reject(new Error("No se seleccionó ningún archivo JSON."));
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result || ""));
        if (!parsed || typeof parsed !== "object" || !Array.isArray(parsed.envios)) {
          reject(new Error("Estructura inválida: falta el arreglo 'envios'."));
          return;
        }
        resolve({
          ...parsed,
          version: parsed.version ?? versionEsquema,
          clientes: Array.isArray(parsed.clientes) ? parsed.clientes : [],
          rutas: Array.isArray(parsed.rutas) ? parsed.rutas : []
        });
      } catch {
        reject(new Error("El archivo no contiene un JSON válido."));
      }
    };
    reader.onerror = () => reject(new Error("No fue posible leer el archivo."));
    reader.readAsText(archivo, "utf-8");
  });
}

// Calcula y muestra el espacio ocupado en localStorage y advierte si se acerca al límite (M9 · RF-59)
export function actualizarEspacioStorageM9() {
  const aviso = document.getElementById("aviso-espacio");
  const relleno = document.getElementById("barra-ocupacion-relleno");
  if (!aviso) return;

  let bytes = 0;
  for (let i = 0; i < localStorage.length; i += 1) {
    const k = localStorage.key(i);
    if (!k) continue;
    const v = localStorage.getItem(k) || "";
    bytes += (k.length + v.length) * 2;
  }

  const kb = (bytes / 1024).toFixed(2);
  const pct = Math.min(100, Math.round((bytes / LIMITE_STORAGE_APROX_BYTES) * 100));
  const alertaLimite =
    pct >= UMBRAL_ADVERTENCIA_STORAGE_PCT
      ? " ⚠ Advertencia: espacio cercano al límite aproximado de localStorage."
      : "";

  aviso.textContent = `Espacio ocupado en localStorage: ${kb} KB (${pct}% de ~5 MB estimados).${alertaLimite}`;
  if (relleno) {
    relleno.style.width = `${Math.max(2, pct)}%`;
  }
}
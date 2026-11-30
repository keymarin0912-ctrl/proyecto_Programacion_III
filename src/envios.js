/*
Este archivo concentra el cálculo tarifario desglosado,
los recargos, el descuento ecológico y la evaluación de modalidades viables para un envío
*/


// Importa la función que consulta la distancia entre dos sucursales desde la matriz de datos/datos.json
import { obtenerDistanciaKm } from "./catalogo.js";

// Calcula el peso volumétrico a partir de dimensiones y factor volumétrico, y devuelve el peso facturable
export function calcularPesos({ pesoRealKg, largoCm, anchoCm, altoCm }, factorVolumetrico = 5000) {
  // Calcula (largo * ancho * alto) / factorVolumetrico redondeado a 2 decimales
  const pesoVolumetricoKg = Number((((Number(largoCm) || 0) * (Number(anchoCm) || 0) * (Number(altoCm) || 0)) / factorVolumetrico).toFixed(2));
  // El peso facturable es el mayor entre el peso real y el peso volumétrico
  const pesoFacturableKg = Number(Math.max(Number(pesoRealKg) || 0, pesoVolumetricoKg).toFixed(2));
  return { pesoVolumetricoKg, pesoFacturableKg };
}

// Calcula el desglose completo de tarifa, recargos, descuento ecológico, total y emisiones (M5)
export function cotizarEnvio(catalogo, datos, opciones = {}) {
  // Busca la sucursal de origen en el catálogo (o usa la primera como respaldo)
  const sucursalOrigen =
    catalogo.sucursales.find((s) => s.codigo === datos.origen) || catalogo.sucursales[0];
  // Busca la modalidad seleccionada en el catálogo (o usa la primera como respaldo)
  const modalidad =
    catalogo.modalidades.find((m) => m.id === datos.modalidad) || catalogo.modalidades[0];
  // Obtiene la distancia en kilómetros entre origen y destino desde el catálogo
  const distanciaKm = obtenerDistanciaKm(catalogo, datos.origen, datos.destino) ?? 0;

  // Calcula peso volumétrico y peso facturable
  const { pesoVolumetricoKg, pesoFacturableKg } = calcularPesos(datos, catalogo.factorVolumetrico);

  // Componentes base de la tarifa según sucursal, peso facturable y distancia
  const tarifaBase = Number(sucursalOrigen.tarifaBase) || 0;
  const costoPeso = Math.round(pesoFacturableKg * (Number(modalidad.costoPorKg) || 0));
  const costoDistancia = Math.round(distanciaKm * (Number(modalidad.costoPorKm) || 0));

  // Recargos según tipo de contenido, urgencia y sobredimensión frente a dimensionMaxCm de la modalidad
  const recargoFragil = datos.contenido === "fragil" ? Number(catalogo.recargos.fragil) || 0 : 0;
  const recargoFrio = datos.contenido === "cadena-frio" ? Number(catalogo.recargos["cadena-frio"]) || 0 : 0;
  const recargoUrgente = datos.urgente ? Number(catalogo.recargos.urgente) || 0 : 0;
  const dimensionMax = Math.max(Number(datos.largoCm) || 0, Number(datos.anchoCm) || 0, Number(datos.altoCm) || 0);
  const recargoSobredimension =
    dimensionMax > (Number(modalidad.dimensionMaxCm) || Infinity)
      ? Number(catalogo.recargos.sobredimension) || 0
      : 0;

  // Suma todos los componentes antes de descuentos
  const subtotalBruto =
    tarifaBase +
    costoPeso +
    costoDistancia +
    recargoFragil +
    recargoFrio +
    recargoUrgente +
    recargoSobredimension;

  // Política de descuento ecológico: aplica descuentoEcologicoPct si la modalidad es eco y/o el envío va consolidado
  const esConsolidado = Boolean(opciones.consolidado);
  const pctEcoBase = modalidad.eco ? Number(catalogo.descuentoEcologicoPct) || 0 : 0;
  const pctConsolidacion = esConsolidado ? 5 : 0;
  const pctDescuentoTotal = pctEcoBase + pctConsolidacion;
  const descuentoEcologico = Math.round((subtotalBruto * pctDescuentoTotal) / 100);

  // Total final garantizando que no sea negativo
  const totalColones = Math.max(0, subtotalBruto - descuentoEcologico);
  // Emisiones estimadas en kg de CO2e según distancia y factor de emisión de la modalidad
  const emisionesKg = Number((distanciaKm * (Number(modalidad.factorEmisionKgPorKm) || 0)).toFixed(3));

  return {
    modalidadId: modalidad.id,
    modalidadNombre: modalidad.nombre,
    distanciaKm,
    pesoVolumetricoKg,
    pesoFacturableKg,
    dimensionMax,
    tarifaBase,
    costoPeso,
    costoDistancia,
    recargoFragil,
    recargoFrio,
    recargoUrgente,
    recargoSobredimension,
    subtotalBruto,
    pctDescuentoTotal,
    descuentoEcologico,
    totalColones,
    emisionesKg,
    tiempoEstimadoHoras: modalidad.tiempoEstimadoHoras ?? null,
    eco: Boolean(modalidad.eco),
    refrigerado: Boolean(modalidad.refrigerado)
  };
}

// Evalúa todas las modalidades del catálogo para indicar cuáles son viables y cuáles no (RF-21 / RF-22)
export function evaluarModalidadesEnvio(catalogo, datos) {
  const sucursalOrigen = catalogo.sucursales.find((s) => s.codigo === datos.origen);
  const distanciaKm = obtenerDistanciaKm(catalogo, datos.origen, datos.destino);
  const { pesoFacturableKg } = calcularPesos(datos, catalogo.factorVolumetrico);
  const dimensionMax = Math.max(Number(datos.largoCm) || 0, Number(datos.anchoCm) || 0, Number(datos.altoCm) || 0);

  // Recorre cada modalidad para determinar viabilidad, motivos de rechazo y cotización comparativa
  return catalogo.modalidades.map((m) => {
    const motivos = [];

    if (!sucursalOrigen || !sucursalOrigen.modalidadesDisponibles.includes(m.id)) {
      motivos.push(`No disponible en ${datos.origen}`);
    }
    if (distanciaKm === null) {
      motivos.push("Sin distancia registrada en matriz");
    }
    if (pesoFacturableKg > m.capacidadMaxKg) {
      motivos.push(`Excede capacidad (${m.capacidadMaxKg} kg)`);
    }
    if (dimensionMax > m.dimensionMaxCm) {
      motivos.push(`Excede dimensión máx. (${m.dimensionMaxCm} cm)`);
    }
    if (datos.contenido === "cadena-frio" && !m.refrigerado) {
      motivos.push("Requiere refrigeración");
    }

    const cot = cotizarEnvio(catalogo, { ...datos, modalidad: m.id });

    return {
      id: m.id,
      nombre: m.nombre,
      viable: motivos.length === 0,
      motivos,
      eco: Boolean(m.eco),
      refrigerado: Boolean(m.refrigerado),
      tiempoEstimadoHoras: m.tiempoEstimadoHoras ?? 0,
      totalColones: cot.totalColones,
      emisionesKg: cot.emisionesKg
    };
  });
}

// Identifica la modalidad viable con menor emisión de CO2e (RF-23)
export function obtenerModalidadMenorEmision(evaluaciones) {
  const viables = evaluaciones.filter((item) => item.viable);
  if (viables.length === 0) return null;
  return viables.reduce((mejor, actual) =>
    actual.emisionesKg < mejor.emisionesKg ? actual : mejor
  );
}

// Valida las reglas de negocio del envío antes de registrar o actualizar (RN-02, RN-04, RN-05, RN-06)
export function validarReglasNegocioEnvio(catalogo, datos) {
  const errores = [];
  const sucursalOrigen = catalogo.sucursales.find((s) => s.codigo === datos.origen);
  const modalidad = catalogo.modalidades.find((m) => m.id === datos.modalidad);
  const { pesoFacturableKg } = calcularPesos(datos, catalogo.factorVolumetrico);

  if (datos.origen === datos.destino) {
    errores.push({
      campo: "sucursal-destino",
      mensaje: "RN-02: La sucursal de destino no puede ser igual a la de origen."
    });
  }
  if (sucursalOrigen && !sucursalOrigen.modalidadesDisponibles.includes(datos.modalidad)) {
    errores.push({
      campo: "modalidad-envio",
      mensaje: `RN-04: La modalidad ${modalidad?.nombre || datos.modalidad} no opera desde ${datos.origen}.`
    });
  }
  if (datos.contenido === "cadena-frio" && modalidad && !modalidad.refrigerado) {
    errores.push({
      campo: "modalidad-envio",
      mensaje: "RN-06: El contenido de cadena de frío requiere una modalidad refrigerada."
    });
  }
  if (modalidad && pesoFacturableKg > modalidad.capacidadMaxKg) {
    errores.push({
      campo: "peso-real",
      mensaje: `RN-05: El peso facturable (${pesoFacturableKg} kg) excede el máximo de ${modalidad.capacidadMaxKg} kg para ${modalidad.nombre}.`
    });
  }

  return errores;
}

// Genera el siguiente código correlativo de guía con formato ENV-AAAA-NNNNN
export function generarCodigoGuia(estado) {
  const anio = new Date().getFullYear();
  estado.consecutivoGuia = (estado.consecutivoGuia || 0) + 1;
  return `ENV-${anio}-${String(estado.consecutivoGuia).padStart(5, "0")}`;
}
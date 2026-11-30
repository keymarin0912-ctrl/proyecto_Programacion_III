/* --------------------------------------------------
Este nuevo módulo encapsula la creación de rutas,
el control de capacidad (peso y cantidad de paquetes),
el cálculo del ahorro por consolidación frente a furgoneta individual,
el retiro de envíos antes de la salida y el cierre de rutas.
--------------------------------------------------*/

// Importa obtenerDistanciaKm para calcular trayectos y cotizarEnvio para estimar el ahorro por consolidación
import { obtenerDistanciaKm } from "./catalogo.js";
import { cotizarEnvio } from "./envios.js";

// Genera un identificador único para cada ruta de despacho
export function generarCodigoRuta(estado) {
  estado.consecutivoRuta = (estado.consecutivoRuta || 0) + 1;
  return `RUT-${String(estado.consecutivoRuta).padStart(4, "0")}`;
}

// Calcula el peso total asignado y la capacidad restante de una ruta en kg y paquetes (RF-25)
export function calcularCapacidadRuta(ruta, envios, catalogo) {
  const modalidad = catalogo?.modalidades.find((m) => m.id === ruta.modalidadId);
  const maxPesoKg = Number(ruta.capacidadMaxKg ?? modalidad?.capacidadMaxKg ?? 200);
  const maxPaquetes = Number(ruta.capacidadMaxPaquetes ?? 15);

  // Suma el peso facturable de todos los envíos actualmente asignados a esta ruta
  const pesoActualKg = Number(
    (ruta.guias || [])
      .map((guia) => envios.find((e) => e.guia === guia))
      .filter(Boolean)
      .reduce((acc, e) => acc + (Number(e.pesoFacturableKg ?? e.pesoRealKg) || 0), 0)
      .toFixed(2)
  );

  const paquetesActuales = (ruta.guias || []).length;
  const pesoLibreKg = Number(Math.max(0, maxPesoKg - pesoActualKg).toFixed(2));
  const paquetesLibres = Math.max(0, maxPaquetes - paquetesActuales);

  return {
    pesoActualKg,
    maxPesoKg,
    pesoLibreKg,
    paquetesActuales,
    maxPaquetes,
    paquetesLibres
  };
}

// Verifica si un envío puede asignarse a una ruta sin exceder destino ni capacidad (RF-25)
export function validarAsignacionEnvioARuta(ruta, envio, envios, catalogo) {
  if (!ruta || !envio) {
    return { ok: false, motivo: "Ruta o envío no encontrado." };
  }
  if (ruta.cerrada || ruta.estado === "Cerrada") {
    return { ok: false, motivo: "La ruta ya está cerrada y no admite cambios." };
  }
  if ((ruta.guias || []).includes(envio.guia)) {
    return { ok: false, motivo: `El envío ${envio.guia} ya pertenece a la ruta ${ruta.codigo}.` };
  }
  if (envio.destino !== ruta.destino) {
    return {
      ok: false,
      motivo: `Destino incompatible: el envío va a ${envio.destino} y la ruta va a ${ruta.destino}.`
    };
  }
  if (!["Registrado", "En bodega"].includes(envio.estado)) {
    return {
      ok: false,
      motivo: `El envío ${envio.guia} está en estado '${envio.estado}' y no puede asignarse.`
    };
  }

  const cap = calcularCapacidadRuta(ruta, envios, catalogo);
  const pesoEnvio = Number(envio.pesoFacturableKg ?? envio.pesoRealKg) || 0;

  if (cap.paquetesActuales + 1 > cap.maxPaquetes) {
    return {
      ok: false,
      motivo: `Capacidad de paquetes llena (${cap.paquetesActuales}/${cap.maxPaquetes}). Quedan ${cap.paquetesLibres} cupos.`
    };
  }
  if (cap.pesoActualKg + pesoEnvio > cap.maxPesoKg) {
    return {
      ok: false,
      motivo: `Excede capacidad de peso de la ruta: disponible ${cap.pesoLibreKg} kg, requerido ${pesoEnvio} kg.`
    };
  }

  return { ok: true, motivo: "" };
}

// Calcula el ahorro en tarifa y emisiones al consolidar frente a despachar por separado en furgoneta (RF-26)
export function calcularAhorroConsolidacion(ruta, envios, catalogo) {
  const asignados = (ruta.guias || [])
    .map((guia) => envios.find((e) => e.guia === guia))
    .filter(Boolean);

  if (asignados.length === 0 || !catalogo) {
    return {
      ahorroColones: 0,
      ahorroEmisionesKg: 0,
      totalIndividualColones: 0,
      totalConsolidadoColones: 0,
      emisionesIndividualKg: 0,
      emisionesConsolidadoKg: 0
    };
  }

  // Busca la modalidad de furgoneta de referencia para calcular el despacho individual
  const furgoneta =
    catalogo.modalidades.find((m) => m.id === "furgoneta-electrica") || catalogo.modalidades[0];

  // Suma lo que costaría y emitiría cada envío por separado en furgoneta sin consolidar
  const individual = asignados.reduce(
    (acc, env) => {
      const cotInd = cotizarEnvio(
        catalogo,
        {
          origen: env.origen,
          destino: env.destino,
          pesoRealKg: env.pesoRealKg ?? env.pesoFacturableKg,
          largoCm: env.largoCm ?? 20,
          anchoCm: env.anchoCm ?? 20,
          altoCm: env.altoCm ?? 15,
          contenido: env.contenido,
          urgente: Boolean(env.urgente),
          modalidad: furgoneta.id
        },
        { consolidado: false }
      );
      acc.colones += cotInd.totalColones;
      acc.emisiones += cotInd.emisionesKg;
      return acc;
    },
    { colones: 0, emisiones: 0 }
  );

  // Calcula el costo y emisiones del grupo despachado de forma consolidada en la modalidad de la ruta
  const consolidado = asignados.reduce(
    (acc, env) => {
      const cotCons = cotizarEnvio(
        catalogo,
        {
          origen: env.origen,
          destino: env.destino,
          pesoRealKg: env.pesoRealKg ?? env.pesoFacturableKg,
          largoCm: env.largoCm ?? 20,
          anchoCm: env.anchoCm ?? 20,
          altoCm: env.altoCm ?? 15,
          contenido: env.contenido,
          urgente: Boolean(env.urgente),
          modalidad: ruta.modalidadId
        },
        { consolidado: true }
      );
      acc.colones += cotCons.totalColones;
      acc.emisiones += cotCons.emisionesKg;
      return acc;
    },
    { colones: 0, emisiones: 0 }
  );

  return {
    ahorroColones: individual.colones - consolidado.colones,
    ahorroEmisionesKg: Number((individual.emisiones - consolidado.emisiones).toFixed(3)),
    totalIndividualColones: individual.colones,
    totalConsolidadoColones: consolidado.colones,
    emisionesIndividualKg: Number(individual.emisiones.toFixed(3)),
    emisionesConsolidadoKg: Number(consolidado.emisiones.toFixed(3))
  };
}

// Retira un envío de una ruta abierta y restaura su estado anterior (RF-27)
export function retirarEnvioDeRuta(ruta, guia, envios, hora) {
  if (!ruta || ruta.cerrada || ruta.estado === "Cerrada") {
    return { ok: false, motivo: "No se puede retirar un envío de una ruta cerrada." };
  }
  const idx = (ruta.guias || []).indexOf(guia);
  if (idx === -1) {
    return { ok: false, motivo: `La guía ${guia} no está en la ruta ${ruta.codigo}.` };
  }

  ruta.guias.splice(idx, 1);
  const envio = envios.find((e) => e.guia === guia);
  if (envio) {
    const estadoAnterior = ruta.estadosPrevios?.[guia] || "En bodega";
    envio.estado = estadoAnterior;
    envio.rutaCodigo = null;
    envio.historial.push(`Retirado de ruta ${ruta.codigo} → ${estadoAnterior} (${hora})`);
    if (ruta.estadosPrevios) {
      delete ruta.estadosPrevios[guia];
    }
  }

  return { ok: true, motivo: "" };
}

// Cierra una ruta y cambia en bloque el estado de todos sus envíos asignados a "Asignado a ruta" (RF-28)
export function cerrarRutaDespacho(ruta, envios, hora) {
  if (!ruta || ruta.cerrada || ruta.estado === "Cerrada") {
    return { ok: false, cantidad: 0 };
  }

  ruta.cerrada = true;
  ruta.estado = "Cerrada";

  let actualizados = 0;
  (ruta.guias || []).forEach((guia) => {
    const envio = envios.find((e) => e.guia === guia);
    if (envio) {
      envio.estado = "Asignado a ruta";
      envio.historial.push(`Ruta ${ruta.codigo} cerrada — Asignado a ruta (${hora})`);
      actualizados += 1;
    }
  });

  return { ok: true, cantidad: actualizados };
}

// Obtiene distancia auxiliar para validaciones de ruta si se requiere
export function distanciaTrayectoRuta(catalogo, origen, destino) {
  return obtenerDistanciaKm(catalogo, origen, destino) ?? 0;
}
const URL_CATALOGO = "./datos/datos.json";

export function validarCatalogo(datos) {
  const errores = [];

  if (!datos || typeof datos !== "object" || Array.isArray(datos)) {
    return ["El catálogo debe ser un objeto JSON válido."];
  }
  if (typeof datos.factorVolumetrico !== "number" || datos.factorVolumetrico <= 0) {
    errores.push("Falta 'factorVolumetrico' o no es un número positivo.");
  }
  if (!Array.isArray(datos.sucursales) || datos.sucursales.length === 0) {
    errores.push("Falta 'sucursales' o debe ser un arreglo no vacío.");
  } else {
    datos.sucursales.forEach((s, i) => {
      if (!s.codigo || typeof s.codigo !== "string") {
        errores.push(`sucursales[${i}].codigo debe ser texto.`);
      }
      if (!s.nombre || typeof s.nombre !== "string") {
        errores.push(`sucursales[${i}].nombre debe ser texto.`);
      }
      if (typeof s.capacidadBodegaKg !== "number" || s.capacidadBodegaKg <= 0) {
        errores.push(`sucursales[${i}].capacidadBodegaKg debe ser número positivo.`);
      }
      if (typeof s.tarifaBase !== "number" || s.tarifaBase < 0) {
        errores.push(`sucursales[${i}].tarifaBase debe ser número >= 0.`);
      }
      if (!Array.isArray(s.modalidadesDisponibles)) {
        errores.push(`sucursales[${i}].modalidadesDisponibles debe ser un arreglo.`);
      }
    });
  }
  if (!datos.distanciasKm || typeof datos.distanciasKm !== "object") {
    errores.push("Falta 'distanciasKm' o no es un objeto.");
  }
  if (!Array.isArray(datos.modalidades) || datos.modalidades.length === 0) {
    errores.push("Falta 'modalidades' o debe ser un arreglo no vacío.");
  }
  if (!datos.recargos || typeof datos.recargos !== "object") {
    errores.push("Falta 'recargos' o no es un objeto.");
  }

  return errores;
}

export async function cargarCatalogoInstitucional() {
  const respuesta = await fetch(URL_CATALOGO, { cache: "no-store" });
  if (!respuesta.ok) {
    throw new Error(`Error HTTP ${respuesta.status} al cargar ${URL_CATALOGO}.`);
  }
  const catalogo = await respuesta.json();
  const errores = validarCatalogo(catalogo);
  if (errores.length > 0) {
    throw new Error(`Estructura inválida en catálogo: ${errores.join(" ")}`);
  }
  return catalogo;
}

export function obtenerDistanciaKm(catalogo, origen, destino) {
  if (!catalogo?.distanciasKm) return null;
  const distancia = catalogo.distanciasKm[origen]?.[destino];
  return typeof distancia === "number" ? distancia : null;
}

export function renderizarVistaCatalogo(catalogo, formatearMoneda) {
  const tbody = document.getElementById("cuerpo-tabla-sucursales");
  const selOrigen = document.getElementById("dist-origen");
  const selDestino = document.getElementById("dist-destino");
  if (!tbody || !catalogo) return;

  const nombresModalidad = new Map(catalogo.modalidades.map((m) => [m.id, m.nombre]));

  tbody.innerHTML = catalogo.sucursales
    .map((s) => {
      const modalidadesTexto = s.modalidadesDisponibles
        .map((id) => nombresModalidad.get(id) || id)
        .join(", ");
      return `
        <tr>
          <td><strong>${s.codigo}</strong></td>
          <td>${s.nombre}</td>
          <td>${s.provincia}</td>
          <td>${s.capacidadBodegaKg} kg</td>
          <td>${formatearMoneda(s.tarifaBase)}</td>
          <td>${modalidadesTexto}</td>
        </tr>`;
    })
    .join("");

  if (selOrigen && selDestino) {
    const opciones = catalogo.sucursales
      .map((s) => `<option value="${s.codigo}">${s.codigo} — ${s.nombre}</option>`)
      .join("");
    const prevOrigen = selOrigen.value;
    const prevDestino = selDestino.value;
    selOrigen.innerHTML = opciones;
    selDestino.innerHTML = opciones;
    if (prevOrigen) selOrigen.value = prevOrigen;
    selDestino.value = prevDestino || (catalogo.sucursales[1]?.codigo ?? "");
    actualizarConsultaDistancia(catalogo);
  }
}

export function actualizarConsultaDistancia(catalogo) {
  const origen = document.getElementById("dist-origen")?.value;
  const destino = document.getElementById("dist-destino")?.value;
  const salida = document.getElementById("resultado-distancia");
  if (!salida || !origen || !destino) return;

  const km = obtenerDistanciaKm(catalogo, origen, destino);
  salida.textContent =
    km === null
      ? `No existe distancia registrada entre ${origen} y ${destino}.`
      : `Distancia entre ${origen} y ${destino}: ${km} km.`;
}
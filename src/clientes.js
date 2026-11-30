const PATRON_CEDULA = /^\d-\d{4}-\d{4}$/;
const PATRON_TELEFONO = /^\d{4}-\d{4}$/;
const PATRON_CORREO = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function validarDatosCliente(datos, clientesExistentes = [], editandoId = "") {
  const errores = [];
  const id = (datos.identificacion || "").trim();
  const nombre = (datos.nombre || "").trim();
  const telefono = (datos.telefono || "").trim();
  const correo = (datos.correo || "").trim();
  const direccion = (datos.direccion || "").trim();
  const provincia = (datos.provincia || "").trim();

  if (!PATRON_CEDULA.test(id)) {
    errores.push("La identificación debe tener el formato #-####-####.");
  } else if (id !== editandoId && clientesExistentes.some((c) => c.identificacion === id)) {
    errores.push(`Ya existe un cliente registrado con la identificación ${id}.`);
  }

  if (nombre.length < 2) errores.push("El nombre es obligatorio.");
  if (!PATRON_TELEFONO.test(telefono)) errores.push("El teléfono debe tener el formato ####-####.");
  if (!PATRON_CORREO.test(correo)) errores.push("Ingrese un correo electrónico válido.");
  if (direccion.length < 4) errores.push("La dirección es obligatoria.");
  if (!provincia) errores.push("Seleccione una provincia.");

  return errores;
}

export function propagarClienteAEnvios(envios, cliente) {
  envios.forEach((envio) => {
    if (envio.identificacion === cliente.identificacion) {
      envio.nombreRemitente = cliente.nombre;
      envio.telefono = cliente.telefono;
      envio.correoRemitente = cliente.correo;
      envio.direccionRemitente = cliente.direccion;
      envio.provinciaRemitente = cliente.provincia;
    }
  });
}

export function clienteTieneEnviosActivos(envios, identificacion) {
  return envios.some((e) => e.identificacion === identificacion && e.estado !== "Entregado");
}

export function renderizarDatalistClientes(clientes) {
  const dl = document.getElementById("lista-clientes-sugeridos");
  if (!dl) return;
  dl.innerHTML = clientes
    .filter((c) => c.activo)
    .map((c) => `<option value="${c.identificacion}">${c.nombre} (${c.telefono})</option>`)
    .join("");
}

export function renderizarTablaClientes(estado, filtro = "", formatearMoneda) {
  const tbody = document.getElementById("cuerpo-tabla-clientes");
  if (!tbody) return;

  const q = filtro.trim().toLowerCase();
  const filtrados = estado.clientes.filter((c) => {
    if (!q) return true;
    return (
      c.identificacion.toLowerCase().includes(q) ||
      c.nombre.toLowerCase().includes(q) ||
      c.correo.toLowerCase().includes(q) ||
      c.provincia.toLowerCase().includes(q)
    );
  });

  if (filtrados.length === 0) {
    tbody.innerHTML = `<tr><td colspan="7">No se encontraron clientes con ese criterio.</td></tr>`;
    return;
  }

  tbody.innerHTML = filtrados
    .map((c) => {
      const enviosCliente = estado.envios.filter((e) => e.identificacion === c.identificacion);
      const totalFacturado = enviosCliente.reduce((acc, e) => acc + e.totalColones, 0);
      const tieneActivos = clienteTieneEnviosActivos(estado.envios, c.identificacion);

      return `
        <tr>
          <td><strong>${c.identificacion}</strong></td>
          <td>${c.nombre}</td>
          <td>${c.telefono}<br><small>${c.correo}</small></td>
          <td>
            <span class="badge-estado ${c.activo ? "" : "badge-estado--inactivo"}">
              ${c.activo ? "Activo" : "Inactivo"}
            </span>
          </td>
          <td>${enviosCliente.length}</td>
          <td>${formatearMoneda(totalFacturado)}</td>
          <td>
            <div class="acciones-fila">
              <button type="button" class="btn-secundario btn-compacto btn-editar-cliente" data-id="${c.identificacion}">Editar</button>
              <button type="button" class="btn-secundario btn-compacto btn-historial-cliente" data-id="${c.identificacion}">Historial</button>
              <button type="button" class="btn-secundario btn-compacto btn-toggle-activo-cliente" data-id="${c.identificacion}">
                ${c.activo ? "Marcar inactivo" : "Activar"}
              </button>
              <button type="button" class="btn-secundario btn-compacto btn-eliminar-cliente" data-id="${c.identificacion}" ${tieneActivos ? "disabled" : ""}>
                Eliminar
              </button>
            </div>
          </td>
        </tr>`;
    })
    .join("");
}

export function mostrarHistorialCliente(estado, identificacion, formatearMoneda) {
  const panel = document.getElementById("historial-cliente-panel");
  if (!panel) return;

  const cliente = estado.clientes.find((c) => c.identificacion === identificacion);
  if (!cliente) return;

  const enviosCliente = estado.envios.filter((e) => e.identificacion === identificacion);
  const totalFacturado = enviosCliente.reduce((acc, e) => acc + e.totalColones, 0);

  const items = enviosCliente.length
    ? enviosCliente
        .map(
          (e) => `<li><strong>${e.guia}</strong> (${e.origen} → ${e.destino}) — ${e.estado} — ${formatearMoneda(e.totalColones)}</li>`
        )
        .join("")
    : "<li>Sin envíos registrados.</li>";

  panel.innerHTML = `
    <h3 class="subseccion-titulo">Historial de ${cliente.nombre} (${cliente.identificacion})</h3>
    <p class="aviso-mensaje"><strong>Total facturado:</strong> ${formatearMoneda(totalFacturado)} | <strong>Envíos:</strong> ${enviosCliente.length}</p>
    <ul class="aviso-mensaje">${items}</ul>
  `;
}
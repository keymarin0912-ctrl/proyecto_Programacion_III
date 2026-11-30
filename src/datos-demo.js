// [M9 · RF-58]: Generador determinista de datos de demostración (>= 40 envíos, >= 15 clientes, >= 5 rutas)
export function crearConjuntoDemostracion(versionEsquema = 2) {
  const sucursales = ["SJO", "ALA", "CAR", "HER"];
  const modalidades = [
    { id: "bicicleta-carga", eco: true, factor: 0.015, porKg: 320, base: 1800 },
    { id: "furgoneta-electrica", eco: true, factor: 0.055, porKg: 450, base: 1650 },
    { id: "camion-hibrido", eco: false, factor: 0.135, porKg: 550, base: 1700 }
  ];
  const contenidos = ["general", "fragil", "cadena-frio"];
  const estados = ["Registrado", "En bodega", "Asignado a ruta", "En ruta", "Entregado"];

  // 15 clientes registrados
  const clientes = Array.from({ length: 15 }, (_, idx) => {
    const n = idx + 1;
    const prov = ["San José", "Alajuela", "Cartago", "Heredia"][idx % 4];
    return {
      identificacion: `${(idx % 4) + 1}-${String(1000 + n * 111).slice(0, 4)}-${String(2000 + n * 137).slice(0, 4)}`,
      nombre: `Cliente Demo ${n}`,
      telefono: `${8000 + n * 11}-${1000 + n * 23}`,
      correo: `cliente${n}@ecoenvios.cr`,
      direccion: `${prov}, sector ${n}`,
      provincia: prov,
      activo: true,
      fechaRegistro: `2026-10-${String((idx % 25) + 1).padStart(2, "0")}`
    };
  });

  // 42 envíos distribuidos en fechas, sucursales y modalidades
  const envios = Array.from({ length: 42 }, (_, idx) => {
    const n = idx + 1;
    const cli = clientes[idx % clientes.length];
    const origen = sucursales[idx % sucursales.length];
    const destino = sucursales[(idx + 1 + (idx % 2)) % sucursales.length];
    const mod = modalidades[idx % modalidades.length];
    const contenido = mod.id === "bicicleta-carga" && idx % 3 === 2 ? "fragil" : contenidos[idx % contenidos.length];
    const estadoEnvio = estados[idx % estados.length];
    const peso = Number((1.2 + ((idx * 7) % 14) * 0.6).toFixed(1));
    const distanciaKm = 12 + ((idx * 5) % 28);
    const totalColones = Math.round(mod.base + peso * mod.porKg + distanciaKm * 45);
    const emisionesKg = Number((distanciaKm * mod.factor).toFixed(3));
    const dia = String(((idx * 2) % 27) + 1).padStart(2, "0");
    const fecha = `2026-11-${dia}`;

    return {
      guia: `ENV-2026-${String(n).padStart(5, "0")}`,
      identificacion: cli.identificacion,
      nombreRemitente: cli.nombre,
      telefono: cli.telefono,
      correoRemitente: cli.correo,
      direccionRemitente: cli.direccion,
      provinciaRemitente: cli.provincia,
      destinatarioNombre: `Destinatario ${n}`,
      destinatarioTelefono: `2200-${String(1000 + n * 17).slice(0, 4)}`,
      codigoPostal: `${10100 + ((idx % 4) + 1) * 100 + (n % 20)}`,
      origen,
      destino,
      distanciaKm,
      pesoRealKg: peso,
      largoCm: 25,
      anchoCm: 20,
      altoCm: 15,
      pesoFacturableKg: peso,
      contenido,
      urgente: idx % 5 === 0,
      modalidad: mod.id,
      totalColones,
      emisionesKg,
      estado: estadoEnvio,
      fechaRegistro: fecha,
      fechaIngreso: fecha,
      historial: [`Registrado (08:00)`, `${estadoEnvio} (10:30)`]
    };
  });

  // 6 rutas de despacho (>= 5 rutas requeridas por RF-58)
  const rutas = Array.from({ length: 6 }, (_, idx) => {
    const rNum = idx + 1;
    const destino = sucursales[idx % sucursales.length];
    const mod = modalidades[idx % 2]; // Prioriza modalidades limpias en rutas demo
    const asignados = envios.filter((e) => e.destino === destino).slice(0, 3).map((e) => e.guia);
    return {
      codigo: `RUT-${String(rNum).padStart(4, "0")}`,
      fechaSalida: `2026-11-${String(10 + rNum * 2).padStart(2, "0")}`,
      destino,
      modalidadId: mod.id,
      capacidadMaxKg: 180,
      capacidadMaxPaquetes: 12,
      cerrada: idx < 4,
      estado: idx < 4 ? "Cerrada" : "Abierta",
      guias: asignados,
      estadosPrevios: {}
    };
  });

  return {
    version: versionEsquema,
    consecutivoGuia: envios.length,
    consecutivoRuta: rutas.length,
    rutasConsolidadas: rutas.filter((r) => r.cerrada).length,
    clientes,
    envios,
    rutas
  };
}
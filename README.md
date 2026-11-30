# EcoEnvíos S.A. — Sistema de Gestión Logística de Bajo Impacto

Aplicación web de una sola página, desarrollada para el curso **Programación III**.
 El sistema apoya la operación interna de **EcoEnvíos S.A.** mediante vistas diferenciadas por perfil operativo (`agente-servicio`, `encargado-bodega` y `supervisor-operaciones`), cálculo de tarifas y emisiones ecológicas, consolidación de rutas, control de inventario, seguimiento con trazabilidad y persistencia local en el navegador.

---

## Características principales

- **Control de acceso por perfil (RBAC):** Cambio dinámico entre *Agente de servicio*, *Encargado de bodega* y *Supervisor de operaciones* con persistencia de la vista activa en `localStorage`.
- **Gestión de envíos y cotización ecológica (M1 y M5):** Registro y edición de envíos en estado `Registrado`, cálculo de peso volumétrico y peso facturable, aplicación de recargos (`fragil`, `cadena-frio`, `urgente`, `sobredimension`), descuento ecológico y estimación de emisiones en $\text{kg CO}_2\text{e}$.
- **Gestión de clientes (M2):** Validación de identificación (`#-####-####`), teléfono (`####-####`) y correo electrónico, autocompletado por cédula, búsqueda incremental, propagación de cambios a envíos, bloqueo de eliminación si existen envíos activos y consulta de historial.
- **Catálogo institucional asíncrono (M3):** Carga de sucursales, matriz de distancias, modalidades y parámetros tarifarios desde `./datos/datos.json` mediante `fetch` y `async/await`, con manejo de estados de carga, error y reintento.
- **Rutas y consolidación (M4):** Creación de rutas de despacho, validación de compatibilidad de destino y capacidad (peso y cantidad de paquetes), cálculo de ahorro frente a envío individual, retiro de guías antes del cierre y cierre en bloque.
- **Seguimiento e inventario (M6 y M7):** Validación de transiciones de estado, línea de tiempo de trazabilidad, filtros combinables, ordenamiento, paginación, alertas de ocupación por sucursal, antigüedad en bodega e identificación de paquetes retenidos.
- **Métricas, tema y respaldo (M8 y M9):** Indicadores operativos y ambientales calculados con `map`, `filter` y `reduce`, gráficos en HTML/CSS puro, ranking de sucursales, selección de tema (`claro`, `oscuro`, `automatico`), exportación/importación JSON, datos de demostración y control de espacio en `localStorage`.

---

## Estructura del repositorio

```text
proyecto-programacion-III/
├── assets/               # Recursos gráficos y multimedia del proyecto
├── css/                  # Hojas de estilo modulares por funcionalidad y vista
├── datos/
│   └── datos.json        # Catálogo institucional (sucursales, distancias, tarifas y modalidades)
├── public/               # Archivos estáticos públicos configurados con Vite
├── src/
│   ├── catalogo.js       # Carga, validación y vista del catálogo institucional (M3)
│   ├── clientes.js       # Validaciones, propagación, búsqueda e historial de clientes (M2)
│   ├── counter.js        # Módulo auxiliar inicial
│   ├── datos-demo.js     # Generador determinista de datos de demostración (M9)
│   ├── envios.js         # Cálculo de pesos, cotización, viabilidad y reglas de negocio (M1/M5)
│   ├── main.js           # Coordinación general del estado, perfiles RBAC, DOM y eventos
│   ├── metricas-config.js# Indicadores, gráficos, ranking, temas, respaldo y storage (M8/M9)
│   ├── rutas.js          # Capacidad, consolidación, retiro y cierre de rutas (M4)
│   └── seguimiento-inventario.js # Transiciones, trazabilidad, filtros, paginación e inventario (M6/M7)
├── index.html            # Estructura semántica principal de la aplicación
├── Plantilla.css         # Base de variables CSS y maquetación inicial
├── package.json          # Scripts y dependencias del proyecto (Vite)
├── package-lock.json     # Registro exacto de versiones instaladas
└── README.md             # Documentación general y bitácora del equipo
```

> **Nota sobre rutas y carpetas:** Verifica que las rutas de importación en `index.html` y en los módulos JavaScript coincidan exactamente con la ubicación real de cada archivo (`src/` vs. raíz) al ejecutar o empaquetar el proyecto.

---

## Requisitos y ejecución local

El proyecto utiliza módulos ES6 y carga `./datos/datos.json` de forma asíncrona mediante `fetch`, por lo que debe ejecutarse a través de un servidor HTTP local (y no abriendo `index.html` directamente desde el sistema de archivos con `file://`).

### Requisitos previos
- **Node.js** (versión compatible con Vite) y **npm**.

### Pasos para ejecutar en local

1. Clonar o descargar el repositorio en tu equipo y abrir una terminal en la carpeta raíz del proyecto:
   ```bash
   cd ruta/del/proyecto
   ```
2. Instalar las dependencias de desarrollo:
   ```bash
   npm install
   ```
3. Iniciar el servidor de desarrollo con Vite:
   ```bash
   npm run dev
   ```
4. Abrir en el navegador la dirección local que muestre Vite en la terminal (por ejemplo, `http://localhost:5173`).

### Scripts disponibles en `package.json`
- `npm run dev`: Inicia el servidor de desarrollo local.
- `npm run build`: Genera la versión de producción.
- `npm run preview`: Previsualiza localmente la compilación generada.

---

## Bitácora del equipo: qué hizo cada integrante

A continuación se detalla la distribución y el aporte de cada integrante según la repartición acordada del proyecto:

### Keylor
- **Módulos asignados:** M1 (Registro de solicitudes de envío), M2 (Gestión de clientes) y M3 (Catálogo institucional), cubriendo los requerimientos `RF-01` a `RF-20`.
- **Maquetación y arquitectura:** Creación de la estructura HTML5 semántica (`7.1 Maquetación y estructura`) y documentación/revisión de arquitectura, estructura de carpetas y peso de la aplicación (`7.4 Arquitectura, calidad y sostenibilidad digital`).
- **Documento escrito y coordinación:** Portada UIA, descripción del problema, bitácoras y seguimiento del control de versiones en Git/GitHub.

### Elizabeth
- **Módulos asignados:** M4 (Asignación de modalidad y consolidación de rutas) y M5 (Cálculo de tarifas con criterios ecológicos), cubriendo los requerimientos `RF-21` a `RF-33`.
- **Diseño visual:** Trabajo asociado al apartado `7.2 Diseño, estilos y adaptabilidad (CSS3 profesional)` y apoyo en la presentación/interfaz.
- **Documento escrito:** Redacción de la introducción.

### Ericka
- **Módulos asignados:** M6 (Seguimiento y trazabilidad de estados) y M7 (Inventario del centro de distribución), cubriendo los requerimientos de seguimiento e inventario (`RF-43` a `RF-46` y funcionalidades asociadas del módulo).
- **Arquitectura y sostenibilidad digital:** Trabajo compartido con Emerson en el apartado `7.4 Arquitectura, calidad y sostenibilidad digital`.
- **Documento escrito:** Redacción de los objetivos y las estructuras de datos utilizadas.

### Emerson
- **Módulos asignados:** M8 (Panel de métricas e indicadores de sostenibilidad) y M9 (Configuración, respaldo y restauración de datos), cubriendo los requerimientos `RF-47` a `RF-59`.
- **Arquitectura y sostenibilidad digital:** Trabajo compartido con Ericka en el apartado `7.4 Arquitectura, calidad y sostenibilidad digital`.
- **Documento escrito:** Redacción de las conclusiones en prosa fundamentadas en los objetivos.

### Trabajo conjunto del equipo
- Elaboración de diagramas UML/flujo, revisión de reglas de negocio y nomenclatura en español, integración mediante ramas/control de versiones y cumplimiento del formato APA 7 en la documentación formal.

> *(Completen o ajusten aquí fechas, horas o detalles puntuales de cada entrega o revisión de código según avancen en el repositorio).*


> *(Completen o ajusten aquí fechas, horas o detalles puntuales de cada entrega o revisión de código según avancen en el repositorio).*

### Cronología de avances por integrante (14/11/2026 – 30/11/2026)

* **14/11/2026 — Organización inicial, control de versiones y reparto (Todo el equipo / Keylor):** creación del repositorio en GitHub y configuración inicial del proyecto en Vite, definición de la repartición de módulos y secciones del documento escrito, y establecimiento de los lineamientos en español y formato APA 7.

* **15/11/2026 – 19/11/2026 — Módulos M1–M3, estructura HTML5 y arquitectura inicial (Keylor):** desarrollo de los módulos **M1**, **M2** y **M3** (`RF-01` a `RF-20`), creación de la estructura semántica en HTML5 (`7.1 Maquetación y estructura`) y definición inicial de estructura de carpetas y peso de la aplicación (`7.4 Arquitectura, calidad y sostenibilidad digital`)

* **18/11/2026 – 22/11/2026 — Módulos M4–M5 y estilos CSS3 (Elizabeth):** implementación de los módulos **M4** y **M5** (`RF-21` a `RF-33`, incluyendo modalidades, consolidación de rutas y cálculo ecológico de tarifas) y desarrollo de la hoja de estilos en CSS3 (`7.2 Diseño, estilos y adaptabilidad`)

* **22/11/2026 – 26/11/2026 — Módulos M6–M7 y coordinación en arquitectura/sostenibilidad (Ericka):** trabajo en los módulos **M6** y **M7** (con enfoque en los requerimientos indicados de `RF-43` a `RF-46` y seguimiento/inventario), coordinación con Emerson en el apartado `7.4 Arquitectura, calidad y sostenibilidad digital` y redacción de *Estructuras de datos utilizadas*.

* **25/11/2026 – 28/11/2026 — Módulos M8–M9 y coordinación en arquitectura/sostenibilidad (Emerson):** implementación de los módulos **M8** y **M9** (`RF-47` a `RF-59`, métricas ambientales/operativas, temas y respaldo/restauración en `localStorage`) y coordinación con Ericka en el apartado `7.4 Arquitectura, calidad y sostenibilidad digital`.

* **28/11/2026 – 29/11/2026 — Diagramas UML y secciones escritas asignadas (Equipo / Keylor / Elizabeth / Ericka / Emerson):** elaboración conjunta de los *Diagramas UML* y avance de las secciones del documento escrito según repartición (*Portada UIA* y *Descripción del problema* a cargo de Keylor; *Introducción* a cargo de Elizabeth; *Objetivos* y *Estructuras de datos utilizadas* a cargo de Ericka).

* **30/11/2026 — Bitácora en `README.md`, conclusiones y revisión final (Keylor / Emerson / Equipo):** redacción y actualización de la *Bitácora* en el `README.md` (Keylor), redacción de *Conclusiones* en prosa basadas en los objetivos (Emerson) y revisión de formato APA 7 y apartados pendientes (*Diseño del sistema*, *Algoritmos*, *Simulación* y *Resultados*).
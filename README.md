# CommerceFlow

**Smart Business Management System** — plataforma web de gestión comercial orientada a pequeñas y medianas empresas.

![Version](https://img.shields.io/badge/release-v1.0.0%20planificado-6366f1)
![Next.js](https://img.shields.io/badge/Next.js-15-black)
![TypeScript](https://img.shields.io/badge/TypeScript-5-blue)
![Supabase](https://img.shields.io/badge/Supabase-PostgreSQL-3ECF8E)

## Objetivo

Centralizar la administración de productos, existencias, ventas, clientes, proveedores y finanzas en un entorno seguro, intuitivo y adaptable.

## Información académica

| Campo | Detalle |
|---|---|
| Institución | Instituto Tecnológico de las Américas (ITLA) |
| Asignatura | Programación III |
| Estudiante | Daury Gabriel Robles Mejía |
| Matrícula | 2025-2023 |
| Metodología | Scrum |
| Release previsto | CommerceFlow v1.0.0 |

## Alcance funcional

La primera versión contempla 8 épicas y 25 historias de usuario.

| Módulo | Funcionalidades previstas |
|---|---|
| Autenticación y seguridad | Registro, inicio de sesión, recuperación de contraseña, roles y permisos |
| Inventario | Registro, actualización y desactivación de productos, filtros y alertas de stock |
| Punto de venta | Carrito, descuentos, comprobantes y cancelación de ventas |
| Clientes | Registro, actualización e historial de compras |
| Proveedores | Registro, compras y actualización de inventario |
| Finanzas | Gastos, ingresos y beneficios |
| Dashboard y analítica | Indicadores, gráficos y exportación CSV |
| Administración | Perfil del negocio e historial de actividades |

Fuera del alcance inicial: facturación fiscal DGII, pasarelas de pago, nómina, contabilidad avanzada, comercio electrónico público y funcionamiento sin conexión.

## Arquitectura

- **Frontend:** Next.js 15, React 19, TypeScript y Lucide React.
- **Backend y datos:** Supabase, PostgreSQL y funciones RPC.
- **Autenticación prevista:** Supabase Auth.
- **Seguridad de datos:** Row Level Security (RLS), políticas por propietario y restricciones SQL.
- **QA previsto:** Python, Selenium WebDriver, Pytest y pytest-html.
- **Despliegue previsto:** Vercel.
- **Gestión del proyecto:** Jira y Notion.

## Estado de implementación

El repositorio se encuentra en desarrollo. No constituye todavía una versión funcional validada.

- [x] Inicialización del repositorio y dependencias.
- [x] Estructura inicial de Next.js.
- [x] Esquema SQL con aislamiento de registros por usuario.
- [x] Funciones SQL de ventas, compras y cancelaciones.
- [ ] Interfaz completa y conexión de los módulos.
- [ ] Integración de autenticación y roles.
- [ ] Validación funcional y de seguridad.
- [ ] Automatización y evidencias de pruebas.
- [ ] Compilación y despliegue verificados.

## Instalación local

Requisitos: Git, Node.js 22 y npm.

```bash
git clone https://github.com/Sir-Gabriel90xp/CommerceFlow.git
cd CommerceFlow
npm install
```

Configurar un archivo `.env.local` cuando esté disponible la integración del cliente:

```dotenv
NEXT_PUBLIC_SUPABASE_URL=https://TU_PROYECTO.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=TU_CLAVE_PUBLICABLE
```

No incluir claves de servicio, contraseñas ni archivos de entorno privados en GitHub.

Una vez completadas las páginas y los estilos:

```bash
npm run dev
npm run build
```

La aplicación local utilizará normalmente http://localhost:3000. Los comandos de ejecución y compilación aún no han sido verificados para esta versión del repositorio.

## Base de datos

Consultar [supabase/schema.sql](supabase/schema.sql). El esquema incluye una tabla de registros comerciales, un índice único de SKU por propietario y dos funciones de base de datos:

- `cf_transaction`: registra ventas o compras y actualiza las existencias de forma transaccional.
- `cf_cancel`: cancela una venta y restaura las existencias.

El esquema está diseñado para aplicar RLS por usuario. La autorización por roles comerciales y las pruebas de seguridad completas siguen pendientes. No volver a ejecutar el esquema inicial sobre una base de datos ya migrada sin revisar sus cambios.

## Plan de pruebas

La estrategia contempla trazabilidad con las historias de usuario, pruebas positivas, negativas y de valores límite, así como pruebas manuales y automatizadas.

| Herramienta | Propósito |
|---|---|
| Selenium WebDriver | Automatización de flujos de navegador |
| Pytest | Organización y ejecución de casos |
| pytest-html | Reportes de ejecución |
| Jira | Seguimiento de incidencias y requerimientos |

Cada caso deberá registrar identificador, requerimiento asociado, precondiciones, datos de entrada, pasos, resultado esperado, resultado obtenido, estado y evidencia.

**Criterio de aprobación:** el resultado observado coincide con el resultado esperado y no introduce defectos críticos. **Criterio de rechazo:** incumplimiento de la expectativa, error inesperado, pérdida de integridad o acceso no autorizado.

La meta propuesta es cubrir las 25 historias mediante escenarios pertinentes. No se afirma que existan pruebas ejecutadas ni resultados aprobados hasta contar con reportes verificables.

## Entrega

- Repositorio: [CommerceFlow](https://github.com/Sir-Gabriel90xp/CommerceFlow)
- Despliegue: pendiente de verificación.
- Reportes y video de demostración: pendientes de ejecución real.

---

CommerceFlow · Proyecto académico ITLA · 2026

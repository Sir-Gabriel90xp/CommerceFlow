# CommerceFlow

CommerceFlow reúne inventario, ventas, clientes, proveedores, gastos y auditoría en un espacio de trabajo por negocio.

[Abrir CommerceFlow](https://commerceflow-itla.vercel.app/) · [Documentación de entrega](docs/04-entrega-final.md) · [Plan de pruebas](docs/03-plan-de-pruebas.md)

## Funciones

| Área | Flujo disponible |
|---|---|
| Acceso | Registro, sesión, recuperación y alta de negocio mediante Supabase Auth |
| Inventario | Catálogo, fotografías privadas, SKU, estado, stock, alertas y movimientos |
| Punto de venta | Carrito, descuentos, comprobante comercial, cancelación con reposición |
| Clientes y proveedores | Directorios, historial por cliente y registro de compras |
| Finanzas | Gastos, costos de ventas, ingresos, rentabilidad y exportación CSV |
| Administración | Datos comerciales, invitaciones de empleados, revocación y auditoría |

La opción **Abrir negocio de demostración** crea un espacio aislado con registros ficticios y lo reutiliza si ya existe.

Las invitaciones preparan el acceso para el correo indicado y ofrecen un enlace para compartir. Las cuentas deben confirmar el correo antes de aceptar la invitación. Los comprobantes son comerciales internos.

## Instalación local

Requisitos: Node.js 22, npm, Python 3.12 y Chrome para las pruebas.

1. Clona este repositorio.
2. Copia `.env.example` como `.env.local`.
3. Completa `NEXT_PUBLIC_SUPABASE_URL` y `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` con el proyecto autorizado.
4. Ejecuta `npm install` y `npm run dev`.
5. Abre [localhost:3000](http://localhost:3000).

En una base nueva, aplica primero `supabase/schema.sql` y después las migraciones de `supabase/migrations/` en orden cronológico. Para el proyecto de curso existente, consulta el historial antes de repetir una migración. En el dashboard de Auth, agrega los orígenes de producción y desarrollo a las redirecciones permitidas si vas a probar confirmación de cuenta o recuperación.

## Compilación y QA

```bash
npm run build
npm run start
bash scripts/setup.sh
bash scripts/test-headless.sh
bash scripts/test-visible.sh
```

En Windows usa `scripts/setup.ps1`, `scripts/start.ps1` y `scripts/test-visible.ps1`. La suite genera `qa/reports/report.html` y las capturas correspondientes. Define `CF_BASE_URL` para usar un entorno remoto. La navegación autenticada requiere `CF_QA_EMAIL` y `CF_QA_PASSWORD` de un negocio aislado. La prueba de credenciales inválidas se activa solo con `CF_TEST_NETWORK=1`.

## Tecnologías y documentación

Next.js, React, TypeScript, Lucide, Supabase Auth, PostgreSQL, Storage, Vercel, Selenium y Pytest. Consulta la [arquitectura](docs/arquitectura.md), la [matriz de trazabilidad](docs/matriz-de-trazabilidad.md), los [casos CSV](docs/casos-de-prueba.csv) y la [guía de video](docs/guia-video-demostracion.md).

## Datos académicos

Instituto Tecnológico de las Américas (ITLA). Programación III. Daury Gabriel Robles Mejía, matrícula 2025-2023. Proyecto CommerceFlow v1.0.0.

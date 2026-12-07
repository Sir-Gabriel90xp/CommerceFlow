# Guía de video de demostración

Usa un negocio QA y contactos ficticios. Oculta claves, contraseñas y correos personales antes de iniciar la grabación.

1. Presenta CommerceFlow, el curso Programación III y el objetivo del sistema.
2. Muestra el formulario de registro. Entra con una cuenta de prueba confirmada y abre Resumen.
3. En Inventario registra y edita un producto. Busca por SKU, aplica un filtro y muestra una alerta al llegar al mínimo.
4. Registra un cliente y un proveedor. Crea una compra y comprueba el aumento de existencias.
5. En Punto de venta selecciona cliente, producto, cantidad y descuento. Confirma la venta, abre el comprobante y muestra la descarga. Cancela con un motivo y comprueba la reposición.
6. Registra un gasto. Revisa ingresos, costos y beneficio neto. Cambia el período y exporta las ventas CSV.
7. Muestra la configuración del negocio, roles y auditoría. Demuestra con una cuenta de empleado los módulos disponibles.
8. Ejecuta Selenium en modo visible. Abre `qa/reports/report.html` y las capturas en `qa/reports/screenshots/`.
9. Muestra GitHub, el esquema de Supabase y el dominio en Vercel.

En Windows ejecuta `powershell -ExecutionPolicy Bypass -File scripts/test-visible.ps1` desde la raíz. En macOS o Linux ejecuta `bash scripts/test-visible.sh`. Define `CF_BASE_URL` para la URL de la instancia de pruebas y `CF_QA_EMAIL` y `CF_QA_PASSWORD` solo para la cuenta aislada.

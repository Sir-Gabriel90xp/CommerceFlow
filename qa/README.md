# Pruebas de CommerceFlow

## Recorrido completo en Chrome

Abre CommerceFlow en localhost y deja el servidor en ejecución. En otra terminal, desde la raíz del repositorio en Windows, ejecuta:

```cmd
qa\.venv\Scripts\python.exe qa\run_demo.py
```

El programa pide una cuenta de prueba confirmada y lee la contraseña sin mostrarla. Selenium abre el negocio de demostración y registra clientes, proveedores, productos, compras, ventas y gastos con un identificador único. También verifica los saldos después de cancelar la venta, el comprobante, el archivo CSV, los permisos de administrador y la auditoría. Los registros ficticios permanecen en el negocio de demostración para poder revisar la ejecución.

Chrome ejecuta además las comprobaciones públicas de acceso, formularios y tamaño de pantalla. El informe queda en `qa/reports/reporte-completo.html` y las capturas del recorrido, en `qa/reports/recorrido/`.

## Ejecución individual

Instala `requirements.txt` en un entorno virtual. Ejecuta `python -m pytest --html=reports/report.html --self-contained-html` desde la carpeta `qa`. Agrega `--visible` para mostrar Chrome.

Si el servidor usa otro puerto, configura `CF_BASE_URL` con la URL local. Para ejecutar las pruebas autenticadas directamente con pytest, configura `CF_QA_EMAIL` y `CF_QA_PASSWORD` con una cuenta exclusiva de QA. `database-smoke.sql` crea usuarios y movimientos dentro de una única transacción que revierte los cambios.

Consulta el [plan de pruebas](../docs/03-plan-de-pruebas.md) para estados y cobertura.

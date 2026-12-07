# Pruebas de CommerceFlow

Instala `requirements.txt` en un entorno virtual. Ejecuta `python -m pytest --html=reports/report.html --self-contained-html` desde esta carpeta. Agrega `--visible` para mostrar Chrome.

Usa `CF_BASE_URL` para indicar el destino. Para las pruebas autenticadas, configura `CF_QA_EMAIL` y `CF_QA_PASSWORD` con un negocio exclusivo de QA. La suite Selenium no escribe datos en ese negocio. `database-smoke.sql` crea usuarios y movimientos dentro de una única transacción que revierte los cambios.

Consulta el [plan de pruebas](../docs/03-plan-de-pruebas.md) para estados y cobertura.

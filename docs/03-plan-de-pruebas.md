# 3. Plan de pruebas de CommerceFlow

## 3.1 Requerimientos

El [mapa de trazabilidad](matriz-de-trazabilidad.md) vincula los 25 requerimientos funcionales con sus historias y casos. El [catálogo de pruebas](casos-de-prueba.csv) identifica pasos, resultados esperados, resultados observados y evidencia.

Los criterios no funcionales siguientes proceden del encargo técnico. La numeración corresponde a este plan de pruebas.

| Criterio | Comprobación | Estado inicial |
|---|---|---|
| RNF-01 Seguridad | Probar lectura y escritura entre negocios | Lectura y permisos comprobados en SQL |
| RNF-02 Rendimiento | Medir p95 con un negocio de al menos 1,000 registros | Pendiente |
| RNF-03 Disponibilidad | Abrir el dominio de producción en una sesión anónima | Comprobado |
| RNF-04 Usabilidad | Registrar un producto y completar una venta sin asistencia | Pendiente |
| RNF-05 Diseño adaptable | Medir desbordamiento a 375, 768 y 1,440 px | Selenium preparado |
| RNF-06 Integridad | Repetir transacciones y comprobar existencias | Comprobado en SQL |
| RNF-07 Mantenibilidad | Compilar y comprobar tipos | Comprobado en Vercel |
| RNF-08 Escalabilidad | Medir consultas y paginación con datos de prueba | Pendiente |
| RNF-09 Compatibilidad | Revisar Chrome, Firefox y Edge | Chrome para acceso público |
| RNF-10 Credenciales | Revisar archivos versionados y variables públicas | Revisión de fuentes |
| RNF-11 Errores | Simular un fallo de red y reintentar | Pendiente |
| RNF-12 Entradas | Probar SKU repetido, cantidad, descuento y stock | Cobertura parcial en SQL |
| RNF-13 Accesibilidad | Revisar teclado, foco, contraste y lector de pantalla | Pendiente de auditoría |
| RNF-14 Trazabilidad | Relacionar autor, fecha y operación | Pendiente de comprobación visual |
| RNF-15 Modularidad | Revisar separación entre interfaz, servicios y datos | Revisión de fuentes |

## 3.2 Aceptación y rechazo

Aprobada cuando se observa el resultado esperado con los datos y precondiciones especificados. Fallida cuando el resultado difiere. Bloqueada cuando falta una dependencia para una ejecución iniciada. No ejecutada cuando no se ha iniciado. Las comprobaciones SQL cubren la capa de PostgreSQL.

## 3.3 Herramientas

PostgreSQL ofrece comprobaciones de integridad con reversión. Selenium WebDriver controla Chrome, Pytest configura fixtures y parametriza las pruebas, y pytest-html prepara el reporte. GitHub Actions compila la aplicación y conserva el reporte y las capturas. Las herramientas de desarrollo de Chrome permiten revisar el dominio y la consola.

## 3.4 Cronograma

| Actividad | Orden planificado | Ejecución registrada |
|---|---:|---|
| Preparar entorno y datos aislados | 1 | 6 de diciembre de 2026, hora dominicana |
| Diseñar casos y trazabilidad | 2 | 6 de diciembre de 2026 |
| Ejecutar pruebas de datos y restricciones | 3 | 6 de diciembre de 2026 |
| Compilar y comprobar pantallas públicas | 4 | 6 de diciembre de 2026 |
| Corregir el acceso del dominio | 5 | 6 de diciembre de 2026 |
| Ejecutar Selenium, revisar correos y regresión comercial | 6 | Pendiente de reporte y cuenta aislada |

## 3.5 Plantilla de casos

Cada fila del CSV tiene identificador, historia, requisito, nombre, objetivo, prioridad, condición inicial, entrada, pasos, resultado esperado, resultado obtenido, estado, evidencia y responsable.

## 3.6 Equipo

Daury Gabriel Robles Mejía es el responsable académico. En el contexto individual, como Product Owner define el alcance y ordena necesidades. Como Scrum Master organiza las revisiones y describe impedimentos. Como desarrollador implementa y documenta cambios. Como responsable QA ejecuta, registra resultados y organiza la evidencia.

## 3.7 Automatización

Los Page Objects encapsulan la navegación y los selectores. Las pruebas públicas usan atributos estables y esperas explícitas. Las pruebas autenticadas usan un administrador de un negocio dedicado a QA. Los comprobantes y las transacciones se revisan en el negocio de prueba, y `qa/database-smoke.sql` ejecuta pruebas de integridad dentro de una transacción revertida.

## 3.8 Ejecución y demostración

El script SQL se ejecutó en Supabase y terminó sin excepciones. Cubre importes, existencia insuficiente, idempotencia, reposición, aislamiento y permisos. La verificación manual del dominio de producción mostró inicio de sesión, registro y recuperación. El estado por caso está en el CSV y la ejecución publicada se consulta en GitHub Actions cuando finalice.

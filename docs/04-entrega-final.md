# 4. Demostración y entregables

- [Aplicación de CommerceFlow](https://commerceflow-itla.vercel.app/)
- [Código fuente](https://github.com/Sir-Gabriel90xp/CommerceFlow)
- [Proyecto Supabase](https://supabase.com/dashboard/project/cozwfakccwzvldokeoii)
- [Proyecto Vercel](https://vercel.com/sir-gabriel90xps-projects/commerceflow)
- [Ejecuciones de GitHub Actions](https://github.com/Sir-Gabriel90xp/CommerceFlow/actions)
- [Plan de pruebas](03-plan-de-pruebas.md)
- [Guía para grabar el video](guia-video-demostracion.md)

## Evidencia observada

El dominio público abre la pantalla de inicio de sesión en Chrome. La interfaz permite pasar de inicio de sesión a registro y a recuperación. Supabase registró las migraciones `20261207005811_business_workspace` y `20261207011035_demo_business`. El negocio de demostración se verificó con una cuenta temporal dentro de una transacción revertida. La prueba SQL se ejecutó con roles autenticados y datos revertidos. Vercel registró el primer despliegue como READY y compiló Next.js 15.5.29.

## Alcance de la validación

La recepción de correos de confirmación y recuperación requiere verificación con una dirección QA autorizada. Las pruebas comerciales completas en el navegador requieren una cuenta confirmada de un negocio aislado. Los reportes y capturas de Selenium se generan al ejecutar la suite. El catálogo CSV registra separadamente las verificaciones de datos y las pendientes.

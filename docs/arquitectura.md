# Arquitectura de CommerceFlow

Next.js sirve la interfaz. El cliente de Supabase autentica con correo y contraseña. PostgreSQL autoriza cada lectura y ejecuta las escrituras en una función con permisos por negocio. Storage almacena fotografías y logotipos privados por prefijo de negocio.

```mermaid
erDiagram
    CF_BUSINESSES ||--o{ CF_MEMBERS : autoriza
    AUTH_USERS ||--o{ CF_MEMBERS : pertenece
    CF_BUSINESSES ||--o{ CF_ENTRIES : registra
    AUTH_USERS ||--o{ CF_ENTRIES : opera
    CF_BUSINESSES ||--o{ INVITATIONS : invita
```

`cf_entries` conserva categorías, contactos, gastos, comprobantes, movimientos y auditoría como registros tipados por el campo `kind`. Las ventas y las compras incluyen artículos y valores históricos en su documento JSON. El modelo conserva la tabla inicial `cf_records` y las funciones originales. La auditoría registra el actor, fecha y categoría. La base de datos controla las escrituras mediante RPC.

```mermaid
sequenceDiagram
    participant UI as Punto de venta
    participant RPC as Supabase RPC
    participant DB as PostgreSQL
    UI->>RPC: Artículos, cliente y solicitud
    RPC->>DB: Valida rol y bloquea productos
    DB->>DB: Actualiza existencias y registra venta
    DB-->>UI: Identificador de comprobante
```

Una compra usa el mismo punto transaccional con costo ingresado y suma las cantidades. La cancelación bloquea la venta, exige motivo y repone la mercancía en la misma transacción. Las filas de finanzas usan importes en la moneda que se registró originalmente.

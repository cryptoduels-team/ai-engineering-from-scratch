# Consulta el registro de gastos antes de aceptar más trabajo

**Etapa 4 de 4.** Rust. Planifica unas 2 horas.

Reserva un monto cotizado solo si el gasto más la cotización cabe dentro del límite configurado. Un límite exacto se acepta; una reserva rechazada nunca modifica el libro de cuentas. Este ejemplo es contabilidad de un solo proceso y no promete garantías distribuidas concurrentes.

```figure
pj-token-counter-and-cost-meter-4
```

## Límite de implementación

```rust
pub fn reserve(spent:&mut u64,quote:u64,limit:u64)->Result<u64,Error>
```

Referencia principal: [Referencia oficial](https://doc.rust-lang.org/std/primitive.u64.html#method.checked_mul).

## Caso Orchard resuelto

Antes de programar, repasa [Propiedad y Result en Rust](https://doc.rust-lang.org/book/ch04-00-understanding-ownership.html) y [Tokenizadores](../../../../../phases/10-llms-from-scratch/01-tokenizers/docs/en.md). Completa primero la [etapa 3](../../03-price-with-checked-integers/docs/en.md).

Repite las reservas contra el uso grabado. La primera solicitud de Orchard reserva 600 y liquida 260, liberando 340. Una solicitud posterior que requiere 1.500 queda bloqueada cuando solo quedan 430. El JSON guardado conserva los ids de solicitud y todos los campos de liquidación.

```text
limit=1000
request 1 reserved=600 actual=260 unused=340
request 2 actual=310 -> spent=570
remaining=430; larger reservation -> blocked
```

## Construye e inspecciona

Una liquidación debe registrar el uso real aunque supere la estimación. Marca explícitamente un exceso; no lo ocultes limitando el costo facturado.

Implementa la etapa en tu espacio de trabajo de aprendizaje. Los ayudantes de la CLI son adaptadores provistos e importan tus funciones; no sustituyen la solución de referencia.

```bash
python3 scripts/project_test.py token-counter-and-cost-meter --stage 4 --path learning-artifacts/token-counter-and-cost-meter
```

Cuando aprueben las etapas acumulativas, ejecuta tu artefacto con la muestra original desde la raíz del repositorio:

```bash
python3 learning-artifacts/token-counter-and-cost-meter/usage.py projects/token-counter-and-cost-meter/examples/usage.json --out usage-ledger.json
```

Las tarifas son entradas de fixture explícitas en nanodólares enteros por token, no precios actuales de proveedores. `usage.py` normaliza el uso grabado en JSON y delega la aritmética verificada en Rust. Su libro de cuentas es una repetición secuencial guardada con `--out`; no es un servicio de facturación en vivo ni un almacén de reservas concurrentes.

## Investiga a continuación

¿Qué campos puede reutilizar el planificador de presupuesto para agentes sin confundir una cotización con el uso real?

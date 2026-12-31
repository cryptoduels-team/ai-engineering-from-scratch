# Calcula el precio con enteros verificados

**Etapa 3 de 4.** Rust. Planifica unas 2 horas.

La tarjeta de tarifas del fixture usa nanodólares por token. Cobra la entrada sin caché, la entrada en caché y la salida con tarifas separadas. Cada multiplicación y suma se comprueba contra desbordamiento, y ningún redondeo de punto flotante puede cambiar la factura en silencio.

```figure
pj-token-counter-and-cost-meter-3
```

## Límite de implementación

```rust
pub fn cost(usage:&Usage,rates:&Rates)->Result<u64,Error>
```

Referencia principal: [Referencia oficial](https://doc.rust-lang.org/std/primitive.u64.html#method.checked_mul).

## Caso Orchard resuelto

Antes de programar, repasa [Propiedad y Result en Rust](https://doc.rust-lang.org/book/ch04-00-understanding-ownership.html) y [Tokenizadores](../../../../../phases/10-llms-from-scratch/01-tokenizers/docs/en.md). Completa primero la [etapa 2](../../02-validate-recorded-usage/docs/en.md).

Usa tarjetas de tarifas enteras suministradas en nanodólares por token. Con entrada 2, salida 5 y caché 1, la solicitud grabada cuesta 260 nanodólares. Estas tarifas de fixture no son precios actuales de proveedores.

```text
60 uncached * 2 = 120
40 cached * 1 = 40
20 output * 5 = 100
total=260 nano_dollars
```

## Construye e inspecciona

Multiplica y suma con operaciones `u64` verificadas. No redondees cada componente pasando por dólares en punto flotante.

Implementa la etapa en tu espacio de trabajo de aprendizaje. Los ayudantes de la CLI son adaptadores provistos e importan tus funciones; no sustituyen la solución de referencia.

```bash
python3 scripts/project_test.py token-counter-and-cost-meter --stage 3 --path learning-artifacts/token-counter-and-cost-meter
```

Predice el estado intermedio de arriba y después ejecuta la etapa. Un esqueleto nuevo falla; una ejecución de referencia exitosa no establece la finalización de tu espacio de trabajo de aprendizaje.

## Investiga a continuación

¿Cómo afectaría un desbordamiento a la admisión de presupuesto si la aritmética se envolviera en silencio?

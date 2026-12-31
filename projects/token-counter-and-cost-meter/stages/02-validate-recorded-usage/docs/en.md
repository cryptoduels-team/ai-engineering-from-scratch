# Valida el uso grabado

**Etapa 2 de 4.** Rust. Planifica unas 2 horas.

La entrada en caché es un subconjunto de la entrada, nunca una categoría extra de tokens que se sume dos veces. Un registro de proveedor con la entrada en caché mayor que la entrada total es inválido. Analiza los tres contadores desde un formato de cable explícito separado por comas; rechaza signos y campos ausentes.

```figure
pj-token-counter-and-cost-meter-2
```

## Límite de implementación

```rust
pub fn parse_usage(line:&str)->Result<Usage,Error>
```

Referencia principal: [Referencia oficial](https://doc.rust-lang.org/std/primitive.u64.html#method.checked_mul).

## Caso Orchard resuelto

Antes de programar, repasa [Propiedad y Result en Rust](https://doc.rust-lang.org/book/ch04-00-understanding-ownership.html) y [Tokenizadores](../../../../../phases/10-llms-from-scratch/01-tokenizers/docs/en.md). Completa primero la [etapa 1](../../01-estimate-text-with-a-documented-bound/docs/en.md).

El adaptador JSON lee el uso grabado de entrada/salida y los detalles de entrada en caché. Rust valida la terna correspondiente `input,output,cached`. Los tokens en caché son un subconjunto de los tokens de entrada, no un cargo adicional de entrada.

```text
input_tokens=100; output_tokens=20; cached_tokens=40
wire=100,20,40
uncached input=60
```

## Construye e inspecciona

Rechaza booleanos, valores negativos y conteos en caché superiores a la entrada. Mantén la normalización de la respuesta del proveedor fuera del núcleo aritmético.

Implementa la etapa en tu espacio de trabajo de aprendizaje. Los ayudantes de la CLI son adaptadores provistos e importan tus funciones; no sustituyen la solución de referencia.

```bash
python3 scripts/project_test.py token-counter-and-cost-meter --stage 2 --path learning-artifacts/token-counter-and-cost-meter
```

Predice el estado intermedio de arriba y después ejecuta la etapa. Un esqueleto nuevo falla; una ejecución de referencia exitosa no establece la finalización de tu espacio de trabajo de aprendizaje.

## Investiga a continuación

¿Qué debería pasar cuando una respuesta de proveedor omite el uso de entrada requerido?

# Estima texto con una cota documentada

**Etapa 1 de 4.** Rust. Planifica unas 2 horas.

Cuenta valores escalares Unicode y usa una razón configurable de caracteres por token con división hacia arriba. Este estimador deliberadamente aproximado sirve para una advertencia previa. La admisión exacta posterior usa el uso grabado del proveedor en lugar de fingir que esto es BPE.

```figure
pj-token-counter-and-cost-meter-1
```

## Límite de implementación

```rust
pub fn estimate(text:&str, chars_per_token:u64)->Result<u64,Error>
```

Referencia principal: [Referencia oficial](https://doc.rust-lang.org/std/primitive.u64.html#method.checked_mul).

## Caso Orchard resuelto

Antes de programar, repasa [Propiedad y Result en Rust](https://doc.rust-lang.org/book/ch04-00-understanding-ownership.html) y [Tokenizadores](../../../../../phases/10-llms-from-scratch/01-tokenizers/docs/en.md).

Empieza con una aproximación visible. A cuatro caracteres por token, 21 valores escalares Unicode estiman seis tokens. Es una línea base para planificar antes de llamar al modelo; los conteos reales del proveedor pueden variar según el idioma, la puntuación y el tokenizador.

```text
characters=21; ratio=4
ceil(21/4)=6 estimated tokens
```

## Construye e inspecciona

Usa cociente más una comprobación de resto, evitando el desbordamiento de sumar `ratio-1`. Nunca etiquetes este resultado como el conteo de un tokenizador de proveedor.

Implementa la etapa en tu espacio de trabajo de aprendizaje. Los ayudantes de la CLI son adaptadores provistos e importan tus funciones; no sustituyen la solución de referencia.

```bash
python3 scripts/project_test.py token-counter-and-cost-meter --init learning-artifacts/token-counter-and-cost-meter
python3 scripts/project_test.py token-counter-and-cost-meter --stage 1 --path learning-artifacts/token-counter-and-cost-meter
```

Predice el estado intermedio de arriba y después ejecuta la etapa. Un esqueleto nuevo falla; una ejecución de referencia exitosa no establece la finalización de tu espacio de trabajo de aprendizaje.

## Investiga a continuación

¿Por qué el mismo número de caracteres puede costar distintos conteos de tokens en dos idiomas?

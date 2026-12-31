# Contador de tokens y medidor de costo

Conciliación de uso que explica por qué la facturación real difiere de las estimaciones previas.

Empieza con una aproximación visible. A cuatro caracteres por token, 21 valores escalares Unicode estiman seis tokens. Es una línea base para planificar antes de llamar al modelo; los conteos reales del proveedor pueden variar según el idioma, la puntuación y el tokenizador.

## Empieza con un espacio de trabajo de aprendizaje

[Tokenizadores](../../phases/10-llms-from-scratch/01-tokenizers/docs/en.md), [Compuertas de verificación](../../phases/14-agent-engineering/38-verification-gates/docs/en.md). Base del lenguaje: [Propiedad y Result en Rust](https://doc.rust-lang.org/book/ch04-00-understanding-ownership.html).

Instala Rust (`rustc`) y Python 3.10+. El núcleo usa la biblioteca estándar de Rust; los adaptadores de Python compilan en directorios temporales privados.

```bash
python3 scripts/project_test.py token-counter-and-cost-meter --init learning-artifacts/token-counter-and-cost-meter
python3 scripts/project_test.py token-counter-and-cost-meter --stage 1 --path learning-artifacts/token-counter-and-cost-meter
```

## Ruta de construcción

1. [Estima texto con una cota documentada](stages/01-estimate-text-with-a-documented-bound/docs/en.md)
2. [Valida el uso grabado](stages/02-validate-recorded-usage/docs/en.md)
3. [Calcula el precio con enteros verificados](stages/03-price-with-checked-integers/docs/en.md)
4. [Admite trabajo contra un libro de cuentas](stages/04-admit-work-against-a-ledger/docs/en.md)

## Ejecuta con tus propias entradas

Después de completar las etapas, estos comandos ejecutan el código de tu espacio de trabajo sobre los ejemplos originales de Orchard. Reemplaza las rutas de muestra por tus propios archivos.

```bash
python3 learning-artifacts/token-counter-and-cost-meter/usage.py projects/token-counter-and-cost-meter/examples/usage.json --out usage-ledger.json
```

Para inspeccionar primero la referencia completa, reemplaza `learning-artifacts/token-counter-and-cost-meter` por `projects/token-counter-and-cost-meter/solution` en el mismo comando. Los resultados JSON usan `schema_version: 1`; las rutas y los ejemplos de argumentos son explícitos para que otra herramienta pueda consumirlos.

## Límite de integración

Las tarifas son entradas de fixture explícitas en nanodólares enteros por token, no precios actuales de proveedores. El script de uso del proyecto normaliza el uso grabado en JSON y delega la aritmética verificada en Rust. Su libro de cuentas es una repetición secuencial guardada con la opción de salida; no es un servicio de facturación en vivo ni un almacén de reservas concurrentes.

```bash
python3 scripts/project_test.py token-counter-and-cost-meter --all --solution --strict
python3 scripts/project_test.py token-counter-and-cost-meter --all --path learning-artifacts/token-counter-and-cost-meter --strict
```

El primer comando comprueba la referencia. El segundo comprueba tu implementación. Los ejemplos y pruebas publicados son evidencia de regresión, no una certificación de producción ni un benchmark no visto.

## Referencias principales

- [Referencia oficial](https://doc.rust-lang.org/std/primitive.u64.html#method.checked_mul)

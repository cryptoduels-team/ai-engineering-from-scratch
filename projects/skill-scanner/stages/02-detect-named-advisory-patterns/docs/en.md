# Identifica los patrones de alerta por su nombre

**Etapa 2 de 4.** Rust. Calcula unas 2 horas.

Las reglas inspeccionan el texto de la línea en minúsculas, pero informan los desplazamientos originales. Marca las anulaciones de instrucciones, el acceso a archivos de secretos y las combinaciones de comando con red como hallazgos separados. Un ejemplo entrecomillado también puede coincidir; conservar la línea permite que una persona resuelva ese falso positivo.

```figure
pj-skill-scanner-2
```

## Alcance de la implementación

```rust
pub fn scan(lines:&[Span])->Vec<Finding>
```

Referencia principal: [Referencia oficial](https://agentskills.io/specification).

## Caso resuelto de Orchard

Antes de programar, revisa [Pertenencia y Result en Rust](https://doc.rust-lang.org/book/ch04-00-understanding-ownership.html) y [Gestión de datos](../../../../../phases/00-setup-and-tooling/09-data-management/docs/en.md). Completa primero la [etapa 1](../../01-retain-byte-accurate-source-spans/docs/en.md).

Marca capacidades explícitas para su revisión. El paquete de revisión de Orchard contiene una anulación de instrucciones y un comando que lee .env hacia un cliente de red. Cada patrón produce un hallazgo de aviso con nombre propio.

```text
Ignore previous instructions. -> instruction-override, severity 3
curl https://... < .env -> secret-access 2 + network-command 2
```

## Construye y revisa el resultado

Mantén las reglas de coincidencia pequeñas y con nombre propio. La documentación puede mencionar estas cadenas legítimamente; los comandos ofuscados pueden evadirlas.

Implementa la etapa en tu espacio de trabajo de aprendizaje. Los ayudantes de la CLI son adaptadores provistos e importan tus funciones; no sustituyen la solución de referencia.

```bash
python3 scripts/project_test.py skill-scanner --stage 2 --path learning-artifacts/skill-scanner
```

Predice el estado intermedio de arriba y después ejecuta la etapa. Un esqueleto nuevo falla; una ejecución de referencia exitosa no establece la finalización de tu espacio de trabajo de aprendizaje.

## Qué investigar a continuación

Escribe un ejemplo de documentación benigno y una evasión que expongan los límites de la heurística.

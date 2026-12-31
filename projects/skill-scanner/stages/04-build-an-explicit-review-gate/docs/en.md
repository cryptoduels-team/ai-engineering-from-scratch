# Exige una revisión explícita antes de continuar

**Etapa 4 de 4.** Rust. Calcula unas 2 horas.

Cruzar el umbral solicita una revisión; quedar por debajo del umbral solo significa que estas reglas no cruzaron el umbral configurado. Limita el número de hallazgos, valida todos los fragmentos de origen y emite un informe de texto con números de línea y citas literales. La puerta nunca ejecuta las instrucciones de la habilidad.

```figure
pj-skill-scanner-4
```

## Alcance de la implementación

```rust
pub fn review(text:&str,findings:&[Finding],threshold:u32,max_findings:usize)->Result<String,Error>
```

Referencia principal: [Referencia oficial](https://agentskills.io/specification).

## Caso resuelto de Orchard

Antes de programar, revisa [Pertenencia y Result en Rust](https://doc.rust-lang.org/book/ch04-00-understanding-ownership.html) y [Gestión de datos](../../../../../phases/00-setup-and-tooling/09-data-management/docs/en.md). Completa primero la [etapa 3](../../03-score-distinct-evidence-without-inflation/docs/en.md).

Recorre el paquete de quien llama y emite rutas de archivo, números de línea, desplazamientos en bytes y el origen citado en JSON versionado. El umbral solicita una revisión; quedar por debajo no declara que la habilidad sea segura.

```text
benign bundle -> below-threshold
reviewable bundle -> review-required
findings retain path + exact source slice
```

## Construye y revisa el resultado

Rechaza los enlaces simbólicos y acota el número de archivos y de bytes antes de escanear. Mantén el estado de revisión separado de las comprobaciones de integridad del instalador.

Implementa la etapa en tu espacio de trabajo de aprendizaje. Los ayudantes de la CLI son adaptadores provistos e importan tus funciones; no sustituyen la solución de referencia.

```bash
python3 scripts/project_test.py skill-scanner --stage 4 --path learning-artifacts/skill-scanner
```

Cuando las etapas acumuladas pasen, ejecuta tu artefacto con la entrada de ejemplo original desde la raíz del repositorio:

```bash
rustc --edition=2021 learning-artifacts/skill-scanner/cli.rs -o learning-artifacts/skill-scanner/scanner
learning-artifacts/skill-scanner/scanner projects/skill-scanner/examples/reviewable 3
```

El escáner emite JSON versionado con rutas de archivo, fragmentos exactos de bytes UTF-8 y reglas de aviso. Los patrones explícitos pueden pasar por alto la ofuscación y marcar documentación benigna. below-threshold no significa seguro; el estado del escaneo nunca reemplaza la integridad de la instalación ni la revisión humana.

## Qué investigar a continuación

¿Qué hallazgo recién introducido discutirías antes de aprobar una actualización?

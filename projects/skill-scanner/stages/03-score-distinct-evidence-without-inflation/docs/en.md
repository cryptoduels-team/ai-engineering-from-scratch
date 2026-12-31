# Puntúa cada indicio una sola vez

**Etapa 3 de 4.** Rust. Calcula unas 2 horas.

Cuenta cada regla una sola vez por línea de origen aunque un recolector repita un hallazgo. Suma la severidad con aritmética comprobada. Rechaza las severidades fuera de rango y los desplazamientos imposibles para que los datos malformados del escáner no puedan disfrazarse de puntuación baja.

```figure
pj-skill-scanner-3
```

## Alcance de la implementación

```rust
pub fn risk_score(findings:&[Finding])->Result<u32,Error>
```

Referencia principal: [Referencia oficial](https://agentskills.io/specification).

## Caso resuelto de Orchard

Antes de programar, revisa [Pertenencia y Result en Rust](https://doc.rust-lang.org/book/ch04-00-understanding-ownership.html) y [Gestión de datos](../../../../../phases/00-setup-and-tooling/09-data-management/docs/en.md). Completa primero la [etapa 2](../../02-detect-named-advisory-patterns/docs/en.md).

Un hallazgo gana su severidad una sola vez por regla y línea de origen. Duplicar la misma detección no debe aumentar el riesgo, mientras que dos capacidades distintas en una línea siguen siendo evidencia separada.

```text
line 7 secret-access severity 2, repeated twice -> 2
line 7 network-command severity 2 -> total 4
```

## Construye y revisa el resultado

Deduplica por regla y línea después de validar los rangos y la severidad. Usa suma comprobada para el total.

Implementa la etapa en tu espacio de trabajo de aprendizaje. Los ayudantes de la CLI son adaptadores provistos e importan tus funciones; no sustituyen la solución de referencia.

```bash
python3 scripts/project_test.py skill-scanner --stage 3 --path learning-artifacts/skill-scanner
```

Predice el estado intermedio de arriba y después ejecuta la etapa. Un esqueleto nuevo falla; una ejecución de referencia exitosa no establece la finalización de tu espacio de trabajo de aprendizaje.

## Qué investigar a continuación

¿Por qué ocultaría una segunda capacidad deduplicar solo por línea?

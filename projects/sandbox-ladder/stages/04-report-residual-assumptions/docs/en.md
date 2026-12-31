# Indica qué supuestos quedan por verificar

**Etapa 4 de 4.** Rust. Calcula unas 2 horas.

Devuelve el fixture seleccionado y declara con claridad que no se ha aplicado cumplimiento del sistema operativo. Enumera los residuos de kernel compartido y de red habilitada a partir de los controles seleccionados, y rechaza un perfil que incumpla los requisitos originales. El informe es una entrada para la revisión del despliegue.

```figure
pj-sandbox-ladder-4
```

## Alcance de la implementación

```rust
pub fn plan(n:&Needs,p:&Profile)->Result<String,Error>
```

Referencia principal: [Referencia oficial](https://docs.docker.com/engine/security/).

## Caso resuelto de Orchard

Antes de codificar, revisa [Pertenencia y Result en Rust](https://doc.rust-lang.org/book/ch04-00-understanding-ownership.html) y [Docker para IA](../../../../../phases/00-setup-and-tooling/07-docker-for-ai/docs/en.md). Completa primero la [etapa 3](../../03-select-the-least-costly-sufficient-profile/docs/en.md).

El adaptador opcional de Docker produce una lista de argumentos inspeccionable y solo ejecuta una imagen ya presente en local que elija quien llama. Sus sondas inocuas prueban una escritura denegada en la raíz y la ausencia de una ruta por defecto. No se incluye ninguna implementación de microVM.

```text
--docker-image alpine:local -> command preview
--execute -> docker_probe with observed stdout
shared host kernel remains a residual
```

## Construye y revisa el resultado

Mantén distintos los resultados de policy_simulation y docker_probe. Una sonda exitosa es evidencia solo de esas comprobaciones, no prueba contra una escape de contenedor.

Implementa la etapa en tu espacio de trabajo de aprendizaje. Los ayudantes de la CLI son adaptadores provistos e importan tus funciones; no sustituyen la solución de referencia.

```bash
python3 scripts/project_test.py sandbox-ladder --stage 4 --path learning-artifacts/sandbox-ladder
```

Cuando las etapas acumulativas pasen, ejecuta tu artefacto sobre la entrada de muestra original desde la raíz del repositorio:

```bash
python3 learning-artifacts/sandbox-ladder/cli.py untrusted=true,secrets=true,network=true,host_kernel=false --budget 3
```

La salida predeterminada es una simulación de política. --docker-image previsualiza una invocación; --execute exige una imagen local ya disponible y Docker. Solo se prueban las sondas de escritura en raíz y de ruta por defecto. El adaptador nunca implementa ni verifica un límite de microVM.

## Qué investigar a continuación

Si root_write pasa a estar permitido, ¿qué ajuste del entorno de ejecución inspeccionarías primero?

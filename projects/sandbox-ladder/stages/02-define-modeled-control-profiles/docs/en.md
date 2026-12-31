# Define perfiles de control modelados

**Etapa 2 de 4.** Rust. Calcula unas 2 horas.

Modela como datos los límites de proceso, sistema de archivos, red del contenedor y microVM. El nombre de un perfil no prueba nada por sí solo; empareja cada control requerido con su capacidad booleana. Los perfiles suponen deliberadamente una configuración correcta de quien opera y dejan la verificación del despliegue a un entorno de ejecución real.

```figure
pj-sandbox-ladder-2
```

## Alcance de la implementación

```rust
pub fn profiles()->Vec<Profile>
pub fn satisfies(n:&Needs,p:&Profile)->bool
```

Referencia principal: [Referencia oficial](https://docs.docker.com/engine/security/).

## Caso resuelto de Orchard

Antes de codificar, revisa [Pertenencia y Result en Rust](https://doc.rust-lang.org/book/ch04-00-understanding-ownership.html) y [Docker para IA](../../../../../phases/00-setup-and-tooling/07-docker-for-ai/docs/en.md). Completa primero la [etapa 1](../../01-parse-the-capability-request/docs/en.md).

Los perfiles son capacidades modeladas con costos ilustrativos. Un límite de proceso no tiene aislamiento de sistema de archivos ni de red en este modelo; el perfil de contenedor modela ambos pero comparte el kernel del host.

```text
process: filesystem=false, network=false, kernel=false
container: filesystem=true, network=true, kernel=false
```

## Construye y revisa el resultado

Prueba los requisitos de forma independiente. Un costo bajo es irrelevante cuando falta una capacidad requerida.

Implementa la etapa en tu espacio de trabajo de aprendizaje. Los ayudantes de la CLI son adaptadores provistos e importan tus funciones; no sustituyen la solución de referencia.

```bash
python3 scripts/project_test.py sandbox-ladder --stage 2 --path learning-artifacts/sandbox-ladder
```

Predice el estado intermedio de arriba y después ejecuta la etapa. Un esqueleto nuevo falla; una ejecución de referencia exitosa no establece la finalización de tu espacio de trabajo de aprendizaje.

## Qué investigar a continuación

¿Por qué el modelo no es evidencia de que un contenedor en ejecución tenga estos ajustes?

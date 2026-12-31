# Analiza la solicitud de capacidades

**Etapa 1 de 4.** Rust. Calcula unas 2 horas.

Representa el modelo de amenaza con cuatro booleanos explícitos: código no confiable, host con secretos, red denegada y separación de kernel requerida. Rechaza las claves desconocidas y los valores booleanos ambiguos. Un evaluador de políticas es tan útil como la solicitud que de verdad entendió.

```figure
pj-sandbox-ladder-1
```

## Alcance de la implementación

```rust
pub fn needs(text:&str)->Result<Needs,Error>
```

Referencia principal: [Referencia oficial](https://docs.docker.com/engine/security/).

## Caso resuelto de Orchard

Antes de codificar, revisa [Pertenencia y Result en Rust](https://doc.rust-lang.org/book/ch04-00-understanding-ownership.html) y [Docker para IA](../../../../../phases/00-setup-and-tooling/07-docker-for-ai/docs/en.md).

Escribe el requisito de amenaza como booleanos antes de elegir un entorno de ejecución. Aquí network=true significa que se exige denegar la red, y host_kernel=true significa que se exige un kernel separado. Ninguno de los dos nombres concede acceso.

```text
untrusted=true,secrets=true,network=true,host_kernel=false
required: filesystem boundary + denied network
```

## Construye y revisa el resultado

Rechaza las claves duplicadas y los valores distintos de true/false exactos. No adivines qué significa network=yes.

Implementa la etapa en tu espacio de trabajo de aprendizaje. Los ayudantes de la CLI son adaptadores provistos e importan tus funciones; no sustituyen la solución de referencia.

```bash
python3 scripts/project_test.py sandbox-ladder --init learning-artifacts/sandbox-ladder
python3 scripts/project_test.py sandbox-ladder --stage 1 --path learning-artifacts/sandbox-ladder
```

Predice el estado intermedio de arriba y después ejecuta la etapa. Un esqueleto nuevo falla; una ejecución de referencia exitosa no establece la finalización de tu espacio de trabajo de aprendizaje.

## Qué investigar a continuación

¿Qué requisito adicional haría insuficiente a un contenedor de kernel compartido?

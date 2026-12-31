# Selecciona el perfil suficiente menos costoso

**Etapa 3 de 4.** Rust. Calcula unas 2 horas.

Filtra los perfiles insuficientes antes de comparar costos. Respeta el techo de costo configurado, desempata por nombre y devuelve un error explícito de que no hay perfil adecuado. Nunca rebajes un control de aislamiento requerido solo porque el presupuesto es demasiado pequeño.

```figure
pj-sandbox-ladder-3
```

## Alcance de la implementación

```rust
pub fn select(n:&Needs,candidates:&[Profile],budget:u32)->Result<Profile,Error>
```

Referencia principal: [Referencia oficial](https://docs.docker.com/engine/security/).

## Caso resuelto de Orchard

Antes de codificar, revisa [Pertenencia y Result en Rust](https://doc.rust-lang.org/book/ch04-00-understanding-ownership.html) y [Docker para IA](../../../../../phases/00-setup-and-tooling/07-docker-for-ai/docs/en.md). Completa primero la [etapa 2](../../02-define-modeled-control-profiles/docs/en.md).

El perfil suficiente más barato puede superar el presupuesto permitido. Cuando se exige separación de kernel, el presupuesto 4 no puede degradarse en silencio a un contenedor que cuesta 3.

```text
kernel separation required; candidates costs 1,2,3,5
budget 4 -> no sufficient profile
budget 5 -> microvm-fixture
```

## Construye y revisa el resultado

Filtra primero por capacidades, después por costo y después por un orden estable de nombres. Devuelve un error de límite si el conjunto restante está vacío.

Implementa la etapa en tu espacio de trabajo de aprendizaje. Los ayudantes de la CLI son adaptadores provistos e importan tus funciones; no sustituyen la solución de referencia.

```bash
python3 scripts/project_test.py sandbox-ladder --stage 3 --path learning-artifacts/sandbox-ladder
```

Predice el estado intermedio de arriba y después ejecuta la etapa. Un esqueleto nuevo falla; una ejecución de referencia exitosa no establece la finalización de tu espacio de trabajo de aprendizaje.

## Qué investigar a continuación

¿Qué debería cambiar cuando dos perfiles suficientes tienen el mismo costo modelado?

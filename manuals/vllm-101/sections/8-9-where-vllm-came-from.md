# De dónde viene vLLM

> Esta página explica el proyecto de Berkeley, el cambio de V0 a V1, y la gobernanza del proyecto.

El vLLM que instalas hoy es el segundo engine con el mismo nombre. Al terminar esta sección puedes decir dónde empezó el proyecto, por qué reescribió su engine, y quién decide su dirección ahora.

## Un proyecto de Berkeley con una idea

El repositorio empezó el 2023-02-09 en la Universidad de California, Berkeley, con commits de Woosuk Kwon. El primer release público, v0.1.0, llegó el 2023-06-20, junto con un post de blog que introdujo PagedAttention. El paper sobre la misma idea apareció en SOSP 2023.

La idea era guardar la caché KV en bloques de tamaño fijo, igual que un sistema operativo guarda memoria en páginas. Un servidor podía entonces contener más peticiones en una GPU, y las peticiones podían compartir bloques. Los primeros usuarios lo corrían detrás de Chatbot Arena y las demos de Vicuna del equipo de LMSYS.

## Funciones en el primer engine

Entre 2023 y 2025, el primer engine ganó la mayoría de las funciones que cubre este manual:

| Release | Fecha | Qué agregó |
|---|---|---|
| v0.3.0 | 2024-01-31 | multi-LoRA experimental, caché de prefijos experimental, y una caché KV en FP8 |
| v0.4.0 | 2024-03-30 | caché de prefijos automática, y early chunked prefill y decodificación especulativa |
| v0.6.0 | 2024-09-04 | unas dos veces el rendimiento de v0.5.3 con la configuración por defecto, un procesador de salida asíncrono, y un scheduler de multi-paso opcional |

Nuestra lectura: cada función entró en un diseño que no la había planeado, y el código creció más difícil de cambiar.

## La reescritura

El equipo construyó un segundo engine, llamado V1. Sus metas eran una base de código simple y modular, casi nada de overhead de CPU, y las optimizaciones principales encendidas por defecto. V1 apareció para pruebas en v0.7.0 el 2025-01-27, con torch.compile encendido por defecto. Se volvió el engine por defecto en v0.8.0 el 2025-03-18. El release v0.11.0 del 2025-10-02 eliminó el engine anterior.

Las ideas de las otras páginas de la Parte 8 vienen de esta reescritura. Un presupuesto de tokens reemplazó los paths de prefill y decode. Chunked prefill y caché de prefijos se volvieron el valor por defecto. La separación de procesos puso al scheduler en su propio proceso. Model Runner V2 reconstruyó después el model runner, del que el equipo dijo que tenía errores de diseño.

## Releases ahora

Hasta v0.11, un nuevo release menor venía cada uno a cinco meses. Desde v0.12.0 en diciembre de 2025, un nuevo release menor viene cada dos semanas más o menos. Para 2026-10-18 el proyecto había publicado 108 releases en GitHub. Cada release cambia los valores por defecto y elimina flags obsoletos, así que una receta de hace unos meses puede estar equivocada hoy. Este manual fija 0.31.0 por esa razón.

## Quién lo corre

El proyecto inició el proceso de incubación en la LF AI and Data Foundation en julio de 2024. El 2025-05-07 se volvió un proyecto hospedado de la PyTorch Foundation. Cinco maintainers líderes y 55 committers activos revisan cambios. Las empresas aportan ingenieros al proyecto. Red Hat trajo al equipo de Neural Magic cuando compró esa empresa en enero de 2025.

El ritmo tiene un costo que el proyecto discute en público. En septiembre y octubre de 2026, dos RFCs del proyecto dijeron que la revisión no alcanza para el número de pull requests. Uno propuso un rol de reviewer. El otro propuso evaluaciones (evals) y benchmarks que los contribuidores corren en sus propias GPUs, para que un pull request llegue con su evidencia.

```takeaways
- vLLM empezó en Berkeley en 2023 con PagedAttention, la idea de una caché KV paginada.
- El V1 engine reemplazó al primer engine entre v0.7.0 y v0.11.0.
- Un nuevo release menor viene cada dos semanas más o menos, así que fija la versión que pruebas.
```

Sources: the GitHub release list of vllm-project/vllm (fetched 2026-10-22), the commit history of vllm-project/vllm (2023-02-09), the vLLM launch blog post vLLM: Easy, Fast, and Cheap LLM Serving with PagedAttention (2023-06-20), the PagedAttention paper Efficient Memory Management for Large Language Model Serving with PagedAttention (arXiv 2309.06180, SOSP 2023), the release notes for v0.1.0, v0.3.0, v0.4.0, v0.6.0, v0.7.0, v0.8.0, v0.11.0, and v0.12.0, the vLLM blog post vLLM V1: A Major Upgrade to vLLM's Core Architecture (2025-01-27), the vLLM blog post vLLM's Open Governance and Performance Roadmap (2024-07-25), the PyTorch Foundation post PyTorch Foundation Welcomes vLLM as a Hosted Project (2025-05-07), the Red Hat press release Red Hat Completes Acquisition of Neural Magic to Fuel Optimized Generative AI Innovation Across the Hybrid Cloud (2025-01-13), vLLM documentation at v0.31.0 (docs/governance/process.md, docs/governance/committers.md, docs/design/model_runner_v2.md), vLLM issues 58253 and 61698.
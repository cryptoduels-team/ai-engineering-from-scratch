# De dónde viene Miles

> Miles empezó como una copia de slime en octubre de 2025 y ha crecido sus propias features desde entonces, así que lee sus propias release notes.

Miles tiene más sentido cuando conoces su origen. Empezó como una copia de slime, un framework de RL del equipo GLM en Zhipu. Aún comparte la mayor parte de su diseño con slime.

Al terminar esta sección puedes explicar cómo se relaciona Miles con slime, y qué significa eso cuando actualices.

## slime primero

slime empezó en junio de 2025. Unió un entrenador Megatron a motores de rollout SGLang, con un buffer de datos entre ellos para generación de datos personalizada. El equipo GLM lo usa para entrenar sus modelos GLM con aprendizaje por refuerzo, desde GLM-4.5 en adelante.

## La separación

| Fecha | Evento |
|---|---|
| 2025-10-05 | el último commit que slime y Miles comparten |
| 2025-10-09 | el repositorio de Miles empieza desde una copia del historial de slime |
| 2025-11-19 | el primer post público de Miles, del equipo de RadixArk |
| 2026-08-18 | Miles v0.1.0 |
| 2026-09-26 | Miles v0.1.1 |
| 2026-10-09 | Miles v0.1.2, y slime v0.4.0 el mismo día |

RadixArk es una empresa que construye sobre SGLang y dice que seguirá invirtiendo en él. Su primer post dijo que Miles se enfocaría en hardware nuevo, RL de mixture-of-experts grande y estabilidad en producción. También dijo que la mayoría de las adiciones volverían a slime.

## Qué tan separados han crecido

Al 2026-10-20, Miles tenía unos 2,500 commits que slime no tiene, y slime unos 1,200 que Miles no tiene. Las features que Miles tiene y slime no, a esa fecha:

- Un tercer backend de entrenador, torchtitan, junto a Megatron y FSDP.
- Transferencia de pesos por RDMA, y un driver de actualización compartido por cada método de transferencia.
- Un session server que pasa tokens hacia dentro y hacia fuera para turns de agente.
- Recetas de entrenamiento MXFP8, NVFP4 e INT4.
- Entrenamiento multi-LoRA.
- Un backend experimental de Kubernetes, y un inyector de fallas para sus pruebas.

slime también fue su propio camino. Su v0.3.0 agregó un módulo de agente. Su v0.4.0 conservó solo los modos síncrono y fully async, y agregó su propio almacenamiento para datos de rollout.

## Qué significa esto para ti

- **Lee las release notes de Miles, no las de slime.** Una flag que existe en slime puede diferir en Miles, y viceversa.
- **Usa el SGLang dentro de la imagen.** Miles corre un SGLang con parches con hooks para RL. Un release normal de SGLang no los tiene todos.
- **Fija la imagen.** Miles mergeó cientos de pull requests en cada ciclo de release. La etiqueta `latest` se mueve, así que registra el digest de cada ejecución, como muestra [la sección 6.4](#s-pick-an-image).

```takeaways
- Miles empezó como una copia de slime en octubre de 2025, y los dos ahora difieren en muchas features.
- Usa la compilación de SGLang dentro de la imagen de Miles, no un release normal de SGLang.
- Lee las release notes de Miles y fija el digest de la imagen antes de una actualización.
```

Sources: Miles and slime repositories and release notes; Miles launch post, 2025-11-19; Miles v0.1 post, 2026-08-18; slime README.
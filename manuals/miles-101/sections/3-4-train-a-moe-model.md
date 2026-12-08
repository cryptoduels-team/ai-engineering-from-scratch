# Entrena un modelo mixture-of-experts con routing replay

> El routing replay hace que el entrenador use los mismos expertos que eligió el motor, así que los dos lados concuerdan en qué pesos usó cada token.

En un modelo mixture-of-experts, un router elige unos pocos expertos para cada token. El motor y el entrenador ejecutan ese router por separado. Una diferencia numérica mínima puede hacer que elijan expertos distintos para el mismo token, y entonces computan ese token con pesos distintos.

Al terminar esta sección puedes decidir cuándo activar el routing replay y qué vigilar cuando lo hagas.

No hemos ejecutado un modelo mixture-of-experts con Miles en nuestro GB10. Esta página viene del código fuente y las release notes de Miles.

## Por qué la brecha es peor en un modelo MoE

En un modelo denso, la brecha entre los dos lados viene de pequeñas diferencias de redondeo. En un modelo MoE, el mismo redondeo puede voltear una elección de experto. Una elección volteada es una diferencia grande. El token pasa por otros pesos, y su probabilidad puede cambiar mucho.

Así que un run MoE puede mostrar una brecha más grande que un modelo denso, incluso cuando las partes densas del modelo concuerdan bien.

## Activa el routing replay

La flag funciona solo para modelos MoE. Agrégala con `MILES_EXTRA_ARGS`, como en [la sección 1.1](#s-run-grpo-on-one-gpu-add-flags-to-a-run). Los modelos Qwen MoE son demasiado grandes para entrenamiento completo en una máquina de 128 GB, como muestra [la sección 2.1](#s-pick-a-model-size). Nuestro lanzador inicia una GPU, así que usa un lanzador dimensionado para tus GPU, y pasa la misma flag:

```bash
-e MILES_EXTRA_ARGS="--use-rollout-routing-replay"
```

**Routing replay:** el motor registra los expertos que eligió para cada token durante el rollout. El entrenador usa esos mismos expertos en su pasada hacia adelante. La flag funciona solo para modelos MoE.

Algunos modelos necesitan una configuración de motor pareja. Las notas de Miles para GLM-5.3-Flash piden `--sglang-moe-runner-backend triton` con replay.

## Lo que reporta el equipo de Miles

El equipo de Miles ejecutó jobs MoE colocitados con routing replay en 8 nodos de 4 GPU GB300. Sus release notes de v0.1.1 dan la brecha por token para cada modelo. [Las fuentes](#s-ref-sources) listan las notas y el paper de routing replay.

| Modelo | Pasos | Brecha con replay | Reward |
|---|---|---|---|
| Qwen3.8-Flash-Next | 5 | 0.0083 a 0.0131 | 0.47 a 0.75 |
| GLM-5.3-Flash | 3 | 0.0085 a 0.0098 | 0.50 a 0.72 |

La página de GLM-5.3-Flash de la documentación de Miles reporta un run más largo en 16 nodos de 4 GPU GB300. Su brecha fue 0.0068 a 0.0106 sobre los primeros 11 pasos.

Estos son runs cortos en hardware que no tenemos. Léelos como el rango que alcanza una configuración que funciona, no como una promesa para tu modelo.

## Un límite conocido

Si el motor pausa una petición y luego la hace prefill de nuevo bajo pesos nuevos, el segundo prefill puede sobrescribir las rutas registradas. Un issue abierto de Miles rastrea esto. Si usas un modo de pausa que retira peticiones, comprueba la brecha después de cada actualización de pesos.

```takeaways
- Activa el routing replay en cada run mixture-of-experts.
- Lee la brecha por paso, y compárala con un run sin replay.
- Comprueba la configuración de motor que tu modelo necesita con replay.
```

Sources: Miles routing replay arguments and release notes v0.1.1 at main 08752a12; Miles GLM-5.3-Flash model documentation; Rollout Routing Replay paper, arXiv 2510.11370; Miles issue 3277.
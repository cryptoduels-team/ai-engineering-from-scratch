# Cuándo elegir Substrate

> Elige Substrate cuando muchos agentes solo de CPU están inactivos la mayor parte del tiempo y deben guardar estado, y cuando puedes operar Postgres y llamar a suspend tú mismo.

Ejecutas 400 sesiones de agente al día, un pod por cada una. La mayoría de esos pods esperan a que una persona escriba. Tu cuenta de nodos crece con el número de sesiones, y alguien pregunta si Agent Substrate lo recortaría. La respuesta verdadera depende de cinco hechos sobre tus agentes y tu equipo.

Al terminar esta sección puedes decidir entre Substrate, un pod por agente, una sandbox por sesión, y una sandbox hospedada. También puedes declarar cuánto te cuesta Substrate, con el número detrás de cada costo.

Un límite de esta sección va primero. Ejecutamos Substrate y kagent. No ejecutamos las otras opciones, así que su comportamiento aquí viene de su propia documentación, y no damos tiempos para ellas.

## Lo que Substrate te da

**Muchos actores con estado en pocos pods worker.** Un actor suspendido no usa CPU ni memoria en un worker. Usa solo los bytes de su snapshot. En nuestro run con kagent, un pod worker sirvió cada Session del cluster, y ejecutó 16 actores a la vez.

**Snapshot y resume.** Un actor conserva su memoria o sus archivos a través del tiempo inactivo, y la primera petición después del tiempo inactivo lo restaura. El cliente no necesita código especial para esa petición. Espera un poco más.

**Una política de egress y una credencial por actor.** Cada actor tiene su propia lista de hosts permitidos. El gateway pone la API key en la petición, así que la key nunca está dentro de la sandbox. Un pod por agente te da una NetworkPolicy y un Secret montado, y ninguno tiene esas dos propiedades.

**Sin API de Kubernetes en la ruta de petición.** Con kube-apiserver caído por 86 s, cada petición a un actor en ejecución fue servida.

## Lo que Substrate te cuesta

**Postgres y `ate-api-server` están en cada ruta de petición.** Cuando uno de los dos está caído, las peticiones a actores fallan, también a actores que están en ejecución. [Cuándo una dependencia está caída](#s-when-a-dependency-is-down) tiene la línea de tiempo.

**Medimos** esto en un guest de servidor x86 con 16 vCPU y 23 GB, con una petición por segundo. Con Postgres caído por 61 s, las peticiones a un actor en ejecución fallaron desde el primer segundo. Con `ate-api-server` caído por 60 s, fallaron desde el segundo 6.

**Tú eres dueño de suspend y del scaling.** Substrate nunca suspendió a un actor inactivo en nuestro run. Se quedó en `ACTOR_STATE_RUNNING` en cada muestra de una espera de 900 s. Algo que tú ejecutas debe llamar a `SuspendActor`, y algo debe agregar workers cuando el pool está lleno. En un pool lleno, una petición esperó 5.06 s y luego recibió un 503.

**El tiempo de resume crece con la memoria.** La cifra publicada de menos de 500 ms viene sin tamaño de actor. En nuestra máquina de pruebas se sostuvo hasta unos 200 MiB.

**Medimos** el resume contra la memoria que sostiene un actor, en un guest de servidor x86 con 24 vCPU y 47 GB. Desde la copia de nodo, la mediana de 10 resumes fue 0.22 s a 0 MiB y 0.47 s a 200 MiB. A 1000 MiB fue 2.16 s. Desde el object store, la mediana de 5 resumes fue 0.96 s a 200 MiB y 4.68 s a 1000 MiB.

**Un snapshot no es seguro de inmediato.** Después del suspend por defecto, el snapshot está en un nodo por 5 minutos antes de la subida. Pierde esa copia de nodo, y el actor queda en `ACTOR_STATE_CRASHED` hasta que lo reviertas. Las llamadas desde el último snapshot subido se pierden.

**Tú eres dueño de la recuperación de una pérdida de nodo.** Substrate no mueve a un actor fuera de un nodo que se detiene, y no mueve los pods del pool de vuelta a un nodo que regresa. Tu runbook debe hacerlo, y un comando equivocado durante la caída lo empeora.

**Medimos** 13 casos de paro de nodo en un segundo guest de servidor x86 (16 vCPU, 23 GB), una vez cada uno, en un cluster con dos nodos worker. Ningún actor salió del nodo detenido por sí solo. Un actor nuevo desde un tag que existía antes del paro sirvió su primera petición después de 1.2 s, en 3 de 3 rescates. Un `revert` liberó a un actor tranquilo en 7.1 s, y un `revert` en cualquier otra situación dejó al actor en `ACTOR_STATE_REVERTING`. Después de una caída de más de 6 minutos, el nodo que regresó no tenía pod del pool en 7 de 7 regresos. [Cuándo una dependencia está caída](#s-when-a-dependency-is-down) tiene el runbook.

Un pod por agente no tiene este costo en la misma forma. Con un Deployment o un StatefulSet, Kubernetes inicia un pod nuevo en otro nodo, y el estado en memoria se pierde con el viejo. Con Substrate el estado puede sobrevivir, si hiciste un tag o un suspend síncrono, y si tu operador sigue el runbook.

**Sin GPU.** En v1.0.0 un actor no puede usar una GPU.

**Workers privilegiados.** El pod worker de nuestra instalación de kagent corría como root, con las capabilities `SYS_ADMIN` y `NET_ADMIN`. Un namespace con una pod security policy estricta rechaza un pod así.

## La decisión

```figure
id: fig-7-4
kind: decision
title: cinco preguntas que deciden si Substrate sirve
claim: Substrate sirve solo cuando las cinco respuestas son sí, y cada no nombra una opción más simple que sirve mejor.
caption: Lee de arriba abajo. La línea bajo cada pregunta es el hecho o el run detrás de ella. Un no sale a la columna de la derecha, a una opción más simple. Cinco respuestas sí terminan en Agent Substrate. De capture/lab/summary/resume-x86.json, capture/lab/summary/dependency-loss-x86.json, capture/lab/summary/failures-x86.json, capture/lab/summary/kagent-turns-x86.json, y la documentación de cada alternativa.
```

1. **¿El agente corre solo en CPU?** Si necesita una GPU, Substrate no puede ejecutarlo.
2. **¿Está el agente inactivo la mayor parte del tiempo?** Un actor ocupado sostiene su capacidad de worker todo el día, y no ahorras nada.
3. **¿Debe el estado vivir más que el tiempo inactivo?** Si cada sesión empieza limpia, no necesitas un snapshot.
4. **¿Puedes operar Postgres?** La pregunta incluye un object store, un control plane, y un DaemonSet privilegiado.
5. **¿Algo llama a `SuspendActor`?** Sin un llamador, cada actor corre hasta que el pool se llena.

## Las opciones más simples

| Comportamiento | Substrate | Un pod por agente | Una sandbox por sesión | Una sandbox hospedada |
|---|---|---|---|---|
| Costo de un agente inactivo | los bytes de un snapshot | la CPU y la memoria de su pod | nada después de borrar el pod | el precio del servicio |
| Estado a través del tiempo inactivo | memoria o archivos | todo, mientras el pod vive | archivos en un volumen | fijado por el servicio |
| Primera petición después de inactivo | un resume | sin retraso | un arranque de pod | fijado por el servicio |
| En la ruta de petición | Postgres y `ate-api-server` | nada extra | nada extra | el servicio |
| Quién suspende | tú, o un harness | nadie | tú, o un controller | el servicio |
| Credenciales | puestas en el gateway de egress | montadas en el pod | montadas en el pod | fijado por el servicio |
| GPU | no | sí | sí | fijado por el servicio |

**Un pod simple por agente** sirve para un agente que trabaja la mayor parte del tiempo o necesita una GPU. También sirve para un agente que necesita una especificación de pod completa con sidecars. Una flota pequeña es el tercer caso. Nuestra instalación kind ejecutó unas dos docenas de pods antes del primer actor. Unos cuantos agentes no repagan eso.

**Una sandbox por sesión, sin snapshot,** sirve para sesiones cortas que guardan estado en archivos o fuera de la sandbox. El proyecto de código abierto `kubernetes-sigs/agent-sandbox` hace esto. Crea un pod por cada sandbox a través de recursos de Kubernetes y mantiene un pool de pods calientes. Una pausa en ese proyecto borra el pod y conserva el disco, así que la memoria del proceso se pierde. Ejecuta pods GPU y especificaciones de pod completas, y Substrate no hace ninguna de las dos.

**Una sandbox hospedada** sirve para un equipo que quiere una API y ningún cluster. Renuncias al control del control plane, y no obtienes Postgres que operar. Google anunció un servicio así, Agent Compute Engine, el 2026-10-22. No estaba abierto para uso el 2026-11-12.

Dos proyectos de código abierto más se sientan junto a Substrate y no lo reemplazan. NVIDIA OpenShell comprueba qué puede tocar un agente, con controles del kernel y una comprobación de política en egress. Su README no describe snapshot de memoria. kagent es un harness encima de Substrate, y [kagent 1.0 en Substrate](#s-kagent-on-substrate) muestra lo que agrega. El sitio del proyecto nombra un segundo sistema construido sobre Substrate, Agent Executor de Google. Ejecuta una tarea como un actor y no envía el suspend por ti. Ejecutamos un commit de él en Substrate v1.0.0 sin modelo, y [Agent Executor en Substrate](#s-agent-executor) tiene el run.

## Nuestra recomendación para cada situación

| Tu situación | Elige | Por qué |
|---|---|---|
| Cientos de agentes de chat o código, solo CPU, inactivos la mayor parte del día | Substrate con un harness como kagent | Un worker sirvió cada Session en nuestro run. Un turno pagó unos 0.5 s de resume y suspend. |
| Los mismos agentes, y aún sin harness | Substrate, después de escribir al llamador de suspend | Nunca se suspende a un actor inactivo por ti. |
| Agentes que sostienen 1 GiB de memoria y deben responder en menos de 1 s después de inactivos | pods, o snapshots files-only | Un resume a 1000 MiB tomó 2.16 s desde el nodo y 4.68 s desde el object store. |
| Agentes que necesitan una GPU | un pod por agente | Substrate no tiene GPU en v1.0.0. |
| Menos de unas cuantas docenas de agentes | un pod por agente | El control plane es más grande que la flota. |
| Sesiones cortas de ejecución de código sin estado que guardar | una sandbox por sesión | No necesitas snapshot, así que no necesitas object store. |
| Sin equipo para Postgres y un control plane | una sandbox hospedada | Ambos están en cada ruta de petición. |
| Una regla por cada modelo o cada herramienta | Substrate y un segundo gateway | La política de egress se detiene en hosts, puertos, y un header. Ver [agentgateway con Substrate](#s-agentgateway). |
| Estado que no debe perder los últimos 5 minutos | Substrate con el suspend síncrono | El suspend por defecto sube después. El suspend síncrono hace durable el snapshot, y no más. Ver [SuspendActor y ResumeActor](#s-suspendactor-and-resumeactor). |

La última fila es sobre datos, y no sobre disponibilidad. Un suspend síncrono pone el snapshot en el object store antes de que la llamada regrese. No hace disponible al actor después de una pérdida de nodo o un cordon. También protege solo lo que el actor sostenía en ese suspend. El trabajo después del siguiente resume queda expuesto hasta el siguiente suspend síncrono, así que suspende tan seguido como pida tu límite de pérdida.

**Medimos** esto en un segundo guest de servidor x86 (16 vCPU, 23 GB), en un cluster con dos nodos worker, un run para cada caso. Un actor que suspendimos con `--mode sync` se quedó ligado a su nodo. Se restauró en ese nodo mientras el nodo estaba con cordon. Cuando el nodo se detuvo, sus peticiones fallaron, y se convirtió en `ACTOR_STATE_CRASHED` 5 min 44 s después del comando de paro. El otro nodo tuvo workers libres todo el tiempo.

Un drain es la excepción. Después de `kubectl drain`, 3 de 3 actores suspendidos se restauraron en el otro nodo en su siguiente petición, y 2 de 2 actores en ejecución crashed. [Placement](#s-placement) tiene estos casos, y [Cuándo una dependencia está caída](#s-when-a-dependency-is-down) tiene lo que el operador debe hacer en cada uno.

Nuestra vista después de estos runs: Substrate en v1.0.0 hace lo que dice para actores pequeños, inactivos, y solo de CPU. Con kagent, no necesitas código de suspend propio. Es un segundo control plane con su propia base de datos. Adopta Substrate cuando la capacidad inactiva que liberes valga más que el trabajo de operar ese control plane.

```takeaways
- Cuenta tus agentes inactivos y su memoria antes de comparar costos.
- Elige un pod por agente cuando el agente necesite una GPU o esté ocupado todo el día.
- Nombra al llamador de SuspendActor antes de instalar Substrate.
- Mide el tiempo de resume al tamaño de memoria de tu agente real.
- Planea quién opera Postgres, porque cada petición depende de él.
- Usa el suspend síncrono para hacer durable un snapshot, y planea una acción del operador para una pérdida de nodo.
- Cuenta un runbook de pérdida de nodo y tags para actores importantes como parte del precio de Substrate.
```

Sources: capture/lab/summary/node-drain-x86.json, capture/lab/summary/node-loss-x86.json, capture/lab/P-node-loss/10-a-quiet-revert.tsv, capture/lab/P-node-loss/80-tag-rescue.tsv, capture/lab/summary/resume-x86.json, capture/lab/summary/dependency-loss-x86.json, capture/lab/summary/failures-x86.json, capture/lab/summary/parking-x86.json, capture/lab/summary/kagent-turns-x86.json, capture/lab/summary/timers-x86.json, capture/lab/B-lifecycle/10-trace.tsv, capture/lab/D-durability/30-local-loss.tsv, capture/lab/E-dependency-loss/20-analysis.txt, capture/lab/I-capacity/01-unplanned-full-pool-503.tsv, capture/lab/A-quickstart/60-state.log, capture/lab/K-kagent/inventory/worker-pod-spec.json, capture/lab/K-kagent/parallel/workers-during.txt, capture/lab/L-gaps/multinode/60-sticky-cordon.tsv, capture/lab/L-gaps/multinode/70-stop-after-upload.tsv; Agent Substrate v1.0.0 documentation (architecture, API guide); Google Cloud documentation "Plan an architecture for AI agent workloads on GKE", read 2026-11-12; kubernetes-sigs/agent-sandbox v1.0.10 README and roadmap; NVIDIA OpenShell v0.1.8 README; Google Cloud blog posts on Agent Compute Engine, 2026-10-22 and 2026-10-23.
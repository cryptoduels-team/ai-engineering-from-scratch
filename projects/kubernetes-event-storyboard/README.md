# Guion gráfico de eventos de Kubernetes

Ayuda a un ingeniero de guardia a inspeccionar eventos exportados de Kubernetes e instantáneas de cargas de trabajo. Agrupa los eventos repetidos, distingue el momento de observación del momento de ocurrencia y enlaza cada investigación sugerida con la identidad del objeto y la revisión del despliegue. Exporta una línea de tiempo HTML y un paquete de contexto JSON redactado para un asistente.

Solo la biblioteca estándar. Cuatro etapas, unas ocho horas. Las implementaciones en Go y TypeScript son ejercitadas por el calificador.

## Constrúyelo

1. [Analiza instantáneas de eventos y cargas de trabajo](stages/01-parse-snapshots/docs/en.md)
2. [Agrupa repeticiones sin perder marcas de tiempo](stages/02-group-occurrences/docs/en.md)
3. [Conecta la evidencia con las revisiones de la carga de trabajo](stages/03-connect-revisions/docs/en.md)
4. [Exporta un paquete de contexto redactado para el asistente](stages/04-export-storyboard/docs/en.md)

```bash
python3 scripts/project_test.py kubernetes-event-storyboard --init /tmp/kubernetes-event-storyboard-work
python3 scripts/project_test.py kubernetes-event-storyboard --stage 1 --path /tmp/kubernetes-event-storyboard-work --strict
python3 scripts/project_test.py kubernetes-event-storyboard --all --solution --strict
```

El espacio de trabajo nuevo falla hasta que lo implementes. Las ejecuciones de la solución de referencia nunca otorgan certificados de finalización al aprendiz.

## Ejecuta tu propio paquete de instantáneas

```bash
cd projects/kubernetes-event-storyboard/solution
go run . --input fixtures/rollout.json --out /tmp/context-pack.json
node --experimental-strip-types cli.ts /tmp/context-pack.json /tmp/timeline.html
python3 demo.py
```

La entrada envuelve listas de Kubernetes core/v1 exportadas: `{observedAt:"RFC3339",events:{items:[...]},workloads:{items:[...]}}`. Las cargas de trabajo pueden contener Pods, ReplicaSets y Deployments. Incluye las instantáneas de propietario necesarias para resolver una revisión; la evidencia de revisión faltante o en conflicto permanece desconocida. Este es un adaptador de instantáneas sin conexión, sin credenciales de clúster ni acceso a un clúster en vivo.

Los rangos de ocurrencia pertenecen a la serie de eventos. observedAt es tu momento de captura. Los conteos de instantáneas repetidas de un mismo UID de evento se deduplican por el máximo; los conteos de UIDs de evento distintos se suman. El paquete no recupera eventos perdidos ni prueba el orden entre relojes.

La CLI de Go escribe JSON de versión de esquema 1. TypeScript consume ese artefacto y genera una línea de tiempo adaptable y escapada con un filtro de Warning y descarga de contexto. Abre /tmp/timeline.html directamente o sirve su directorio contenedor con un servidor HTTP local. Los mensajes de eventos y las cargas de trabajo se omiten; los nombres de objeto, los UID, las razones y los números de revisión permanecen visibles. Revisa esos identificadores antes de compartir el contexto externamente.

[API de eventos de Core](https://kubernetes.io/docs/reference/kubernetes-api/core/event-v1/) y [nombres y UID de objetos de Kubernetes](https://kubernetes.io/docs/concepts/overview/working-with-objects/names/) describen el modelo de objetos subyacente.

## Evidencia de finalización

```bash
python3 scripts/project_test.py kubernetes-event-storyboard --all --path /tmp/kubernetes-event-storyboard-work --strict --report /tmp/kubernetes-event-storyboard-result.json
```

Los informes locales son evidencia autoinformada sin firma. Las figuras editables calculan valores ilustrativos; la CLI ejecuta la implementación real.

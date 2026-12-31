# Analiza instantáneas de eventos y de cargas de trabajo

> Separa el momento en que ocurrió el evento del momento en que capturaste la exportación.

**Tipo:** Construcción
**Lenguajes:** Go, TypeScript
**Etapa:** 1 de 4
**Requisitos previos:** Conocimientos básicos de funciones, colecciones y JSON. Completa las etapas anteriores si las hay.
**Tiempo:** ~2 horas

## Qué vas a construir

Analiza un paquete con observedAt, events.items y workloads.items a partir de listas JSON de Kubernetes exportadas. Conserva un subconjunto de Event de core/v1. Usa firstTimestamp y lastTimestamp, con eventTime o metadata.creationTimestamp como alternativa; series aporta el recuento más reciente y lastObservedTime.

## Ejemplo resuelto

La advertencia creada se produjo de 12:00 a 12:03, mientras el paquete se observó a las 12:05. Se dirige a pod-old, no solo al nombre reutilizable gallery-7-a. Los objetos de carga de trabajo conservan únicamente la identidad, los UID del propietario y la anotación de revisión del despliegue.

```figure
pj-kubernetes-event-storyboard-1
```

## Implementa el contrato

`Parse([]byte)(Bundle,error)`. Rechaza archivos de más de un MiB, JSON con datos sobrantes al final, arrays de elementos ausentes, marcas de tiempo inválidas, recuentos menores que uno, UID de carga de trabajo duplicados y UID de evento u objeto ausentes. Un recuento ausente toma el valor uno. Los campos de Kubernetes desconocidos se ignoran de forma intencional.

Rechaza la entrada mal formada antes de producir un artefacto parcial. Las pruebas incluyen registros reservados, separados de la fixture de demostración.

## Ejecuta tu implementación

```bash
python3 scripts/project_test.py kubernetes-event-storyboard --init /tmp/kubernetes-event-storyboard-work
python3 scripts/project_test.py kubernetes-event-storyboard --stage 1 --path /tmp/kubernetes-event-storyboard-work --strict
```

La inicialización copia el andamiaje acumulado sin reemplazar tu trabajo. Implementa las funciones TODO del starter de la primera etapa; las notas de los starters posteriores describen el comportamiento nuevo. Las pruebas importan el espacio de trabajo del aprendiz. Cuando apruebes la etapa, ejecuta con tus propios datos el comando del README.

## Revisa y amplía la solución

Exporta una instantánea nueva del clúster con kubectl get events -A -o json y las cargas de trabajo relevantes. No deduzcas el momento de observación a partir de la marca de tiempo de un evento.

[API de Event del núcleo de Kubernetes](https://kubernetes.io/docs/reference/kubernetes-api/core/event-v1/).

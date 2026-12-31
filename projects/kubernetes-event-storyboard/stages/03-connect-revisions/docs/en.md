# Vincula la evidencia con las revisiones de las cargas de trabajo

> Sigue los UID de propietario sin adivinar a partir de los nombres.

**Tipo:** Construcción
**Lenguajes:** Go, TypeScript
**Etapa:** 3 de 4
**Requisitos previos:** Conocimientos básicos de funciones, colecciones y JSON. Completa las etapas anteriores si las hay.
**Tiempo:** ~2 horas

## Qué vas a construir

Mapea los UID de objeto a las instantáneas de carga de trabajo y recorre ownerReferences hasta encontrar las anotaciones de revisión. Los ciclos terminan gracias a un conjunto de visitados. Solo puede quedar asociada una revisión distinta; si falta o hay conflicto, la revisión queda desconocida. Las investigaciones son sugerencias basadas en el motivo, nunca conclusiones causales.

## Ejemplo resuelto

pod-old tiene una arista hacia rs-7 con la revisión 7. pod-new enlaza con rs-8, revisión 8. Si falta la instantánea del propietario, la revisión queda en blanco; no sustituyas una carga de trabajo por otra con el mismo nombre.

```figure
pj-kubernetes-event-storyboard-3
```

## Implementa el contrato

`Connect(rows []Row,workloads []Workload) []Row` devuelve filas copiadas con la revisión y el texto de investigación opcionales. No modifica la entrada. La clave de la anotación de revisión es deployment.kubernetes.io/revision.

Rechaza la entrada mal formada antes de producir un artefacto parcial. Las pruebas incluyen registros reservados, separados de la fixture de demostración.

## Ejecuta tu implementación

```bash
python3 scripts/project_test.py kubernetes-event-storyboard --init /tmp/kubernetes-event-storyboard-work
python3 scripts/project_test.py kubernetes-event-storyboard --stage 3 --path /tmp/kubernetes-event-storyboard-work --strict
```

La inicialización copia el andamiaje acumulado sin reemplazar tu trabajo. Implementa las funciones TODO del starter de la primera etapa; las notas de los starters posteriores describen el comportamiento nuevo. Las pruebas importan el espacio de trabajo del aprendiz. Cuando apruebes la etapa, ejecuta con tus propios datos el comando del README.

## Revisa y amplía la solución

Añade objetos Deployment con anotaciones de revisión en conflicto y observa el resultado conservador de revisión desconocida.

[Biblioteca estándar de Go](https://pkg.go.dev/std) y [biblioteca estándar de Node](https://nodejs.org/api/). Todas las fixtures y las implementaciones son originales.

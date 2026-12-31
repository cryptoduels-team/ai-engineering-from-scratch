# Redactor de postmortems de incidentes

Convierte tus registros JSONL de incidentes y tus decisiones de revisión en una mesa de evidencia HTML, comprobaciones de citas exactas, acciones con responsable y un recibo de aprobación vinculado al origen.

Nivel 2. Cuatro etapas, unas ocho horas. Implementación: Go, solo la biblioteca estándar.

## Antes de empezar

Usa Go 1.22 o posterior y Python 3.12 o posterior para el calificador. Maneja con soltura funciones, structs, slices, mapas y errores devueltos. Completa la [configuración del entorno](../../phases/00-setup-and-tooling/01-dev-environment/docs/en.md) y la [lección de gestión de datos](../../phases/00-setup-and-tooling/09-data-management/docs/en.md) primero si estos conceptos no te resultan familiares.

## Etapas

1. [Analiza un libro de eventos de incidente](stages/01-parse-an-incident-event-ledger/docs/en.md)
2. [Construye una línea de tiempo estable y acotada](stages/02-build-a-stable-bounded-timeline/docs/en.md)
3. [Exige evidencia para cada afirmación](stages/03-require-evidence-for-each-claim/docs/en.md)
4. [Publica un paquete de incidente determinista](stages/04-publish-a-deterministic-incident-packet/docs/en.md)

## Constrúyelo

```bash
python3 scripts/project_test.py postmortem-writer --init /tmp/postmortem-writer-work
python3 scripts/project_test.py postmortem-writer --stage 1 --path /tmp/postmortem-writer-work
python3 scripts/project_test.py postmortem-writer --all --solution --strict
```

## Ejecuta el artefacto

```bash
cd projects/postmortem-writer/solution
go run .
```

`--events FILE --review FILE --out DIRECTORY` produce index.html, packet.json y packet.txt. Ejecuta los archivos provistos con `--events ../examples/events.jsonl --review ../examples/review.json --out /tmp/incident-packet`. Sin argumentos, la CLI imprime un fixture original pequeño. Las comprobaciones de evidencia establecen la procedencia del origen; el juicio causal y la identidad del revisor siguen siendo responsabilidad humana.

La CLI y el adaptador de integración se proveen en el espacio de trabajo del aprendiz. Implementa las cuatro funciones de etapa; el adaptador compone esas mismas funciones y no puede saltarse el trabajo pendiente. Lee integration.go después de las etapas del núcleo para ver los límites de archivos, los recibos y la generación de salida.

La demostración ejercita la implementación de referencia real con fixtures sin conexión y termina sola. Cada etapa tiene al menos cinco pruebas distintas, incluidas fronteras y entradas rechazadas. El comportamiento esperado vive en las pruebas de etapa; la implementación nunca lee los archivos de prueba reservados. El calificador conserva tu código durante la inicialización e informa con honestidad las ejecuciones incompletas cuando falta un entorno de ejecución.

## Evidencia de finalización

```bash
python3 scripts/project_test.py postmortem-writer --all --path /tmp/postmortem-writer-work --strict --report /tmp/postmortem-writer-result.json
```

Solo un informe completo del aprendiz puede establecer la finalización local. Las ejecuciones de referencia no otorgan un certificado. Los informes son evidencia local sin firma y el proyecto no certifica la preparación para producción.

## Fuentes

[Referencia oficial](https://sre.google/workbook/postmortem-culture/). Todas las implementaciones y los ejercicios son originales. Las cifras de los fixtures son ejemplos, no afirmaciones de referencia externa ni garantías de un servicio en vivo.

# Planificador de enfoque en calendario

Encuentra tiempo libre real en un calendario, coloca tareas priorizadas y explica cuáles no caben.

Terminas con un plan HTML inspeccionable, un horario legible por máquina y propuestas ICS portables para importar a mano.

## Ejecuta la herramienta terminada

Desde la raíz del repositorio:

```bash
cd projects/calendar-focus-planner/solution
node cli.ts sample.ics tasks.json 2026-10-14 output 10
```

La muestra está creada para este proyecto. Sustituye tu propia entrada por la misma CLI. No hace falta clave de modelo para la línea base. Consulta la ayuda del comando antes de habilitar un adaptador externo opcional.

## Constrúyelo tú mismo

Empieza con [configuración del entorno](../../phases/00-setup-and-tooling/01-dev-environment/docs/en.md) y [gestión de datos](../../phases/00-setup-and-tooling/09-data-management/docs/en.md). Deberías poder leer un objeto JSON, llamar a una función, ejecutar un comando de terminal e interpretar una prueba que falla antes de empezar.

```bash
python3 scripts/project_test.py calendar-focus-planner --init my-calendar-focus-planner
python3 scripts/project_test.py calendar-focus-planner --stage 1 --path my-calendar-focus-planner --strict
python3 scripts/project_test.py calendar-focus-planner --all --path my-calendar-focus-planner --strict --report completion.json
```

El espacio de trabajo nuevo falla a propósito hasta que implementes las funciones. La CLI, los archivos de entrada y los tipos públicos se proveen para que completar no exija copiar un punto de entrada de referencia. Recorre las etapas en orden:

1. [Lee intervalos explícitos de calendario](stages/01-read-calendar/docs/en.md)
2. [Fusiona solapamientos antes de buscar huecos](stages/02-compute-free-time/docs/en.md)
3. [Programa prioridades sin pretender que todo cabe](stages/03-place-tasks/docs/en.md)
4. [Exporta una propuesta de calendario revisable](stages/04-export-proposals/docs/en.md)

## Reutiliza el artefacto

La CLI y las funciones importables consumen archivos locales ordinarios y devuelven salida estructurada. Conserva la identidad de la entrada y los metadatos explícitos de fallo al integrar con otro programa. La salida HTML no tiene scripts de terceros y se puede compartir tras inspeccionar los datos de origen incluidos.

## Verificación y alcance

```bash
python3 scripts/project_test.py calendar-focus-planner --all --solution --strict
```

El analizador exige `DTSTART` y `DTEND` explícitos tanto para eventos UTC como para fechas de día completo. En un evento de día completo, `DTEND;VALUE=DATE` es exclusivo: un evento del 14 de octubre usa inicio `20261014` y fin `20261015`. Los finales implícitos de un día y `DURATION` en lugar de `DTEND` quedan fuera de este subconjunto didáctico. Las recurrencias y las zonas horarias con nombre deben expandirse antes con un exportador de calendario y se rechazan si aparecen. La CLI planifica un día de 09:00 a 17:00 UTC. Crea propuestas locales y nunca modifica un calendario de cuenta.

El calificador valida los contratos deterministas suministrados. Un certificado de aprendiz es un registro de finalización autoinformado; no afirma verificación con proveedores en vivo ni certificación profesional. Lee el recibo JSON y prueba al menos una entrada nueva antes de tratar la herramienta como integrada.

Referencia principal: [iCalendar RFC 5545](https://www.rfc-editor.org/rfc/rfc5545).

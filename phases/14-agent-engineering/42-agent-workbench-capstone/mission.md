# Misión - Capstone: entregar un paquete de workbench para agentes reutilizable

## Objetivo
Ensambla las once lecciones anteriores en un directorio versionado `outputs/agent-workbench-pack/` con un instalador que lo despliegue de forma idempotente en cualquier repositorio destino.

## Entradas
- Esquemas, scripts y documentos de las lecciones 32 a la 40
- La disposición del paquete: `AGENTS.md`, `docs/`, `schemas/`, `scripts/`, `bin/`, `README.md`, `VERSION`

## Entregables
- `outputs/agent-workbench-pack/` con toda la disposición poblada
- `bin/install.sh` (o `bin/install.py`) que se niegue a sobrescribir sin `--force`
- Un archivo `VERSION` más un `README.md` que describe qué entra y qué queda fuera

## Criterios de aceptación
- `python3 code/main.py` termina con código cero e imprime el árbol del paquete
- Volver a ejecutar el ensamblador es idempotente
- `bin/install.sh` en un destino nuevo deja un workbench funcional: estado, tablero, reglas, alcance, inicialización, ejecutor, compuerta, revisor y traspaso, todo en su lugar

## Fuera de alcance
- Contenido de tareas por proyecto. Las tareas van en el tablero del repositorio destino, no en el paquete.
- Llamadas a SDK de proveedores. El paquete es agnóstico de framework por diseño.

## Referencias
- `docs/en.md` - lección completa
- `code/main.py` - implementación de referencia
- `outputs/skill-workbench-pack.md` - skill extraída

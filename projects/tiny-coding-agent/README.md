# Agente de programación mínimo

Un agente de reparación que expone la evidencia de parches y pruebas y rechaza afirmaciones de éxito sin respaldo.

La reparación del cesto de Orchard se ejecuta en una copia desechable de un espacio de trabajo Python confiable. Resuelve cada archivo solicitado bajo esa raíz antes de abrirlo. Una ruta puede parecer local mientras un enlace simbólico la redirige fuera del espacio de trabajo.

## Empieza con un espacio de trabajo de aprendizaje

[El bucle del agente](../../phases/14-agent-engineering/01-the-agent-loop/docs/en.md), [Gestión de datos](../../phases/00-setup-and-tooling/09-data-management/docs/en.md). Base del lenguaje: [Estructuras de datos de Python](https://docs.python.org/3/tutorial/datastructures.html).

Usa Python 3.10+ y su biblioteca estándar. Se requiere POSIX donde el proyecto usa bloqueos de archivo o supervisión de grupos de procesos.

```bash
python3 scripts/project_test.py tiny-coding-agent --init learning-artifacts/tiny-coding-agent
python3 scripts/project_test.py tiny-coding-agent --stage 1 --path learning-artifacts/tiny-coding-agent
```

## Ruta de construcción

1. [Confina las herramientas de archivo a un espacio de trabajo](stages/01-confine-paths/docs/en.md)
2. [Aplica parches exactos con precondiciones](stages/02-apply-exact-patches/docs/en.md)
3. [Ejecuta pruebas reales mediante un único comando permitido](stages/03-run-real-tests/docs/en.md)
4. [Detén el bucle de programación ante evidencia o presupuesto](stages/04-bound-the-loop/docs/en.md)

## Ejecuta con tus propias entradas

Después de completar las etapas, estos comandos ejecutan el código de tu espacio de trabajo sobre los ejemplos originales de Orchard. Reemplaza las rutas de muestra por tus propios archivos.

```bash
python3 learning-artifacts/tiny-coding-agent/cli.py projects/tiny-coding-agent/examples/workspace projects/tiny-coding-agent/examples/proposals.json --copy-to basket-repair --out repair-trace.json
```

Para inspeccionar primero la referencia completa, reemplaza `learning-artifacts/tiny-coding-agent` por `projects/tiny-coding-agent/solution` en el mismo comando. Los resultados JSON usan `schema_version: 1`; las rutas y los ejemplos de argumentos son explícitos para que otra herramienta pueda consumirlos.

## Límite de integración

La CLI copia un espacio de trabajo Python confiable a un destino nuevo y después ejecuta sus pruebas como código local. El planificador de propuestas provisto selecciona reparaciones preescritas a partir de fallos observados; no inventa parches. El tiempo límite de grupo de procesos de POSIX detiene a los descendientes, pero las cuotas de memoria y salida requieren un ejecutor del sistema operativo.

```bash
python3 scripts/project_test.py tiny-coding-agent --all --solution --strict
python3 scripts/project_test.py tiny-coding-agent --all --path learning-artifacts/tiny-coding-agent --strict
```

El primer comando comprueba la referencia. El segundo comprueba tu implementación. Los ejemplos y pruebas publicados son evidencia de regresión, no una certificación de producción ni un benchmark no visto.

## Referencias principales

- [Referencia del mecanismo y de la API](https://docs.python.org/3/library/subprocess.html)

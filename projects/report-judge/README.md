# Juez de informes

Una mesa de trabajo de auditoría de evidencia que muestra la incertidumbre y las afirmaciones que requieren revisión humana.

Audita cada oración fáctica por separado. Orchard tiene un límite de reintentos con fuente y una afirmación de despliegue no relacionada; un marcador válido no debe hacer pasar todo el párrafo.

## Empieza con un espacio de trabajo de aprendiz

[Generación aumentada por recuperación](../../phases/11-llm-engineering/06-rag/docs/en.md), [Evaluación de modelos](../../phases/02-ml-fundamentals/09-model-evaluation/docs/en.md), [Puertas de verificación](../../phases/14-agent-engineering/38-verification-gates/docs/en.md). Base del lenguaje: [estructuras de datos de Python](https://docs.python.org/3/tutorial/datastructures.html).

Usa Python 3.10+ y su biblioteca estándar. Se requiere POSIX donde el proyecto usa bloqueos de archivo o supervisión de grupos de procesos.

```bash
python3 scripts/project_test.py report-judge --init learning-artifacts/report-judge
python3 scripts/project_test.py report-judge --stage 1 --path learning-artifacts/report-judge
```

## Ruta de construcción

1. [Analiza afirmaciones y referencias de cita](stages/01-claims/docs/en.md)
2. [Comprueba la evidencia antes de promediar puntuaciones](stages/02-support/docs/en.md)
3. [Informa precisión, cobertura y exhaustividad de fuentes](stages/03-metrics/docs/en.md)
4. [Compara revisiones emparejadas con intervalos de bootstrap](stages/04-compare/docs/en.md)

## Ejecuta con tus propias entradas

Después de completar las etapas, estos comandos ejecutan el código de tu espacio de trabajo sobre los ejemplos originales de Orchard. Sustituye las rutas de muestra por tus propios archivos.

```bash
python3 learning-artifacts/report-judge/cli.py projects/report-judge/examples/claims.json --out evidence-audit.json --html evidence-audit.html
```

Para inspeccionar primero la referencia completa, sustituye `learning-artifacts/report-judge` por `projects/report-judge/solution` en el mismo comando. Los resultados JSON usan `schema_version: 1`; las rutas y los ejemplos de argumentos son explícitos para que otra herramienta pueda consumirlos.

## Límite de integración

El juez ofrece comprobaciones léxicas conservadoras de evidencia. El orden, los números y la negación exponen algunas coincidencias falsas; las paráfrasis todavía pueden rechazarse y otras coincidencias falsas permanecen. Las etiquetas de recall y cobertura faltantes son null. Ninguna puntuación automatizada prueba la verdad.

```bash
python3 scripts/project_test.py report-judge --all --solution --strict
python3 scripts/project_test.py report-judge --all --path learning-artifacts/report-judge --strict
```

El primer comando comprueba la referencia. El segundo comprueba tu implementación. Los ejemplos y las pruebas publicados son evidencia de regresión, no una certificación de producción ni una referencia no vista.

# Pipeline de frescura de RAG

Un laboratorio de incidentes de respuestas obsoletas que prueba que una política editada o eliminada ya no puede citarse.

La política de Orchard conserva el mismo id de documento cuando cambia su tiempo de espera. Normaliza Unicode y los finales de línea antes de calcular el hash del cuerpo, y conserva por separado el tiempo de actualización. Una observación posterior de contenido sin cambios es una actualización, no una reescritura.

## Empieza con un espacio de trabajo de aprendiz

[Gestión de datos](../../phases/00-setup-and-tooling/09-data-management/docs/en.md), [Generación aumentada por recuperación](../../phases/11-llm-engineering/06-rag/docs/en.md). Base del lenguaje: [estructuras de datos de Python](https://docs.python.org/3/tutorial/datastructures.html).

Usa Python 3.10+ y su biblioteca estándar. Se requiere POSIX donde el proyecto usa bloqueos de archivo o supervisión de grupos de procesos.

```bash
python3 scripts/project_test.py rag-freshness-pipeline --init learning-artifacts/rag-freshness-pipeline
python3 scripts/project_test.py rag-freshness-pipeline --stage 1 --path learning-artifacts/rag-freshness-pipeline
```

## Ruta de construcción

1. [Normaliza documentos y calcula la huella del contenido](stages/01-fingerprint/docs/en.md)
2. [Planifica inserciones, actualizaciones, eliminaciones y refrescos](stages/02-changes/docs/en.md)
3. [Persiste un índice con reemplazo atómico](stages/03-snapshot/docs/en.md)
4. [Excluye la evidencia caducada en el momento de la consulta](stages/04-retrieve/docs/en.md)

## Ejecuta con tus propias entradas

Después de completar las etapas, estos comandos ejecutan el código de tu espacio de trabajo sobre los ejemplos originales de Orchard. Sustituye las rutas de muestra por tus propios archivos.

```bash
python3 learning-artifacts/rag-freshness-pipeline/cli.py ingest orchard-index.json projects/rag-freshness-pipeline/examples/before.json
python3 learning-artifacts/rag-freshness-pipeline/cli.py ingest orchard-index.json projects/rag-freshness-pipeline/examples/after.json
python3 learning-artifacts/rag-freshness-pipeline/cli.py query orchard-index.json tokens --now 210 --max-age 60
```

Para inspeccionar primero la referencia completa, sustituye `learning-artifacts/rag-freshness-pipeline` por `projects/rag-freshness-pipeline/solution` en el mismo comando. Los resultados JSON usan `schema_version: 1`; las rutas y los ejemplos de argumentos son explícitos para que otra herramienta pueda consumirlos.

## Límite de integración

El importador espera el corpus completo, no un flujo parcial de cambios. POSIX flock coordina a los escritores locales; no es un bloqueo de base de datos distribuida. La recuperación es léxica y las marcas de tiempo de origen las suministra el llamador.

```bash
python3 scripts/project_test.py rag-freshness-pipeline --all --solution --strict
python3 scripts/project_test.py rag-freshness-pipeline --all --path learning-artifacts/rag-freshness-pipeline --strict
```

El primer comando comprueba la referencia. El segundo comprueba tu implementación. Los ejemplos y las pruebas publicados son evidencia de regresión, no una certificación de producción ni una referencia no vista.

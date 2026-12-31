# Bucle de habilidades auto-mejorables

Un ejecutor de experimentos de corrección a habilidad que conserva las fuentes, evita fugas y admite reversión.

La separación de reserva debe seguir el contenido y los grupos, no solo los ids. Dos tickets con ids distintos pueden repetir el mismo mensaje de cliente. Normaliza el contenido y une los registros relacionados antes de asignar el componente a una partición.

## Empieza con un espacio de trabajo de aprendiz

[Evaluación de modelos](../../phases/02-ml-fundamentals/09-model-evaluation/docs/en.md), [Memoria y estado del repositorio](../../phases/14-agent-engineering/34-repo-memory-and-state/docs/en.md), [Puertas de verificación](../../phases/14-agent-engineering/38-verification-gates/docs/en.md). Base del lenguaje: [estructuras de datos de Python](https://docs.python.org/3/tutorial/datastructures.html).

Usa Python 3.10+ y su biblioteca estándar. Se requiere POSIX donde el proyecto usa bloqueos de archivo o supervisión de grupos de procesos.

```bash
python3 scripts/project_test.py self-improving-skill-loop --init learning-artifacts/self-improving-skill-loop
python3 scripts/project_test.py self-improving-skill-loop --stage 1 --path learning-artifacts/self-improving-skill-loop
```

## Ruta de construcción

1. [Divide casos etiquetados sin fuga de identidad](stages/01-dataset/docs/en.md)
2. [Ejecuta y puntúa una habilidad de enrutamiento transparente](stages/02-skill/docs/en.md)
3. [Propón reglas solo a partir de errores de desarrollo](stages/03-propose/docs/en.md)
4. [Exige una puerta aparte antes de promover](stages/04-promotion/docs/en.md)

## Ejecuta con tus propias entradas

Después de completar las etapas, estos comandos ejecutan el código de tu espacio de trabajo sobre los ejemplos originales de Orchard. Sustituye las rutas de muestra por tus propios archivos.

```bash
python3 learning-artifacts/self-improving-skill-loop/cli.py projects/self-improving-skill-loop/examples/support-cases.json --out experiment.json
```

Para inspeccionar primero la referencia completa, sustituye `learning-artifacts/self-improving-skill-loop` por `projects/self-improving-skill-loop/solution` en el mismo comando. Los resultados JSON usan `schema_version: 1`; las rutas y los ejemplos de argumentos son explícitos para que otra herramienta pueda consumirlos.

## Límite de integración

El experimento propone reglas de enrutamiento deterministas a partir de datos de desarrollo. La entrada explícita de desarrollo y reserva se audita en busca de fugas de contenido y de grupo. La promoción necesita --promote-to y el --approve-digest exacto impreso por la puerta que aprueba. Las reglas anteriores permanecen en <destination>.previous para reversión manual; este es un flujo de archivos de un solo escritor.

```bash
python3 scripts/project_test.py self-improving-skill-loop --all --solution --strict
python3 scripts/project_test.py self-improving-skill-loop --all --path learning-artifacts/self-improving-skill-loop --strict
```

El primer comando comprueba la referencia. El segundo comprueba tu implementación. Los ejemplos y las pruebas publicados son evidencia de regresión, no una certificación de producción ni una referencia no vista.


La opción `--dataset-audit audit.json` consume los registros versionados `partitions.train` y `partitions.test` del auditor de particiones de conjuntos de datos, conserva las etiquetas y las fuentes y vuelve a comprobar las fugas localmente. `--export-skill orchard-routing` escribe un nuevo borrador `SKILL.md` más `references/rules.json`; no instala ni activa el candidato.

# Ganchos de flujo de trabajo autocorrectores

Un libro de correcciones que muestra por qué existe una regla, qué cambió y cómo deshacerlo.

Una corrección es evidencia de una sesión específica y un localizador de origen. Conserva el uso exacto de mayúsculas de API_KEY en la regla; plegar mayúsculas convertiría una instrucción útil en una contradictoria.

## Empieza con un espacio de trabajo de aprendiz

[Memoria y estado del repositorio](../../phases/14-agent-engineering/34-repo-memory-and-state/docs/en.md), [Puertas de verificación](../../phases/14-agent-engineering/38-verification-gates/docs/en.md). Base del lenguaje: [tipos de objeto de TypeScript](https://www.typescriptlang.org/docs/handbook/2/objects.html).

Usa Node 22.18+ y Python 3.10+ para el calificador. El núcleo de TypeScript se ejecuta sin instalar paquetes.

```bash
python3 scripts/project_test.py workflow-hooks --init learning-artifacts/workflow-hooks
python3 scripts/project_test.py workflow-hooks --stage 1 --path learning-artifacts/workflow-hooks
```

## Ruta de construcción

1. [Captura correcciones con procedencia](stages/01-corrections/docs/en.md)
2. [Cuenta sesiones independientes](stages/02-consolidate/docs/en.md)
3. [Aprueba y selecciona reglas acotadas](stages/03-policy/docs/en.md)
4. [Persiste reglas entre sesiones](stages/04-durability/docs/en.md)

## Ejecuta con tus propias entradas

Después de completar las etapas, estos comandos ejecutan el código de tu espacio de trabajo sobre los ejemplos originales de Orchard. Sustituye las rutas de muestra por tus propios archivos.

```bash
node learning-artifacts/workflow-hooks/cli.ts capture orchard-rules.json projects/workflow-hooks/examples/corrections.jsonl
node learning-artifacts/workflow-hooks/cli.ts inspect orchard-rules.json
```

Para inspeccionar primero la referencia completa, sustituye `learning-artifacts/workflow-hooks` por `projects/workflow-hooks/solution` en el mismo comando. Los resultados JSON usan `schema_version: 1`; las rutas y los ejemplos de argumentos son explícitos para que otra herramienta pueda consumirlos.

## Límite de integración

capture, inspect, approve, retire y emit son comandos basados en archivos. emit devuelve JSON neutral con additional_context y evidencia resoluble; una integración de agente debe asignar ese campo a su interfaz documentada de ganchos. La aprobación exige el resumen actual. Los almacenes están versionados, son atómicos y de un solo escritor.

```bash
python3 scripts/project_test.py workflow-hooks --all --solution --strict
python3 scripts/project_test.py workflow-hooks --all --path learning-artifacts/workflow-hooks --strict
```

El primer comando comprueba la referencia. El segundo comprueba tu implementación. Los ejemplos y las pruebas publicados son evidencia de regresión, no una certificación de producción ni una referencia no vista.

## Referencias principales

- [Operaciones de sistema de archivos de Node](https://nodejs.org/api/fs.html)
- [Intercambio de datos JSON](https://www.rfc-editor.org/rfc/rfc8259)

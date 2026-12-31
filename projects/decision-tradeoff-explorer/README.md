# Explorador de compensaciones de decisiones

Ayuda a un equipo comunitario a comparar opciones prácticas de proyecto con una tabla de criterios suministrada por el usuario y notas de apoyo. Aplica restricciones explícitas, puntuaciones ponderadas y análisis de sensibilidad, mantiene visibles los valores faltantes y exporta un tablero de decisión HTML interactivo y un registro de decisión reutilizable.

Solo la biblioteca estándar. Cuatro etapas, unas ocho horas. Las implementaciones en TypeScript son ejercitadas por el calificador.

## Constrúyelo

1. [Declara opciones y evidencia](stages/01-declare-evidence/docs/en.md)
2. [Calcula puntuaciones comparables](stages/02-normalize-and-score/docs/en.md)
3. [Explora sensibilidad y dominancia](stages/03-sweep-preferences/docs/en.md)
4. [Exporta el escenario elegido](stages/04-export-board/docs/en.md)

```bash
python3 scripts/project_test.py decision-tradeoff-explorer --init /tmp/decision-tradeoff-explorer-work
python3 scripts/project_test.py decision-tradeoff-explorer --stage 1 --path /tmp/decision-tradeoff-explorer-work --strict
python3 scripts/project_test.py decision-tradeoff-explorer --all --solution --strict
```

El espacio de trabajo nuevo falla hasta que lo implementes. Las ejecuciones de la solución de referencia nunca otorgan certificados de finalización al aprendiz.

## Ejecuta tu propia decisión

```bash
cd projects/decision-tradeoff-explorer/solution
node --experimental-strip-types cli.ts fixtures/exhibition.json /tmp/decision-board
python3 -m http.server 8123 --directory /tmp/decision-board
```

Abre localhost:8123, cambia el peso de un criterio, elige una opción elegible y descarga decision-record.json. Detén el servidor temporal después de inspeccionar. La CLI termina sola; el servidor de vista previa es un comando aparte y explícito. Se requiere Node 22.18+.

El esquema de entrada y los contratos exactos de las funciones públicas están en las etapas. Las puntuaciones usan rangos fijos y declarados y pesos normalizados no negativos. Los valores faltantes siguen visibles y vuelven inelegible una opción aunque ese criterio tenga peso cero. Las restricciones son límites duros. Los empates se ordenan por ID. Los valores desconocidos nunca se imputan en silencio.

El CSV exportado conserva cada nota de origen original. El JSON de versión 1 incluye la entrada completa de la decisión y los pesos seleccionados, así que otro programa puede recalcularla con `score({criteria:receipt.criteria,options:receipt.options},receipt.weights)`. Las descargas HTML conservan el escenario elegido actualmente por el usuario. El navegador no ejecuta solicitudes de red y puntúa evidencia creada o suministrada por el usuario; no infiere la verdad de las preferencias ni decide en nombre del usuario.

[Compatibilidad de TypeScript en Node](https://nodejs.org/api/typescript.html) describe el entorno de ejecución nativo que elimina los tipos.

## Evidencia de finalización

```bash
python3 scripts/project_test.py decision-tradeoff-explorer --all --path /tmp/decision-tradeoff-explorer-work --strict --report /tmp/decision-tradeoff-explorer-result.json
```

Los informes locales son evidencia autoinformada sin firma. Las figuras editables calculan valores ilustrativos; la CLI ejecuta la implementación real.

# Genera notas de versión acotadas

> commit `[x](bad)` -> etiqueta literal escapada en las notas de versión

**Tipo:** Construcción
**Lenguajes:** Go
**Etapa:** 4 de 4
**Tiempo:** ~2 horas

## Construye un artefacto de versión a partir de un repositorio real

La CLI acepta la ruta de tu repositorio y dos revisiones. Resuelve ambos nombres a identificadores de commit inmutables, lee el rango con el extremo inicial excluido y el final incluido, y produce Markdown más un recibo JSON opcional. Nunca modifica el checkout ni publica una versión.

## Resuelve un caso

Ejecuta `go run . --repo /path/to/repo --from v1.0 --to HEAD --label v1.1 --output release.md --receipt release.json`. Inspecciona el hash del recibo y la sección de migración. Un pie identifica lo que quien escribe dijo que debe cambiar; no demuestra que esas instrucciones estén completas.

```figure
pj-changelog-writer-from-git-4
```

## Tu tarea

```go
func Release(label string,commits []Commit,max int)(string,error)
```

Implementa estas firmas públicas en tu espacio de trabajo. Mantén separada la entrada inválida de un límite de presupuesto o de un conflicto de estado. Conserva la evidencia original o el registro de entrada siempre que una operación falle. Las pruebas cargan tu espacio de trabajo directamente, así que implementar otra función en la solución versionada no hace avanzar tu etapa.

## Ejecuta las pruebas

```bash
python3 scripts/project_test.py changelog-writer-from-git --stage 4 --path /tmp/changelog-writer-from-git-work
```

La etapa comprueba Output, BadLabel, Limit, Escape y SectionOrder. Usa el caso que falla para localizar el invariante que incumpliste. Aprobar solo el ejemplo normal no establece el comportamiento en los límites.

## Pistas de implementación

Valida la etiqueta y el presupuesto de commits antes de generar el texto. Escapa la descripción como Markdown literal, usa un orden de secciones fijo e incluye cada hash de origen. El adaptador suministrado usa arreglos de argumentos, un plazo de diez segundos y un búfer de salida acotado; ningún shell interpreta el texto de los commits.

Empieza con un registro válido y luego añade el caso de rechazo antes de optimizar. Mantén los datos de origen sin cambios cuando algo falle para que quien llama pueda diagnosticar lo ocurrido. Usa la función más pequeña que exprese el límite; un framework adicional ocultaría el mecanismo que estás aprendiendo.

## Comprueba lo que entendiste

Genera una versión desde un repositorio temporal pequeño y después compara git status antes y después. Cambia un commit de origen en una rama nueva y muestra que la huella de la exportación cambia. Revisa las referencias explícitas de reversión antes de publicar a mano.

Escribe tu predicción antes de ejecutar la prueba. Si el resultado te sorprende, sigue la entrada por la validación, la construcción del estado y la salida. Una implementación de referencia que pasa es una herramienta de comparación; tu propio espacio de trabajo debe pasar el calificador acumulativo para establecer la finalización.

## Prueba la solución con tus propios datos

`--repo PATH --from REV --to REV` lee un rango inmutable de Git. Como alternativa, `--input FILE` acepta la salida de `git log --format=%H%x00%s%x00%b%x00 FROM..TO`. Añade `--output release.md --receipt release.json` para obtener artefactos reutilizables. Sin argumentos se usa un fixture original de dos commits. El perfil de repositorio admitido usa identificadores de commit SHA-1; los repositorios SHA-256 requieren una extensión de formato de hash.

## Fuentes

[Formatos de impresión de Git](https://git-scm.com/docs/pretty-formats).

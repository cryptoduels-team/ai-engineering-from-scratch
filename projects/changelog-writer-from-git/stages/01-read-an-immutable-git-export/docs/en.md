# Lee una exportación inmutable de Git

> git log --format=%h%x09%s -> hash y asunto

**Tipo:** Construcción
**Lenguajes:** Go
**Etapa:** 1 de 4
**Tiempo:** ~2 horas

## Lee registros sin perder la evidencia

Un commit de Git tiene un hash, un asunto y un cuerpo. El primer ejercicio empieza deliberadamente con registros de hash-tab-asunto para que aprendas el límite del análisis antes de que el adaptador de Git suministrado se encargue de los cuerpos delimitados por NUL. Nunca dividas un cuerpo completo de commit por saltos de línea y des por sentado que cada línea es un commit nuevo.

## Resuelve un caso

Los dos registros `abc1234\tfeat: cache` y `abc1234\tfix: cache` entran en conflicto aunque sus asuntos difieran. Construye un conjunto de hashes aceptados. Comprueba el segundo hash antes de añadir su registro; devuelve un conflicto sin resultado parcial.

```figure
pj-changelog-writer-from-git-1
```

## Tu tarea

```go
func ParseLog(text string)([]Commit,error)
```

Implementa estas firmas públicas en tu espacio de trabajo. Mantén separada la entrada inválida de un límite de presupuesto o de un conflicto de estado. Conserva la evidencia original o el registro de entrada siempre que una operación falle. Las pruebas cargan tu espacio de trabajo directamente, así que implementar otra función en la solución versionada no hace avanzar tu etapa.

## Ejecuta las pruebas

```bash
python3 scripts/project_test.py changelog-writer-from-git --stage 1 --path /tmp/changelog-writer-from-git-work
```

La etapa comprueba Valid, Duplicate, BadHash, NoSubject y Empty. Usa el caso que falla para localizar el invariante que incumpliste. Aprobar solo el ejemplo normal no establece el comportamiento en los límites.

## Pistas de implementación

Usa SplitN con un límite de dos para que el primer separador defina el límite. Valida cada carácter del hash y después rechaza un asunto vacío. El adaptador de integración conserva el texto del cuerpo por separado y limita las exportaciones a 4 MiB.

Empieza con un registro válido y luego añade el caso de rechazo antes de optimizar. Mantén los datos de origen sin cambios cuando algo falle para que quien llama pueda diagnosticar lo ocurrido. Usa la función más pequeña que exprese el límite; un framework adicional ocultaría el mecanismo que estás aprendiendo.

## Comprueba lo que entendiste

¿Por qué un cuerpo de commit puede contener un salto de línea mientras que una exportación de asuntos no? Construye una exportación NUL truncada y explica por qué el adaptador la rechaza.

Escribe tu predicción antes de ejecutar la prueba. Si el resultado te sorprende, sigue la entrada por la validación, la construcción del estado y la salida. Una implementación de referencia que pasa es una herramienta de comparación; tu propio espacio de trabajo debe pasar el calificador acumulativo para establecer la finalización.

## Prueba la solución con tus propios datos

`--repo PATH --from REV --to REV` lee un rango inmutable de Git. Como alternativa, `--input FILE` acepta la salida de `git log --format=%H%x00%s%x00%b%x00 FROM..TO`. Añade `--output release.md --receipt release.json` para obtener artefactos reutilizables. Sin argumentos se usa un fixture original de dos commits. El perfil de repositorio admitido usa identificadores de commit SHA-1; los repositorios SHA-256 requieren una extensión de formato de hash.

## Fuentes

[Formatos de impresión de Git](https://git-scm.com/docs/pretty-formats).

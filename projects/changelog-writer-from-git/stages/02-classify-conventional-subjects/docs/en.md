# Clasifica asuntos convencionales

> feat(api)!: remove v1 -> tipo feat, scope api, breaking true

**Tipo:** Construcción
**Lenguajes:** Go
**Etapa:** 2 de 4
**Tiempo:** ~2 horas

## Clasifica un asunto sin descartar el riesgo de migración

Los asuntos convencionales son un lenguaje útil con una gramática pequeña: tipo, scope opcional, signo de exclamación opcional, dos puntos y espacio, y descripción. Los repositorios reales también tienen commits de combinación y prosa corriente. Conserva esos registros como Other para que quien edita la versión pueda inspeccionarlos.

## Resuelve un caso

`fix(api)!: rename timeout` da kind fix, scope api, breaking true y la descripción rename timeout. Un pie separado `BREAKING CHANGE: Rename config.` también establece breaking true antes de que se ejecute esta función. Tu clasificador debe conservar esa señal existente en lugar de sobrescribirla con la ausencia del signo de exclamación.

```figure
pj-changelog-writer-from-git-2
```

## Tu tarea

```go
func Classify(c Commit)(Commit,error)
```

Implementa estas firmas públicas en tu espacio de trabajo. Mantén separada la entrada inválida de un límite de presupuesto o de un conflicto de estado. Conserva la evidencia original o el registro de entrada siempre que una operación falle. Las pruebas cargan tu espacio de trabajo directamente, así que implementar otra función en la solución versionada no hace avanzar tu etapa.

## Ejecuta las pruebas

```bash
python3 scripts/project_test.py changelog-writer-from-git --stage 2 --path /tmp/changelog-writer-from-git-work
```

La etapa comprueba Feature, Scope, Breaking, Other y Blank. Usa el caso que falla para localizar el invariante que incumpliste. Aprobar solo el ejemplo normal no establece el comportamiento en los límites.

## Pistas de implementación

Contrasta la gramática del asunto una sola vez. Conserva intacto un asunto no en blanco que no se reconozca. Combina la bandera breaking entrante con el marcador mediante OR lógico. Un asunto vacío es inválido, no una entrada Other.

Empieza con un registro válido y luego añade el caso de rechazo antes de optimizar. Mantén los datos de origen sin cambios cuando algo falle para que quien llama pueda diagnosticar lo ocurrido. Usa la función más pequeña que exprese el límite; un framework adicional ocultaría el mecanismo que estás aprendiendo.

## Comprueba lo que entendiste

Clasifica el mismo asunto con la bandera breaking entrante en false y en true. ¿Qué campos cambian y por qué reemplazar la bandera perdería evidencia de migración?

Escribe tu predicción antes de ejecutar la prueba. Si el resultado te sorprende, sigue la entrada por la validación, la construcción del estado y la salida. Una implementación de referencia que pasa es una herramienta de comparación; tu propio espacio de trabajo debe pasar el calificador acumulativo para establecer la finalización.

## Prueba la solución con tus propios datos

`--repo PATH --from REV --to REV` lee un rango inmutable de Git. Como alternativa, `--input FILE` acepta la salida de `git log --format=%H%x00%s%x00%b%x00 FROM..TO`. Añade `--output release.md --receipt release.json` para obtener artefactos reutilizables. Sin argumentos se usa un fixture original de dos commits. El perfil de repositorio admitido usa identificadores de commit SHA-1; los repositorios SHA-256 requieren una extensión de formato de hash.

## Fuentes

[Formatos de impresión de Git](https://git-scm.com/docs/pretty-formats).

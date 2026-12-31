# Agrupa commits con un orden estable

> feat! aparece en Breaking changes, no en Features

**Tipo:** Construcción
**Lenguajes:** Go
**Etapa:** 3 de 4
**Tiempo:** ~2 horas

## Haz reproducibles los grupos de la versión

Agrupar es una decisión ordenada. El comportamiento disruptivo tiene prioridad sobre la característica o la corrección. Ordenar dentro de cada grupo hace que la salida no dependa del orden en que los registros llegaron a tu programa. El commit de origen sigue disponible en un recibo JSON aparte.

## Resuelve un caso

Los hashes de entrada bbbbbbb para una corrección y aaaaaaa para otra corrección quedan como aaaaaaa y luego bbbbbbb. Añade ccccccc con `feat!: new wire format`; pertenece solo a Breaking changes. Ordenar la porción de entrada original sorprendería a otro llamador, así que clasifica los valores en porciones de grupo nuevas.

```figure
pj-changelog-writer-from-git-3
```

## Tu tarea

```go
func Group(commits []Commit)(map[string][]Commit,error)
```

Implementa estas firmas públicas en tu espacio de trabajo. Mantén separada la entrada inválida de un límite de presupuesto o de un conflicto de estado. Conserva la evidencia original o el registro de entrada siempre que una operación falle. Las pruebas cargan tu espacio de trabajo directamente, así que implementar otra función en la solución versionada no hace avanzar tu etapa.

## Ejecuta las pruebas

```bash
python3 scripts/project_test.py changelog-writer-from-git --stage 3 --path /tmp/changelog-writer-from-git-work
```

La etapa comprueba Features, BreakingFirst, Stable, Unknown y Empty. Usa el caso que falla para localizar el invariante que incumpliste. Aprobar solo el ejemplo normal no establece el comportamiento en los límites.

## Pistas de implementación

Crea el mapa de grupos, clasifica un registro cada vez y después ordena cada porción resultante por hash. No emitas secciones recorriendo el mapa, porque la iteración del mapa no establece un orden de presentación estable.

Empieza con un registro válido y luego añade el caso de rechazo antes de optimizar. Mantén los datos de origen sin cambios cuando algo falle para que quien llama pueda diagnosticar lo ocurrido. Usa la función más pequeña que exprese el límite; un framework adicional ocultaría el mecanismo que estás aprendiendo.

## Comprueba lo que entendiste

Mezcla la misma lista de commits varias veces y compara los bytes generados. Una reversión debe seguir visible junto a su objetivo; explica por qué restar ambos commits en silencio podría ocultar un cambio posterior.

Escribe tu predicción antes de ejecutar la prueba. Si el resultado te sorprende, sigue la entrada por la validación, la construcción del estado y la salida. Una implementación de referencia que pasa es una herramienta de comparación; tu propio espacio de trabajo debe pasar el calificador acumulativo para establecer la finalización.

## Prueba la solución con tus propios datos

`--repo PATH --from REV --to REV` lee un rango inmutable de Git. Como alternativa, `--input FILE` acepta la salida de `git log --format=%H%x00%s%x00%b%x00 FROM..TO`. Añade `--output release.md --receipt release.json` para obtener artefactos reutilizables. Sin argumentos se usa un fixture original de dos commits. El perfil de repositorio admitido usa identificadores de commit SHA-1; los repositorios SHA-256 requieren una extensión de formato de hash.

## Fuentes

[Formatos de impresión de Git](https://git-scm.com/docs/pretty-formats).

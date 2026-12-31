# Redactor de changelog desde Git

Lee un rango de revisiones real de Git, conserva los pies de migración y las referencias a reversiones, y después exporta Markdown reproducible con un recibo de origen.

Nivel 2. Cuatro etapas, unas ocho horas. Implementación: Go, solo la biblioteca estándar.

## Antes de empezar

Usa Go 1.22 o posterior y Python 3.12 o posterior para el calificador. Maneja con soltura funciones, structs, slices, mapas y errores devueltos. Completa la [configuración del entorno](../../phases/00-setup-and-tooling/01-dev-environment/docs/en.md) y la [lección de gestión de datos](../../phases/00-setup-and-tooling/09-data-management/docs/en.md) primero si estos conceptos no te resultan familiares.

## Etapas

1. [Lee una exportación inmutable de Git](stages/01-read-an-immutable-git-export/docs/en.md)
2. [Clasifica asuntos convencionales](stages/02-classify-conventional-subjects/docs/en.md)
3. [Agrupa commits con orden estable](stages/03-group-commits-with-stable-ordering/docs/en.md)
4. [Genera notas de versión acotadas](stages/04-render-bounded-release-notes/docs/en.md)

## Constrúyelo

```bash
python3 scripts/project_test.py changelog-writer-from-git --init /tmp/changelog-writer-from-git-work
python3 scripts/project_test.py changelog-writer-from-git --stage 1 --path /tmp/changelog-writer-from-git-work
python3 scripts/project_test.py changelog-writer-from-git --all --solution --strict
```

## Ejecuta el artefacto

```bash
cd projects/changelog-writer-from-git/solution
go run .
```

`--repo PATH --from REV --to REV` lee un rango inmutable de Git. Como alternativa, `--input FILE` acepta la salida de `git log --format=%H%x00%s%x00%b%x00 FROM..TO`. Añade `--output release.md --receipt release.json` para obtener artefactos reutilizables. Sin argumentos se usa un fixture original de dos commits. El perfil de repositorio admitido usa ids de commit SHA-1; los repositorios SHA-256 requieren una extensión de formato de hash.

La CLI y el adaptador de integración se proveen en el espacio de trabajo del aprendiz. Implementa las cuatro funciones de etapa; el adaptador compone esas mismas funciones y no puede saltarse el trabajo pendiente. Lee integration.go después de las etapas del núcleo para ver los límites de archivos, los recibos y la generación de salida.

La demostración ejercita la implementación de referencia real con fixtures sin conexión y termina sola. Cada etapa tiene al menos cinco pruebas distintas, incluidas fronteras y entradas rechazadas. El comportamiento esperado vive en las pruebas de etapa; la implementación nunca lee los archivos de prueba reservados. El calificador conserva tu código durante la inicialización e informa con honestidad las ejecuciones incompletas cuando falta un entorno de ejecución.

## Evidencia de finalización

```bash
python3 scripts/project_test.py changelog-writer-from-git --all --path /tmp/changelog-writer-from-git-work --strict --report /tmp/changelog-writer-from-git-result.json
```

Solo un informe completo del aprendiz puede establecer la finalización local. Las ejecuciones de referencia no otorgan un certificado. Los informes son evidencia local sin firma y el proyecto no certifica la preparación para producción.

## Fuentes

[Referencia oficial](https://git-scm.com/docs/pretty-formats). Todas las implementaciones y los ejercicios son originales. Las cifras de los fixtures son ejemplos, no afirmaciones de referencia externa ni garantías de un servicio en vivo.

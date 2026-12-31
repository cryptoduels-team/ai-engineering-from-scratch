# Laboratorio de reducción de volumen de registros

Ayuda a un ingeniero a construir un contexto de registros compacto para un asistente. Aprende la agrupación acotada de plantillas, los conteos y los ejemplos representativos, y después compara el muestreo uniforme y el muestreo consciente de rareza sobre fixtures de fallo creados para este proyecto. Exporta JSONL comprimido y un informe de cobertura que muestra qué eventos importantes se perdieron.

Solo la biblioteca estándar. Cuatro etapas, unas ocho horas. Las implementaciones en Rust y Python son ejercitadas por el calificador.

## Constrúyelo

1. [Analiza y acota los registros de log](stages/01-parse-bounded-logs/docs/en.md)
2. [Agrupa plantillas repetidas con localizadores de origen](stages/02-group-templates/docs/en.md)
3. [Compara políticas de muestreo en eventos raros](stages/03-compare-samplers/docs/en.md)
4. [Exporta contexto compacto y cobertura](stages/04-export-coverage/docs/en.md)

```bash
python3 scripts/project_test.py log-volume-reduction-lab --init /tmp/log-volume-reduction-lab-work
python3 scripts/project_test.py log-volume-reduction-lab --stage 1 --path /tmp/log-volume-reduction-lab-work --strict
python3 scripts/project_test.py log-volume-reduction-lab --all --solution --strict
```

El espacio de trabajo nuevo falla hasta que lo implementes. Las ejecuciones de la solución de referencia nunca otorgan certificados de finalización al aprendiz.

## Ejecuta tus propios registros

```bash
cd projects/log-volume-reduction-lab/solution
rustc --edition 2021 main.rs -o /tmp/log-context
/tmp/log-context fixtures/burst.log 8 rarity /tmp/context.jsonl
python3 main.py fixtures/burst.log /tmp/context.jsonl --out /tmp/coverage.json
python3 demo.py
```

La entrada es UTF-8 `LEVEL<TAB>message`, un registro por línea. La herramienta en Rust reemplaza las secuencias máximas de dígitos ASCII por `#`, agrupa por severidad más plantilla y conserva grupos representativos bajo un presupuesto de registros de muestra. Escribe JSONL de versión de esquema 1 con los conteos totales de origen y los localizadores de primera y última línea. El consumidor en Python comprueba de forma independiente la identidad de los grupos y los conteos contra la fuente original, y después informa la cobertura de plantillas raras (frecuencia de como máximo 2 por defecto).

El fixture creado de 200 líneas tiene un evento de disco lleno en la línea 138. El muestreo uniforme con presupuesto 8 lo pasa por alto; la rareza lo conserva. La normalización puede fusionar mensajes no relacionados y los rangos no son listas completas de identidad de origen. Esta herramienta no redacta texto sensible de registros ni prueba la preservación de cada pista causal. Redacta previamente las entradas antes de enviar contexto a un asistente. El núcleo acotado acepta un MiB, 10.000 líneas y 4096 bytes por línea.

La demostración compila y ejecuta la implementación real en Rust y alimenta ambos archivos JSONL resultantes en la implementación de cobertura en Python. [Cadenas de Rust](https://doc.rust-lang.org/std/string/struct.String.html) documentan el comportamiento UTF-8.

## Evidencia de finalización

```bash
python3 scripts/project_test.py log-volume-reduction-lab --all --path /tmp/log-volume-reduction-lab-work --strict --report /tmp/log-volume-reduction-lab-result.json
```

Los informes locales son evidencia autoinformada sin firma. Las figuras editables calculan valores ilustrativos; la CLI ejecuta la implementación real.

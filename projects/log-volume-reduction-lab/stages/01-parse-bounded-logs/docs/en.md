# Analiza los registros y limita su tamaño

> Convierte cada línea en un registro validado y ubicado.

**Tipo:** Construcción
**Lenguajes:** Rust, Python
**Etapa:** 1 de 4
**Requisitos previos:** Conocimientos básicos de funciones, colecciones y JSON. Completa las etapas anteriores si las hay.
**Tiempo:** ~2 horas

## Qué vas a construir

Rust analiza un archivo UTF-8 con un LEVEL, un tabulador y un mensaje por línea. Los niveles son DEBUG, INFO, WARN o ERROR. Conserva la línea de origen contada desde uno. El contrato acotado acepta como máximo un MiB, 10.000 registros y 4096 bytes por línea.

## Ejemplo resuelto

`WARN	retry request 42 after 50ms` se convierte en línea 1, nivel WARN, mensaje original y plantilla `retry request # after #ms`. Solo se reemplazan las secuencias de dígitos ASCII; el texto no ASCII queda intacto.

```figure
pj-log-volume-reduction-lab-1
```

## Implementa el contrato

`parse_logs(&str) -> Result<Vec<Record>,String>`; `Record{line:usize,level:String,message:String,template:String}`. `template(&str)->String` reemplaza las secuencias máximas de dígitos ASCII por #. Rechaza mensajes en blanco, una severidad inválida y caracteres de control.

Rechaza la entrada mal formada antes de producir un artefacto parcial. Las pruebas incluyen registros reservados, separados de la fixture de demostración.

## Ejecuta tu implementación

```bash
python3 scripts/project_test.py log-volume-reduction-lab --init /tmp/log-volume-reduction-lab-work
python3 scripts/project_test.py log-volume-reduction-lab --stage 1 --path /tmp/log-volume-reduction-lab-work --strict
```

La inicialización copia el andamiaje acumulado sin reemplazar tu trabajo. Implementa las funciones TODO del starter de la primera etapa; las notas de los starters posteriores describen el comportamiento nuevo. Las pruebas importan el espacio de trabajo del aprendiz. Cuando apruebes la etapa, ejecuta con tus propios datos el comando del README.

## Revisa y amplía la solución

Prueba un dígito Unicode. Explica por qué una normalización numérica más amplia podría fusionar identificadores de forma inesperada.

[Biblioteca estándar de Go](https://pkg.go.dev/std) y [biblioteca estándar de Node](https://nodejs.org/api/). Todas las fixtures y las implementaciones son originales.

# Exporta contexto compacto y cobertura

> Mide qué plantillas de diagnóstico sobreviven a la compresión.

**Tipo:** Construcción
**Lenguajes:** Rust, Python
**Etapa:** 4 de 4
**Requisitos previos:** Conocimientos básicos de funciones, colecciones y JSON. Completa las etapas anteriores si las hay.
**Tiempo:** ~2 horas

## Qué vas a construir

La salida compacta de Rust emite un objeto JSON por cada plantilla conservada, con recuentos tomados del flujo de origen completo. Python valida contra el origen los grupos exportados y calcula la cobertura de plantillas raras. El contexto puede leerlo cualquier consumidor de JSONL.

## Ejemplo resuelto

La salida uniforme conserva una plantilla y representa 199 registros de origen; rareCoverage es 0. La salida por rareza conserva dos plantillas que representan los 200 registros; rareCoverage es 1. Esto mide plantillas, no ahorro de tokens ni comprensión causal.

```figure
pj-log-volume-reduction-lab-4
```

## Implementa el contrato

En Rust, `compact(&[Record],&[Record])->String`; campos JSONL `schemaVersion,level,template,count,firstLine,lastLine,example`. En Python, `coverage(source:str,compact:str,rare_max:int=2)->dict` rechaza grupos desconocidos, duplicados, recuentos que no coinciden y localizadores inválidos.

Rechaza la entrada mal formada antes de producir un artefacto parcial. Las pruebas incluyen registros reservados, separados de la fixture de demostración.

## Ejecuta tu implementación

```bash
python3 scripts/project_test.py log-volume-reduction-lab --init /tmp/log-volume-reduction-lab-work
python3 scripts/project_test.py log-volume-reduction-lab --stage 4 --path /tmp/log-volume-reduction-lab-work --strict
```

La inicialización copia el andamiaje acumulado sin reemplazar tu trabajo. Implementa las funciones TODO del starter de la primera etapa; las notas de los starters posteriores describen el comportamiento nuevo. Las pruebas importan el espacio de trabajo del aprendiz. Cuando apruebes la etapa, ejecuta con tus propios datos el comando del README.

## Revisa y amplía la solución

Cambia rare_max y compara la exhaustividad (recall). Añade aparte una métrica de tamaño en bytes; un ejemplo largo puede hacer que menos filas ocupen más de lo esperado.

[Colecciones de Rust](https://doc.rust-lang.org/std/collections/) y [JSON de Python](https://docs.python.org/3/library/json.html).

# Escribe y recupera instantáneas atómicas

> Un fallo puede ocurrir después de que exista una salida pero antes de que la cola registre la finalización. Haz reproducible esa brecha.

**Tipo:** Construcción
**Lenguajes:** Go
**Requisitos previos:** Completa las etapas 1 a 3; entiende sus tipos exportados y sus contratos de fallo.
**Etapa:** 4 de 4
**Tiempo:** ~2 horas

## Qué vas a construir

Recupera el efecto y el libro mayor. Implementa `stage4.go` en tu espacio de trabajo inicializado. La CLI provista llama a tu implementación; no importa la solución de referencia.

## Analiza el mecanismo paso a paso

Valida cada trabajo y rechaza los identificadores duplicados antes de abrir una instantánea temporal. Escribe en el directorio de destino, sincroniza el archivo, ciérralo y luego renómbralo sobre `jobs.json`. El cargador limita el archivo a 4 MiB y rechaza el JSON truncado, los campos desconocidos y los documentos finales. Una validación fallida debe preservar la instantánea anterior.

El trabajador compuesto persiste su reclamación, lee su entrada inmutable, crea `effects/<id>.json` y luego persiste la finalización. El recibo contiene el SHA256 de la entrada, el número de bytes y el número de palabras. Un recibo temporal se sincroniza y luego se enlaza con su nombre final sin reemplazo. Si ese recibo final ya contiene los valores esperados, la recuperación lo reutiliza.

Ejecuta `go run . demo` desde tu espacio de trabajo completado. La demostración arranca un trabajador real que sale con 86 después de escribir el primer efecto. El estado muestra running v1 con un recibo. El siguiente trabajador usa el tiempo lógico 111, reclama y obtiene v3, observa el recibo existente y completa v4 con `reused_effect: true`. El segundo trabajo de muestra se completa con normalidad.

El renombrado atómico protege a quien lee del JSON parcial. No convierte la entrada, el recibo y el libro mayor en una sola transacción. Un fallo del productor puede dejar un archivo de entrada sin referenciar; una encolación idéntica lo adopta de forma segura. Sincronizar el archivo sin sincronizar el directorio no prueba durabilidad ante cortes de energía. Estos ejercicios establecen la recuperación ante fallos de proceso en un sistema de archivos local.

```figure
pj-durable-agent-jobs-4
```

## Tu contrato

```go
func ValidateJobs(jobs []Job) error
func Save(file string, jobs []Job) error
func Load(file string) ([]Job, error)
```

Conserva la firma pública y los errores de `types.go`. Las llamadas rechazadas deben preservar el estado previo del llamador. Lee [la API del proyecto](../../../API.md) para conocer los límites de archivo y de proceso del artefacto final.

## Pista de implementación

Conserva la instantánea antigua hasta que todas las operaciones sobre el archivo temporal tengan éxito. No difieras el error de Close. Sigue `runner.go` para ver cómo se componen tus funciones bajo un solo bloqueo.

## Comprueba tu trabajo

Desde la raíz del repositorio:

```bash
python3 scripts/project_test.py durable-agent-jobs --stage 4 --path /tmp/durable-agent-jobs-work --strict
```

El evaluador trabaja sobre el espacio de trabajo que seleccionas, incluidas las etapas anteriores. Su modo de referencia es una comprobación aparte para el instructor y no cuenta como finalización del aprendiz.

## Investiga un fallo

Ejecuta el experimento de fallo después de reclamar que describe el README y luego el de fallo después del efecto. Cuenta los archivos de recibo antes y después de cada recuperación. Sustituye el recibo por una llamada HTTP de pago sobre el papel: ¿qué clave de idempotencia y qué contrato de receptor duradero necesitarías?

## Fuentes y limitaciones

Estudia el [paquete os](https://pkg.go.dev/os) de la biblioteca estándar, [context](https://pkg.go.dev/context) y la [guía de pipelines de Go](https://go.dev/blog/pipelines) según los necesites. Estos ejercicios y muestras son originales. La recuperación de procesos se demuestra en un solo host; el README nombra los límites de sistema de archivos y de evaluación que debes conservar al adaptar el artefacto.

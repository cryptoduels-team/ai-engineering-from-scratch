# Ensayo de migración de base de datos

Permite que un desarrollador o un agente de código proponga migraciones de SQLite contra una copia desechable de la base de datos. Registra los invariantes de esquema y de conteo de filas antes y después, prueba los pasos de reversión declarados y expone los cambios irreversibles. Exporta un recibo de ensayo legible por máquina y una página de revisión sin tocar la base de datos de origen.

La implementación usa Python 3.10+ y la biblioteca estándar. Las muestras son datos didácticos originales. Lee [API.md](API.md) para los contratos exactos de entrada, salida y error.

## Construye tu versión

```bash
python3 scripts/project_test.py database-migration-rehearsal --init learning-artifacts/database-migration-rehearsal
python3 scripts/project_test.py database-migration-rehearsal --stage 1 --path learning-artifacts/database-migration-rehearsal --strict
```

Un espacio de trabajo nuevo falla con claridad hasta que implementes el primer contrato. Las etapas posteriores conservan tu archivo fuente. La CLI y los ayudantes de presentación provistos son andamiaje; todas las decisiones de dominio llaman a tu implementación.

```bash
python3 scripts/project_test.py database-migration-rehearsal --all --path learning-artifacts/database-migration-rehearsal --strict
cd learning-artifacts/database-migration-rehearsal
python3 cli.py samples/input.json --output my-output
```

## Ejecuta la referencia y tu propia entrada

```bash
python3 scripts/project_test.py database-migration-rehearsal --all --solution --strict
cd projects/database-migration-rehearsal/solution
python3 cli.py samples/input.json --output demo-output
python3 cli.py /absolute/path/to/your-input.json --output your-output
```

El JSON de entrada contiene database (una ruta relativa al JSON), SQL de migración, SQL de reversión e invariantes. Sin database, la demostración crea un fixture de SQLite creado para este proyecto dentro de la carpeta de salida. Las salidas son rehearsal.json, schema-diff.json y review.html. Una puerta de liberación consume rehearsal.json y exige release_ready=true, conservando la evidencia individual de invariantes y de reversión para revisión humana.

## Ejemplo resuelto y límites

Dos asistentes ocupan la tabla de origen. Una instantánea registra la sentencia CREATE TABLE, el conteo 2 y un hash de las representaciones ordenadas de las filas.

La herramienta no aplica migraciones a la base de datos original ni aprueba un despliegue. El ensayo puede consumir bastante memoria en tablas grandes; usa instantáneas locales pequeñas. El plazo de progreso de SQL de dos segundos acota las sentencias, no todo el trabajo de copia de seguridad ni de hash.

## Etapas

1. [Toma una instantánea de una base local y define invariantes](stages/01-snapshot/docs/en.md)
2. [Aplica migraciones solo a la copia desechable](stages/02-migration/docs/en.md)
3. [Ejercita la reversión y detecta pérdida de datos](stages/03-rollback/docs/en.md)
4. [Exporta evidencia para una decisión de liberación explícita](stages/04-receipt/docs/en.md)

## Referencias principales

- [Referencia técnica](https://docs.python.org/3/library/)

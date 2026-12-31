# Planificador de materiales de taller

Ayuda a quien organiza un taller a conciliar los materiales por participante, el equipo reutilizable y una instantánea de inventario. Usa conversiones de unidades explícitas y reglas de compartición declaradas para calcular faltantes, mantiene visibles las cantidades no convertibles y exporta una lista de empaque con una comparación por número de participantes.

La implementación usa Python 3.10+ y la biblioteca estándar. Las muestras son datos didácticos originales. Lee [API.md](API.md) para los contratos exactos de entrada, salida y error.

## Construye tu versión

```bash
python3 scripts/project_test.py workshop-materials-planner --init learning-artifacts/workshop-materials-planner
python3 scripts/project_test.py workshop-materials-planner --stage 1 --path learning-artifacts/workshop-materials-planner --strict
```

Un espacio de trabajo nuevo falla con claridad hasta que implementes el primer contrato. Las etapas posteriores conservan tu archivo fuente. La CLI y los ayudantes de presentación provistos son andamiaje; todas las decisiones de dominio llaman a tu implementación.

```bash
python3 scripts/project_test.py workshop-materials-planner --all --path learning-artifacts/workshop-materials-planner --strict
cd learning-artifacts/workshop-materials-planner
python3 cli.py samples/input.json --output my-output
```

## Ejecuta la referencia y tu propia entrada

```bash
python3 scripts/project_test.py workshop-materials-planner --all --solution --strict
cd projects/workshop-materials-planner/solution
python3 cli.py samples/input.json --output demo-output
python3 cli.py /absolute/path/to/your-input.json --output your-output
```

El JSON de entrada contiene participants, materials, inventory, conversions y conteos de comparación opcionales. Las salidas son packing-list.csv, shortages.json y planner.html. El deslizador admite de 0 a 100 participantes; la CLI admite enteros no negativos arbitrarios. Descarga decisions.json para guardar el conteo elegido, vuelve a ejecutar con --decisions decisions.json e importa packing-list.csv en una hoja de cálculo con csv.DictReader.

## Ejemplo resuelto y límites

Ocho participantes necesitan papel por persona y tijeras por grupo de tres. Un frasco de pegamento no tiene cantidad conocida en mililitros salvo que suministres esa conversión.

La compartición supone una sola sesión concurrente y reutilización ilimitada dentro de cada grupo. No programa talleres secuenciales, plazos de adquisición ni sustituciones de materiales.

## Etapas

1. [Modela participantes, materiales y unidades de inventario](stages/01-model/docs/en.md)
2. [Escala consumibles y equipo compartido por separado](stages/02-scale/docs/en.md)
3. [Calcula faltantes y revisa conversiones inciertas](stages/03-shortages/docs/en.md)
4. [Exporta listas de empaque y escenarios por número de participantes](stages/04-scenarios/docs/en.md)

## Referencias principales

- [Referencia técnica](https://docs.python.org/3/library/)

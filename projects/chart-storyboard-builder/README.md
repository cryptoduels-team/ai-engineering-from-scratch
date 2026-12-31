# Constructor de guiones gráficos de gráficos

Ayuda a un organizador comunitario a explicar un conjunto de datos pequeño eligiendo agregaciones y formas de gráfico explícitas a partir de los roles de las columnas. Ata cada anotación a los valores graficados, expone los datos faltantes y las elecciones de ejes, y exporta una secuencia de gráficos SVG con especificaciones de gráfico HTML y legibles por máquina.

La implementación usa Python 3.10+ y la biblioteca estándar. Las muestras son datos didácticos originales. Lee [API.md](API.md) para los contratos exactos de entrada, salida y error.

## Construye tu versión

```bash
python3 scripts/project_test.py chart-storyboard-builder --init learning-artifacts/chart-storyboard-builder
python3 scripts/project_test.py chart-storyboard-builder --stage 1 --path learning-artifacts/chart-storyboard-builder --strict
```

Un espacio de trabajo nuevo falla con claridad hasta que implementes el primer contrato. Las etapas posteriores conservan tu archivo fuente. La CLI y los ayudantes de presentación provistos son andamiaje; todas las decisiones de dominio llaman a tu implementación.

```bash
python3 scripts/project_test.py chart-storyboard-builder --all --path learning-artifacts/chart-storyboard-builder --strict
cd learning-artifacts/chart-storyboard-builder
python3 cli.py samples/input.json --output my-output
```

## Ejecuta la referencia y tu propia entrada

```bash
python3 scripts/project_test.py chart-storyboard-builder --all --solution --strict
cd projects/chart-storyboard-builder/solution
python3 cli.py samples/input.json --output demo-output
python3 cli.py /absolute/path/to/your-input.json --output your-output
```

El JSON de entrada contiene csv, roles, periods opcionales y charts [{grammar,reducer,annotations}]. Las salidas son chart-N.svg, chart-specs.json y storyboard.html. El consumidor carga chart-specs.json, elige cada entrada de charts y llama a render_svg(spec); esto reproduce el visual portable sin el CSV de entrada.

## Ejemplo resuelto y límites

La tabla de asistencia creada tiene valores 8 y 10 en la semana 1, en blanco en la semana 2 y 12 en la semana 4. Un valor en blanco no tiene valor numérico.

Esta herramienta admite barras categóricas y líneas ordenadas con un orden de periodos explícito. No infiere fechas, causalidad ni intervalos de confianza; usa un análisis estadístico aparte para eso.

## Etapas

1. [Perfila columnas y declara sus roles y unidades](stages/01-roles/docs/en.md)
2. [Calcula agregados y elige una gramática de gráfico](stages/02-aggregate/docs/en.md)
3. [Ata las anotaciones a los valores realmente graficados](stages/03-annotations/docs/en.md)
4. [Exporta un guion gráfico accesible y un recibo de datos](stages/04-publish/docs/en.md)

## Referencias principales

- [Referencia técnica](https://docs.python.org/3/library/)

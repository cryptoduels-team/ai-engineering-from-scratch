# Buscador de rutas de aprendizaje comunitario

Ayuda a un aprendiz a elegir una secuencia factible a partir de un catálogo explícito de talleres y recursos. Combina grafos de requisitos previos, metas declaradas y un presupuesto de tiempo, explica por qué se seleccionó cada recurso y exporta un mapa de aprendizaje HTML editable con una ruta legible por máquina para otra plataforma de cursos.

La implementación usa Python 3.10+ y la biblioteca estándar. Las muestras son datos didácticos originales. Lee [API.md](API.md) para los contratos exactos de entrada, salida y error.

## Construye tu versión

```bash
python3 scripts/project_test.py community-learning-path-finder --init learning-artifacts/community-learning-path-finder
python3 scripts/project_test.py community-learning-path-finder --stage 1 --path learning-artifacts/community-learning-path-finder --strict
```

Un espacio de trabajo nuevo falla con claridad hasta que implementes el primer contrato. Las etapas posteriores conservan tu archivo fuente. La CLI y los ayudantes de presentación provistos son andamiaje; todas las decisiones de dominio llaman a tu implementación.

```bash
python3 scripts/project_test.py community-learning-path-finder --all --path learning-artifacts/community-learning-path-finder --strict
cd learning-artifacts/community-learning-path-finder
python3 cli.py samples/input.json --output my-output
```

## Ejecuta la referencia y tu propia entrada

```bash
python3 scripts/project_test.py community-learning-path-finder --all --solution --strict
cd projects/community-learning-path-finder/solution
python3 cli.py samples/input.json --output demo-output
python3 cli.py /absolute/path/to/your-input.json --output your-output
```

El JSON de entrada contiene resources, goals, budget e ids completados opcionales. Las salidas son learning-map.html, path.json y unmet-prerequisites.json. Edita el JSON de progreso del HTML y descarga decisions.json, luego vuelve a ejecutar con --decisions decisions.json. Una plataforma de cursos importa las entradas de ruta de path.json en el orden del arreglo, conservando los campos id, prerequisites, minutes y completed.

## Ejemplo resuelto y límites

El mapeo del vecindario empieza con conceptos básicos de coordenadas, luego la recolección en campo y después la publicación. El análisis avanzado además pide un requisito externo de estadística.

Las ediciones del HTML representan progreso autoinformado. El importador valida la coherencia de dependencias y las huellas, no la identidad del aprendiz ni el éxito en la evaluación.

## Etapas

1. [Modela recursos, metas y relaciones de requisitos previos](stages/01-catalog/docs/en.md)
2. [Encuentra rutas factibles y expón los requisitos previos faltantes](stages/02-closure/docs/en.md)
3. [Ordena las alternativas bajo un presupuesto de tiempo explícito](stages/03-rank/docs/en.md)
4. [Exporta un mapa de aprendizaje editable y un contrato de integración](stages/04-progress/docs/en.md)

## Referencias principales

- [Referencia técnica](https://docs.python.org/3/library/)

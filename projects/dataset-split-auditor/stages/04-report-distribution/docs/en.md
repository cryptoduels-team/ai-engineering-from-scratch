# Informa del tamaño de cada partición y de las fugas entre ellas

Etapa 4 de 4. Lee los [requisitos previos del proyecto](../../../README.md) antes de empezar; esta etapa se apoya en los contratos anteriores.

## Qué cambia

Una partición limpia puede seguir siendo inútil cuando casi todos los registros caen en entrenamiento. Informa el conteo de filas, el conteo de grupos y la fuga en un solo artefacto. Mantener juntos estos números impide que una afirmación de fuga cero oculte un conjunto de prueba vacío.

El verificador no certifica representatividad estadística. Las tareas que dependen del tiempo suelen necesitar una partición cronológica, que este proyecto deja deliberadamente como extensión posterior.

## Recorre un caso concreto

Un informe con cero fugas y `test_rows=0` no es usable. La muestra sucia provista tiene ambas particiones pero igual falla porque sigue habiendo evidencia de contenido y de grupo. Son motivos distintos para el mismo desenlace de la puerta.

```figure
pj-dataset-split-auditor-4
```

Cambia las entradas del laboratorio y calcula el resultado antes de leer sus métricas. La figura calcula a partir de esas entradas; las pruebas de implementación de abajo siguen siendo la fuente de la evidencia de finalización.

## Implementa el contrato

Implementa `summarize` según el contrato indicado.

Usa el [contrato público de API](../../../API.md) y las firmas tipadas del espacio de trabajo inicial. Devuelve valores desde las funciones del núcleo y deja que el controlador provisto se encargue de leer archivos, analizar argumentos y presentar resultados.

La CLI compone `summarize` con índices de procedencia y, de forma opcional, devuelve el código de salida 2. Un trabajo de CI debería conservar el artefacto JSON aunque la puerta falle, para que quien revise pueda localizar el problema.

## Verifica e inspecciona

Desde la raíz del repositorio, inicializa una vez con `python3 scripts/project_test.py dataset-split-auditor --init learning-artifacts/dataset-split-auditor`. Después califica de forma acumulativa:

```bash
python3 scripts/project_test.py dataset-split-auditor --stage 4 --path learning-artifacts/dataset-split-auditor --strict
```

Un espacio de trabajo nuevo debería fallar hasta que implementes el contrato. Cuando estén completas todas las etapas, ejecuta tu artefacto real con la muestra provista:

```bash
cd learning-artifacts/dataset-split-auditor
python3 cli.py samples/input.json --output split-audit.json --html split-audit.html
```

## Investiga el límite de fallo

Crea un par limpio propio, ejecuta `--check` y confirma el código de salida 0. Agrega una copia normalizada con un id nuevo y confirma el código 2 con ambos ids originales en el artefacto.

La normalización encuentra copias normalizadas exactas, no paráfrasis. El hash estable de grupos no garantiza clases balanceadas ni una evaluación respetuosa del tiempo. El texto fuente permanece presente en las particiones exportadas.


## Referencias

[Referencia técnica principal](https://scikit-learn.org/stable/common_pitfalls.html)

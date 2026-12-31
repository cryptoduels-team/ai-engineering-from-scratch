# Distribuye los grupos mediante un hash estable

Etapa 3 de 4. Lee los [requisitos previos del proyecto](../../../README.md) antes de empezar; esta etapa se apoya en los contratos anteriores.

## Qué cambia

Particiona grupos, no filas. Calcula el hash de la semilla y el id de grupo para obtener una fracción estable y compárala con la fracción de prueba solicitada. Todas las filas de un grupo siguen la misma decisión, sin importar el orden de entrada.

El particionado por hash da una fracción esperada en lugar de un conteo exacto de filas. Los conjuntos de datos pequeños pueden tener una partición vacía. Infórmalo con honestidad en lugar de mover una fila y romper el aislamiento de grupos.

## Recorre un caso concreto

Si incident-A contiene nueve mensajes e incident-B contiene uno, una partición de grupos al 50 por ciento puede dar nueve filas de entrenamiento y una de prueba. Mover un mensaje para equilibrar los conteos reintroduciría la fuga del incidente.

```figure
pj-dataset-split-auditor-3
```

Cambia las entradas del laboratorio y calcula el resultado antes de leer sus métricas. La figura calcula a partir de esas entradas; las pruebas de implementación de abajo siguen siendo la fuente de la evidencia de finalización.

## Implementa el contrato

Implementa `split_groups` según el contrato indicado.

Usa el [contrato público de API](../../../API.md) y las firmas tipadas del espacio de trabajo inicial. Devuelve valores desde las funciones del núcleo y deja que el controlador provisto se encargue de leer archivos, analizar argumentos y presentar resultados.

Deriva la decisión de partición de la semilla más el grupo, nunca del orden de las filas de entrada. Invertir la lista de entrada puede cambiar el orden de las filas, pero debe conservar la pertenencia a la partición de cada id.

## Verifica e inspecciona

Desde la raíz del repositorio, inicializa una vez con `python3 scripts/project_test.py dataset-split-auditor --init learning-artifacts/dataset-split-auditor`. Después califica de forma acumulativa:

```bash
python3 scripts/project_test.py dataset-split-auditor --stage 3 --path learning-artifacts/dataset-split-auditor --strict
```

Un espacio de trabajo nuevo debería fallar hasta que implementes el contrato. Cuando estén completas todas las etapas, ejecuta tu artefacto real con la muestra provista:

```bash
cd learning-artifacts/dataset-split-auditor
python3 cli.py samples/input.json --output split-audit.json --html split-audit.html
```

## Investiga el límite de fallo

Genera 20 grupos de tamaños distintos, cambia la semilla y compara el aislamiento de grupos y el balance de filas por separado.




## Referencias

[Referencia técnica principal](https://scikit-learn.org/stable/common_pitfalls.html)

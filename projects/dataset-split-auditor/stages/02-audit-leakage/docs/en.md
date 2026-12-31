# Detecta duplicados y grupos compartidos entre particiones

Etapa 2 de 4. Lee los [requisitos previos del proyecto](../../../README.md) antes de empezar; esta etapa se apoya en los contratos anteriores.

## Qué cambia

La fuga de contenido y la fuga de grupos son distintas. Dos mensajes de soporte distintos del mismo incidente pueden filtrar la respuesta aunque su texto difiera. Sigue tanto los hashes de contenido normalizado como los ids de grupo entre particiones.

Devuelve los hashes y nombres de grupo que colisionan, no solo un porcentaje. Quien revisa necesita localizar los registros. Rechaza ids de registro duplicados porque vuelven ambigua esa evidencia.

## Recorre un caso concreto

train-a y test-a comparten texto normalizado en incidentes distintos. train-a y test-b tienen texto distinto pero comparten incident-1. El informe conserva dos listas de evidencia independientes con los ids de registro exactos involucrados.

```figure
pj-dataset-split-auditor-2
```

Cambia las entradas del laboratorio y calcula el resultado antes de leer sus métricas. La figura calcula a partir de esas entradas; las pruebas de implementación de abajo siguen siendo la fuente de la evidencia de finalización.

## Implementa el contrato

Implementa `audit` según el contrato indicado.

Usa el [contrato público de API](../../../API.md) y las firmas tipadas del espacio de trabajo inicial. Devuelve valores desde las funciones del núcleo y deja que el controlador provisto se encargue de leer archivos, analizar argumentos y presentar resultados.

Construye índices de valor a id de registro para ambos lados y luego interseca las claves. El hash por sí solo prueba una colisión pero no le dice a quien empieza qué filas fuente inspeccionar.

## Verifica e inspecciona

Desde la raíz del repositorio, inicializa una vez con `python3 scripts/project_test.py dataset-split-auditor --init learning-artifacts/dataset-split-auditor`. Después califica de forma acumulativa:

```bash
python3 scripts/project_test.py dataset-split-auditor --stage 2 --path learning-artifacts/dataset-split-auditor --strict
```

Un espacio de trabajo nuevo debería fallar hasta que implementes el contrato. Cuando estén completas todas las etapas, ejecuta tu artefacto real con la muestra provista:

```bash
cd learning-artifacts/dataset-split-auditor
python3 cli.py samples/input.json --output split-audit.json --html split-audit.html
```

## Investiga el límite de fallo

Asigna a dos registros el mismo id. Rechaza antes de construir la evidencia porque la ubicación resultante sería ambigua.




## Referencias

[Referencia técnica principal](https://scikit-learn.org/stable/common_pitfalls.html)

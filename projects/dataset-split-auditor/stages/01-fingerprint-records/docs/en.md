# Calcula la huella de cada registro normalizado

Etapa 1 de 4. Lee los [requisitos previos del proyecto](../../../README.md) antes de empezar; esta etapa se apoya en los contratos anteriores.

## Qué cambia

Una partición aleatoria puede colocar el mismo ejemplo en train y en test con ids distintos. Normaliza Unicode, espacios y mayúsculas antes de calcular el hash del contenido. Mantén los ids separados de las huellas de contenido para que los registros renombrados sigan colisionando.

La normalización es una política explícita. Detecta duplicados normalizados exactos, no paráfrasis, imágenes ni código semánticamente equivalente. Calcular el hash no vuelve anónimo el contenido cuando el espacio de entrada es adivinable.

## Recorre un caso concreto

Las cadenas "Ｒetry  NOW" y "retry now" se normalizan al mismo texto bajo NFKC, plegado de mayúsculas y colapso de espacios. Sus ids de registro pueden diferir, pero sus huellas de contenido deben coincidir.

```figure
pj-dataset-split-auditor-1
```

Cambia las entradas del laboratorio y calcula el resultado antes de leer sus métricas. La figura calcula a partir de esas entradas; las pruebas de implementación de abajo siguen siendo la fuente de la evidencia de finalización.

## Implementa el contrato

Implementa `fingerprint` según el contrato indicado.

Usa el [contrato público de API](../../../API.md) y las firmas tipadas del espacio de trabajo inicial. Devuelve valores desde las funciones del núcleo y deja que el controlador provisto se encargue de leer archivos, analizar argumentos y presentar resultados.

Aplica la normalización antes de la codificación UTF-8 y del hash. Nunca calcules el hash de la representación de un diccionario, cuyo orden y metadatos incidentales cambian con independencia del contenido.

## Verifica e inspecciona

Desde la raíz del repositorio, inicializa una vez con `python3 scripts/project_test.py dataset-split-auditor --init learning-artifacts/dataset-split-auditor`. Después califica de forma acumulativa:

```bash
python3 scripts/project_test.py dataset-split-auditor --stage 1 --path learning-artifacts/dataset-split-auditor --strict
```

Un espacio de trabajo nuevo debería fallar hasta que implementes el contrato. Cuando estén completas todas las etapas, ejecuta tu artefacto real con la muestra provista:

```bash
cd learning-artifacts/dataset-split-auditor
python3 cli.py samples/input.json --output split-audit.json --html split-audit.html
```

## Investiga el límite de fallo

Prueba "retry now!". La puntuación sigue siendo significativa, así que este contrato no debería afirmar que coincide con "retry now".




## Referencias

[Referencia técnica principal](https://scikit-learn.org/stable/common_pitfalls.html)

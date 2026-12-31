# Valida un plan de inspección en la nube acotado

Etapa 1 de 4. Lee los [requisitos previos del proyecto](../../../README.md) antes de empezar; esta etapa se apoya en los contratos anteriores.

## Qué cambia

El modelo propone intención; un validador determinista otorga autoridad. Acepta solo operaciones de lectura nombradas explícitamente y resource ids del alcance del llamador. Rechaza claves desconocidas y planes sobredimensionados para que las instrucciones adicionales generadas por el modelo no se conviertan en silencio en parámetros ejecutables.

## Resuelve un caso concreto

Un plan de incidente de checkout contiene metrics.read checkout y logs.read checkout. Ambos caben en scope={checkout}. Reemplazar logs.read por logs.delete debe rechazar la propuesta completa antes de la primera llamada al proveedor.

```figure
pj-cloud-agent-with-aws-strands-1
```

Cambia las entradas del laboratorio y calcula el resultado antes de leer sus métricas. La figura calcula a partir de esas entradas; las pruebas de implementación de abajo siguen siendo la fuente de evidencia de finalización.

## Implementa el contrato

Implementa `plan.py`: `validate_plan`. Este artefacto es la etapa 1 de Cloud Agent With AWS Strands. Consume entradas explícitas y devuelve un resultado inspeccionable que la siguiente etapa puede usar.

Usa el [contrato de API pública](../../../API.md) y las firmas tipadas del starter. Devuelve valores desde las funciones centrales y deja que el driver provisto se encargue de la entrada de archivos, el análisis de argumentos y la presentación.

Exige exactamente las claves operation y resource. No dejes que una propiedad extra shell o region se convierta en parámetro de ejecución porque el modelo la incluyó.

## Verifica y examina el resultado

Desde la raíz del repositorio, inicializa una vez con `python3 scripts/project_test.py cloud-agent-with-aws-strands --init learning-artifacts/cloud-agent-with-aws-strands`. Después evalúa de forma acumulativa:

```bash
python3 scripts/project_test.py cloud-agent-with-aws-strands --stage 1 --path learning-artifacts/cloud-agent-with-aws-strands --strict
```

Un espacio de trabajo nuevo debe fallar hasta que implementes el contrato. Cuando todas las etapas estén completas, ejecuta tu artefacto real con la muestra provista:

```bash
cd learning-artifacts/cloud-agent-with-aws-strands
python3 cli.py samples/input.json --output incident.json
```

## Investiga en qué condiciones falla

Añade un segundo recurso inventory-api fuera del alcance. El espía de llamadas al proveedor debe quedar vacío después de que la validación falle.




## Referencias

[Referencia 1](https://strandsagents.com/docs/user-guide/concepts/model-providers/custom_model_provider/)

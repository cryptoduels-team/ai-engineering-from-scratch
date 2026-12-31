# Ejecuta lecturas dentro de presupuestos de pasos y respuestas

Etapa 2 de 4. Lee los [requisitos previos del proyecto](../../../README.md) antes de empezar; esta etapa se apoya en los contratos anteriores.

## Qué cambia

Carga los pasos antes de iniciar una operación y carga la salida serializada antes de retenerla. Los límites de salida no pueden deshacer el costo de una llamada, pero evitan que un resultado grande inunde el contexto posterior. Conserva los resultados parciales y un estado terminal explícito para que una parada por presupuesto siga siendo diagnosticable.

## Resuelve un caso concreto

Con max_steps=2, un plan de tres acciones retiene como máximo dos resultados. Con max_chars=1, el primer proveedor puede ejecutarse antes de que su resultado se juzgue demasiado grande; no se retiene ninguna salida.

```figure
pj-cloud-agent-with-aws-strands-2
```

Cambia las entradas del laboratorio y calcula el resultado antes de leer sus métricas. La figura calcula a partir de esas entradas; las pruebas de implementación de abajo siguen siendo la fuente de evidencia de finalización.

## Implementa el contrato

Implementa `executor.py`: `execute`. Este artefacto es la etapa 2 de Cloud Agent With AWS Strands. Consume entradas explícitas y devuelve un resultado inspeccionable que la siguiente etapa puede usar.

Usa el [contrato de API pública](../../../API.md) y las firmas tipadas del starter. Devuelve valores desde las funciones centrales y deja que el driver provisto se encargue de la entrada de archivos, el análisis de argumentos y la presentación.

Un presupuesto de pasos limita el despacho. Un presupuesto de salida serializada limita el contexto retenido. Nombra garantías distintas en el resultado y conserva las filas ya completadas al agotarse.

## Verifica y examina el resultado

Desde la raíz del repositorio, inicializa una vez con `python3 scripts/project_test.py cloud-agent-with-aws-strands --init learning-artifacts/cloud-agent-with-aws-strands`. Después evalúa de forma acumulativa:

```bash
python3 scripts/project_test.py cloud-agent-with-aws-strands --stage 2 --path learning-artifacts/cloud-agent-with-aws-strands --strict
```

Un espacio de trabajo nuevo debe fallar hasta que implementes el contrato. Cuando todas las etapas estén completas, ejecuta tu artefacto real con la muestra provista:

```bash
cd learning-artifacts/cloud-agent-with-aws-strands
python3 cli.py samples/input.json --output incident.json
```

## Investiga en qué condiciones falla

Devuelve una cadena de 1000 caracteres desde la primera lectura. Muestra por qué acotar los bytes de respuesta del proveedor es una responsabilidad separada del adaptador.




## Referencias

[Referencia 1](https://strandsagents.com/docs/user-guide/concepts/model-providers/custom_model_provider/)

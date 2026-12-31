# Reintenta las lecturas fallidas y reutiliza los resultados

Etapa 3 de 4. Lee los [requisitos previos del proyecto](../../../README.md) antes de empezar; esta etapa se apoya en los contratos anteriores.

## Qué cambia

Reintenta una lectura solo si se agota el tiempo de espera. Guarda los resultados correctos en caché con una clave canónica que identifique la acción. Si faltan permisos, comunica el error de inmediato. Limita la caché a la solicitud actual: como el estado de la nube cambia, una caché persistente necesita un plazo de validez (TTL) o una versión explícita para evitar el uso de datos obsoletos.

## Resuelve un caso concreto

El plan lee las métricas de checkout dos veces. La primera llamada agota el tiempo una vez y luego tiene éxito; la segunda lectura lógica reutiliza el valor en caché. Llamadas al proveedor=2, lecturas lógicas completadas=2, aciertos de caché=1.

```figure
pj-cloud-agent-with-aws-strands-3
```

Cambia las entradas del laboratorio y calcula el resultado antes de leer sus métricas. La figura calcula a partir de esas entradas; las pruebas de implementación de abajo siguen siendo la fuente de evidencia de finalización.

## Implementa el contrato

Implementa `retry.py`: `request_key`, `cached_read`. Este artefacto es la etapa 3 de Cloud Agent With AWS Strands. Consume entradas explícitas y devuelve un resultado inspeccionable que la siguiente etapa puede usar.

Usa el [contrato de API pública](../../../API.md) y las firmas tipadas del starter. Devuelve valores desde las funciones centrales y deja que el driver provisto se encargue de la entrada de archivos, el análisis de argumentos y la presentación.

Guarda en caché solo los resultados exitosos bajo un par canónico de operación y recurso. Los errores de permisos se saltan el bucle de reintentos por timeout; repetirlos no puede otorgar autoridad.

## Verifica y examina el resultado

Desde la raíz del repositorio, inicializa una vez con `python3 scripts/project_test.py cloud-agent-with-aws-strands --init learning-artifacts/cloud-agent-with-aws-strands`. Después evalúa de forma acumulativa:

```bash
python3 scripts/project_test.py cloud-agent-with-aws-strands --stage 3 --path learning-artifacts/cloud-agent-with-aws-strands --strict
```

Un espacio de trabajo nuevo debe fallar hasta que implementes el contrato. Cuando todas las etapas estén completas, ejecuta tu artefacto real con la muestra provista:

```bash
cd learning-artifacts/cloud-agent-with-aws-strands
python3 cli.py samples/input.json --output incident.json
```

## Investiga en qué condiciones falla

Cambia el segundo recurso a otro servicio dentro del alcance. Debe producir una clave de caché distinta aunque la operación sea idéntica.




## Referencias

[Referencia 1](https://strandsagents.com/docs/user-guide/concepts/model-providers/custom_model_provider/)

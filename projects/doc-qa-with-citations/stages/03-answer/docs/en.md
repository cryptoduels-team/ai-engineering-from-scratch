# Acepta solo respuestas sustentadas en fragmentos recuperados

La etapa 3 de 4. Lee los [requisitos previos del proyecto](../../../README.md) antes de empezar; esta etapa se apoya en los contratos anteriores.

## Qué cambia

Pide al modelo que seleccione una cita exacta y un id de fuente, y luego valida ambos. Un subcadena citada da un fragmento comprobable; no garantiza que la fuente sea verdadera. Una recuperación vacía devuelve una abstención explícita sin llamar al modelo. Un redactor posterior que parafrasee necesitaría otra puerta de soporte.

## Resuelve un caso concreto

La fuente dice "Cache expires in sixty seconds. Bananas are yellow." Ambas frases son citables. Para una pregunta sobre la caché, la frase de los plátanos pasa la comprobación de subcadena exacta, pero la CLI compuesta la marca needs_review porque no se solapa ningún término significativo de la consulta.

```figure
pj-doc-qa-with-citations-3
```

Cambia las entradas del laboratorio y calcula el resultado antes de leer sus métricas. La figura calcula a partir de esas entradas; las pruebas de implementación de abajo siguen siendo la evidencia de completitud.

## Implementa el contrato

Implementa `answer.py`: `answer`. Este artefacto es la etapa 3 de Document QA With Citations y LangChain. Consume entradas explícitas y devuelve un resultado inspeccionable que la siguiente etapa puede usar.

Usa el [contrato de la API pública](../../../API.md) y las firmas del esqueleto tipado. Devuelve los valores desde las funciones centrales y deja que el controlador provisto se encargue de la entrada de archivos, del análisis de argumentos y de la presentación.

Primero valida el id de fuente y la cita exacta, y después recupera los desplazamientos desde el fragmento citado. Mantén la relevancia como una política separada y con límites explícitos, en lugar de fingir que la cita prueba la respuesta.

## Verifica y examina el resultado

Desde la raíz del repositorio, inicializa una vez con `python3 scripts/project_test.py doc-qa-with-citations --init learning-artifacts/doc-qa-with-citations`. Después evalúa de forma acumulativa:

```bash
python3 scripts/project_test.py doc-qa-with-citations --stage 3 --path learning-artifacts/doc-qa-with-citations --strict
```

Un espacio de trabajo recién inicializado debe fallar hasta que implementes el contrato. Cuando hayas completado todas las etapas, ejecuta tu artefacto real con la muestra provista:

```bash
cd learning-artifacts/doc-qa-with-citations
python3 cli.py samples/docs "When does cache expire?" --output answer.json --html answer.html
```

## Investiga en qué condiciones falla

Devuelve una cita exacta de un id de fragmento distinto. La puerta de respuesta debe rechazarla incluso si el mismo texto existe en otra parte del corpus.




## Referencias

[Referencia 1](https://docs.langchain.com/oss/python/integrations/splitters/recursive_text_splitter)

# Carga documentos locales con procedencia estable

La etapa 1 de 4. Lee los [requisitos previos del proyecto](../../../README.md) antes de empezar; esta etapa se apoya en los contratos anteriores.

## Qué cambia

Conserva la identidad de la fuente, el hash del contenido y los desplazamientos exactos antes de recuperar cualquier cosa. Las ventanas de caracteres son una línea base deliberadamente simple: el solapamiento preserva el contexto cerca de los bordes, pero no crea evidencia nueva. El cargador rechaza los enlaces simbólicos que escapan de su raíz, de modo que un escaneo de documentos no puede leer en silencio otro directorio.

## Resuelve un caso concreto

Para el texto abcdef, con tamaño 4 y solapamiento 1 se produce [0,4)="abcd" y luego [3,6)="def". El desplazamiento se mide en caracteres Unicode, no en bytes UTF-8, y el SHA-256 del archivo identifica la versión exacta de la fuente.

```figure
pj-doc-qa-with-citations-1
```

Cambia las entradas del laboratorio y calcula el resultado antes de leer sus métricas. La figura calcula a partir de esas entradas; las pruebas de implementación de abajo siguen siendo la evidencia de completitud.

## Implementa el contrato

Implementa `documents.py`: `load_documents`, `chunk_document`. Este artefacto es la etapa 1 de Document QA With Citations y LangChain. Consume entradas explícitas y devuelve un resultado inspeccionable que la siguiente etapa puede usar.

Usa el [contrato de la API pública](../../../API.md) y las firmas del esqueleto tipado. Devuelve los valores desde las funciones centrales y deja que el controlador provisto se encargue de la entrada de archivos, del análisis de argumentos y de la presentación.

Detente en cuanto un fragmento alcance el final de la fuente. De lo contrario, un fragmento final corto puede generar otra ventana redundante. Resuelve cada ruta y rechaza los enlaces simbólicos que escapan de la raíz.

## Verifica y examina el resultado

Desde la raíz del repositorio, inicializa una vez con `python3 scripts/project_test.py doc-qa-with-citations --init learning-artifacts/doc-qa-with-citations`. Después evalúa de forma acumulativa:

```bash
python3 scripts/project_test.py doc-qa-with-citations --stage 1 --path learning-artifacts/doc-qa-with-citations --strict
```

Un espacio de trabajo recién inicializado debe fallar hasta que implementes el contrato. Cuando hayas completado todas las etapas, ejecuta tu artefacto real con la muestra provista:

```bash
cd learning-artifacts/doc-qa-with-citations
python3 cli.py samples/docs "When does cache expire?" --output answer.json --html answer.html
```

## Investiga en qué condiciones falla

Coloca un carácter multibyte antes de un fragmento citado. Comprueba que el corte de cadenas de Python, los desplazamientos devueltos y el renderizador usen la misma unidad.




## Referencias

[Referencia 1](https://docs.langchain.com/oss/python/integrations/splitters/recursive_text_splitter)

# Combina todos los intervalos que se superponen

> Elimina patrones acotados de texto sensible antes de que los registros entren a un pipeline de modelos.

**Tipo:** Construcción
**Lenguajes:** Python
**Requisitos previos:** Las etapas anteriores del proyecto
**Tiempo:** ~120 minutos

## Objetivos de aprendizaje

- Implementa el contrato de la función pública y rechaza la entrada no soportada.
- Predice el ejemplo resuelto antes de ejecutar la herramienta.
- Explica los casos de fallo con la evidencia almacenada.
- Reutiliza la salida en la siguiente etapa del pipeline.

## Qué vas a construir

Valida cada rango y ordena una copia. Los rangos que se intersecan forman una sola unión con los tipos únicos ordenados. Los rangos adyacentes siguen separados. No elimines una coincidencia anidada pequeña y expongas por accidente el resto de una mayor.

```text
merge_spans(spans, text_length) -> list[dict]
```

## Resuelve un ejemplo

```python
merge_spans([{'start': 1, 'end': 4, 'kind': 'LITERAL'}, {'start': 3, 'end': 6, 'kind': 'LITERAL'}], 6)
```

Valor esperado:

```text
[{'start': 1, 'end': 6, 'kinds': ['LITERAL']}]
```

En `banana`, el literal `ana` aparece en [1,4) y en [3,6). El intervalo fusionado es [1,6), que cubre cinco caracteres una sola vez. Mantén un intervalo final en curso y extiende su final cuando el siguiente inicio queda antes de él. La igualdad es adyacencia, no solapamiento.

## Laboratorio interactivo

```figure
pj-sensitive-text-redaction-gate-2
```

Cambia una entrada del mecanismo. Predice qué valor intermedio debe cambiar y luego compara el resultado calculado. El diagrama ilustra el contrato de esta etapa; el evaluador local prueba tu código Python real.

## Impleméntalo

Abre el `main.py` de tu espacio de trabajo del aprendiz. Implementa la función de esta etapa con estructuras de datos explícitas. Conserva los contratos de las etapas anteriores. La CLI y el renderizador HTML se suministraron en la inicialización; no sustituyen a la implementación que estás escribiendo. Las pruebas de la etapa importan `PROJECT_WORKSPACE`, así que editar un archivo del instructor no completa tu versión.

## Casos de fallo

Rechaza desplazamientos booleanos, inicios negativos, rangos vacíos, finales más allá de text_length y tipos no soportados. Nunca modifiques los rangos de quien llama.

## Comprueba el resultado

Desde la raíz del repositorio:

```bash
python3 scripts/project_test.py sensitive-text-redaction-gate --stage 2 --path learning-artifacts/sensitive-text-redaction-gate --strict
```

El evaluador es acumulado. Lee la primera aserción que falla, repítela con la entrada más pequeña y corrige la función responsable. Comprueba casos ordinarios, condiciones límite, valores mal formados y fixtures independientes. El equivalente solo para el instructor es `--stage 2 --solution --strict`.

## Usa y amplía la solución

Cuando pasen las cuatro etapas, usa la CLI provista con tu propio JSONL:

```bash
cd learning-artifacts/sensitive-text-redaction-gate
python3 cli.py samples/input.jsonl --literals samples/literals.json --output demo-output
```

Escribe un caso retenido adicional que difiera del ejemplo resuelto. Explica por qué su resultado se deriva del contrato y no de coincidir con una muestra codificada. Mantén explícito el comportamiento no soportado. Ampliar el formato de entrada aceptado exige nuevos ejemplos de contrato y pruebas antes de cambiar la implementación.

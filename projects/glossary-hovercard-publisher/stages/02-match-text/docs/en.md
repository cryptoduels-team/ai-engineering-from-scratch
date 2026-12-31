# Empareja frases dentro de nodos de texto elegibles

**Tipo:** Construcción
**Lenguaje:** TypeScript
**Etapa:** 2 de 4
**Tiempo:** ~2 horas
**Requisitos previos:** TypeScript básico, objetos JSON, arreglos y ejecutar Node 22.18 o posterior. Completa primero las etapas anteriores.

## Qué construyes

Localiza la frase elegible más larga en cada límite de palabra.

## Contrato público

```typescript
matchTerms(text: string, terms: Term[]): Match[]
```

Devuelve `{termId,start,end,text}` ordenados y sin solapamiento, con desplazamientos UTF-16 basados en cero y fin exclusivo. Empareja sin distinguir mayúsculas. Los caracteres de palabra son letras Unicode, números y guion bajo. Prefiere la frase más larga en cada posición. El análisis de HTML llega en la etapa siguiente.

El espacio de trabajo inicial contiene los tipos públicos, los esqueletos de funciones, la CLI y los fixtures de entrada originales. Cambia `main.ts`; la CLI ya está provista. Las etapas se acumulan sin reemplazar tu implementación anterior. Las pruebas importan el espacio de trabajo del aprendiz seleccionado por `PROJECT_WORKSPACE`.

## Ejemplo resuelto

En `Map scale, then map`, los desplazamientos 0..9 seleccionan `map scale` y 16..19 seleccionan `map`. Una definición aislada de `map` no debe consumir el inicio de la frase más larga.

```figure
pj-glossary-hovercard-publisher-2
```

Cambia los controles de la figura, predice los valores intermedios y compara el cálculo con tu implementación. La figura explica el mecanismo; el calificador ejecuta las funciones reales.

## Implementa y verifica

```bash
python3 scripts/project_test.py glossary-hovercard-publisher --init my-glossary-hovercard-publisher
python3 scripts/project_test.py glossary-hovercard-publisher --stage 2 --path my-glossary-hovercard-publisher --strict
```

Inicializa una sola vez. La primera etapa nueva falla a propósito con un error con nombre de no implementado. Conserva las firmas y rechaza las entradas mal formadas con errores útiles. Deja las entradas sin cambios. Cada etapa incluye entradas reservadas separadas; aprobar solo la demostración no basta.

## Casos de fallo y pistas

La palabra `map` no debe coincidir dentro de `mapping`. `map scale` gana a `map` en el mismo inicio. Conserva las mayúsculas originales de la visualización.

## Usa tu resultado

Después de la etapa cuatro, pasa un archivo JSON propio por el mismo punto de entrada:

```bash
cd my-glossary-hovercard-publisher
node cli.ts sample.json output
```

Una lección HTML anotada, glossary.json y un informe de cobertura de términos. Abre `output/report.html` e inspecciona los archivos acompañantes legibles por máquina.

## Extiéndelo

Agrega segmentación específica por idioma y explica los límites que cambian.

Alcance: el HTML de entrada es un fragmento balanceado dentro de un subconjunto deliberadamente pequeño, no una página web arbitraria. Las frases nunca cruzan elementos ni límites de entidad. Los botones nativos aportan la interacción por teclado; la calidad del glosario sigue siendo una decisión editorial.

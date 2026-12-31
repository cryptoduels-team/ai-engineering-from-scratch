# Exporta la lección y el paquete de glosario reutilizable

**Tipo:** Construcción
**Lenguaje:** TypeScript
**Etapa:** 4 de 4
**Tiempo:** ~2 horas
**Requisitos previos:** TypeScript básico, objetos JSON, arreglos y ejecutar Node 22.18 o posterior. Completa primero las etapas anteriores.

## Qué construyes

Entrega una lección independiente con el glosario exacto que la produjo.

## Contrato público

```typescript
publishGlossary(lesson: string, terms: Term[]): {html: string; glossary: Term[]; coverage: Coverage[]}
```

Devuelve una página HTML completa, el glosario copiado y la cobertura. La página incluye la lección anotada real y un botón para descargar el glosario. Conecta cada botón de término para alternar su `span` de definición hermano y `aria-expanded`; la activación nativa del botón admite Enter y Espacio. Las exportaciones JSON deben poder ir y volver por `validateGlossary`. Las definiciones y el JSON incrustado no deben introducir HTML ejecutable.

El espacio de trabajo inicial contiene los tipos públicos, los esqueletos de funciones, la CLI y los fixtures de entrada originales. Cambia `main.ts`; la CLI ya está provista. Las etapas se acumulan sin reemplazar tu implementación anterior. Las pruebas importan el espacio de trabajo del aprendiz seleccionado por `PROJECT_WORKSPACE`.

## Ejemplo resuelto

Publica la muestra, abre la lección resultante, usa Tab para enfocar `map scale` y pulsa Enter. El glosario exportado valida sin cambios y el informe de cobertura cuenta tanto las frases canónicas como los alias.

```figure
pj-glossary-hovercard-publisher-4
```

Cambia los controles de la figura, predice los valores intermedios y compara el cálculo con tu implementación. La figura explica el mecanismo; el calificador ejecuta las funciones reales.

## Implementa y verifica

```bash
python3 scripts/project_test.py glossary-hovercard-publisher --init my-glossary-hovercard-publisher
python3 scripts/project_test.py glossary-hovercard-publisher --stage 4 --path my-glossary-hovercard-publisher --strict
```

Inicializa una sola vez. La primera etapa nueva falla a propósito con un error con nombre de no implementado. Conserva las firmas y rechaza las entradas mal formadas con errores útiles. Deja las entradas sin cambios. Cada etapa incluye entradas reservadas separadas; aprobar solo la demostración no basta.

## Casos de fallo y pistas

Una definición que contiene signos de menor y mayor es texto. La página completa debe conservar intactos el código y los enlaces.

## Usa tu resultado

Después de la etapa cuatro, pasa un archivo JSON propio por el mismo punto de entrada:

```bash
cd my-glossary-hovercard-publisher
node cli.ts sample.json output
```

Una lección HTML anotada, glossary.json y un informe de cobertura de términos. Abre `output/report.html` e inspecciona los archivos acompañantes legibles por máquina. La CLI guarda glossary.json como un arreglo plano de `Term`. Úsalo de nuevo como campo `glossary` del siguiente archivo de entrada o llama a `validateGlossary(JSON.parse(...))` desde otro editor.

## Extiéndelo

Agrega una cola de revisión para los términos con cobertura cero.

Alcance: el HTML de entrada es un fragmento balanceado dentro de un subconjunto deliberadamente pequeño, no una página web arbitraria. Las frases nunca cruzan elementos ni límites de entidad. Los botones nativos aportan la interacción por teclado; la calidad del glosario sigue siendo una decisión editorial.

# Previsualiza los textos con los valores proporcionados

**Tipo:** Construcción
**Lenguaje:** TypeScript
**Etapa:** 3 de 4
**Tiempo:** ~2 horas
**Requisitos previos:** Conocimientos básicos de TypeScript, objetos JSON y arreglos. Debes saber usar Node 22.18 o posterior y haber completado las etapas anteriores.

## Qué vas a construir

Renderiza la interpolación como texto para que quien revisa vea el contenido real del diseño.

## Contrato público

```typescript
previewMessage(template:string,values:Record<string,string|number>):string
```

Sustituye cada marcador admitido por un valor propio suministrado. Conserva los valores ausentes como el token original {name}. Devuelve texto plano; el código que llame desde HTML debe usar textContent o escapar. Valida primero la sintaxis de los marcadores.

El espacio de trabajo inicial contiene los tipos públicos, los esqueletos de función, la CLI y casos de entrada originales. Cambia `main.ts`; la CLI ya está suministrada. Las etapas se acumulan sin reemplazar tu implementación anterior. Las pruebas importan el espacio de trabajo de aprendizaje seleccionado por `PROJECT_WORKSPACE`.

## Ejemplo resuelto

Con los valores `{count:3,name:"Lina"}`, `Hola, {name}` se previsualiza como Hola, Lina. Un nombre ausente queda visible como {name}. Cambiar los valores de la vista previa nunca cambia la traducción almacenada.

```figure
pj-ui-string-localization-workbench-3
```

Cambia los controles de la figura, predice los valores intermedios y compara el cálculo con tu implementación. La figura explica el mecanismo; la evaluación ejecuta las funciones reales.

## Implementa y verifica

```bash
python3 scripts/project_test.py ui-string-localization-workbench --init my-ui-string-localization-workbench
python3 scripts/project_test.py ui-string-localization-workbench --stage 3 --path my-ui-string-localization-workbench --strict
```

Inicializa una vez. La primera etapa recién inicializada falla a propósito con un error nombrado de no implementado. Conserva las firmas y rechaza las entradas mal formadas con errores útiles. Mantén las entradas sin cambios. Cada etapa incluye entradas reservadas aparte; aprobar solo la demostración no basta.

## Casos de fallo y pistas

Un valor que contenga marcado debe seguir siendo texto visible en la interfaz. No uses la evaluación de JavaScript ni las propiedades heredadas del objeto.

## Usa el resultado

Después de la etapa cuatro, pasa un archivo JSON propio por el mismo punto de entrada:

```bash
cd my-ui-string-localization-workbench
node cli.ts sample.json output
```

JSON de configuración regional revisado, una vista previa interactiva de mensajes y unresolved-strings.json. Abre `output/report.html` e inspecciona los archivos complementarios legibles por máquina.

## Amplía la solución

Mide el desbordamiento con las dimensiones reales del navegador para un componente de producto concreto.

Alcance: las traducciones son propuestas originales registradas y suministradas en la entrada, no una integración con un proveedor en vivo ni una garantía de calidad. Este subconjunto didáctico admite marcadores simples con nombre, no mensajes ICU. Las etiquetas de idioma afectan a los metadatos de idioma de la vista previa; quien revisa juzga el significado de la traducción.

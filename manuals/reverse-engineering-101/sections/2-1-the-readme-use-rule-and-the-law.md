# La regla de uso del README y la ley

> Analizas un programa solo cuando tienes derecho a hacerlo, y en este manual ese derecho viene de escribir tú mismo cada objetivo.

Un vendor te envió un binario, y un agent a tu lado puede descompilarlo en ocho segundos. Antes del primer comando se plantean dos preguntas. La primera: quién posee el programa. La segunda: ¿qué permite la ley hacer con una copia que no escribiste? rea no pregunta ninguna de las dos. Su `DISCLAIMER.md` pone la respuesta sobre ti, y los estatutos y decisiones de abajo dicen lo que la respuesta tiene que contener.

Al terminar esta sección puedes decir qué regla te permite analizar un programa, y por qué cada objetivo de este manual pasa esa prueba. Esta sección lee fuentes primarias y no da consejo legal.

## La regla de uso en el tag

```rule
label: la regla de uso
source: readme DISCLAIMER.md, Responsible use
---
You must get any permission that you need, and you must follow the law, the license agreement, and the terms of service. Your jurisdiction or the license of the software can limit reverse engineering.
```

La regla es un párrafo bajo el heading `Responsible use` en `DISCLAIMER.md` en el tag. El README tiene un heading `Disclaimer` que te envía a ese archivo. Limita REA a la investigación lícita, la educación, la interoperabilidad y la preservación de software. Cubre también el análisis de software que posees o tienes permiso para examinar {{readme Disclaimer}}. Agrega que esta postura cubre todas las versiones y canales de distribución de REA.

`DISCLAIMER.md` también lista los usos que el proyecto no soporta. El primer ítem es la evasión de DRM, chequeos de licencia, sistemas anti-cheat y otras medidas de protección. Luego vienen los cheats de juegos, el bypass de autenticación o controles de acceso, y copias de software propietario. Los dos últimos ítems son evadir políticas de uso de proveedores de AI y revender o compartir cuentas de AI.

## Estados Unidos: 17 U.S.C. 1201

**Circumvention:** bajo 1201(a)(3)(A), el acto de rodear una medida tecnológica de protección sin el permiso del dueño del copyright. Descramblar, descifrar, saltar, quitar, desactivar y debilitar la medida cuentan todos {{law 17 U.S.C. 1201(a)(3)(A)}}. La sección 1201(a)(1)(A) lo prohíbe.

La sección 1201(f) es la excepción de reverse engineering, y apila cuatro límites. La persona debe tener un derecho lícito de usar la copia del programa. La evasión debe tener un solo propósito. Ese propósito es encontrar y analizar las partes del programa que un programa creado de forma independiente necesita para interoperar con otros programas. Esas partes no deben haber estado fácilmente disponibles para la persona antes. Los actos no deben infringir copyright bajo el mismo título {{law 17 U.S.C. 1201(f)(1)}}.

La sección 1201(f)(4) define la palabra clave. Interoperabilidad es la capacidad de los programas de intercambiar información y usar la información que intercambiaron {{law 17 U.S.C. 1201(f)(4)}}. La sección 1201(j) cubre el security testing. Define security testing como el acceso a una computadora, un sistema o una red para un solo propósito. Ese propósito es probar, investigar o corregir una falla de seguridad de buena fe. El dueño u operador debe dar permiso {{law 17 U.S.C. 1201(j)(1)}}.

La sección 1201(f) es una excepción a la regla anti-evasión solo. No decide si las copias que haces mientras analizas infringen copyright. La sección 1201(c)(1) deja esa pregunta a la ley de copyright. Establece que la sección 1201 no cambia los derechos, remedies, límites o defensas de la infracción de copyright. El fair use es una de esas defensas {{law 17 U.S.C. 1201(c)(1)}}. Las dos decisiones de abajo la responden.

## Unión Europea: Directiva 2009/24/EC

El artículo 1(2) fija la base. La Directiva no da protección de copyright a las ideas y principios detrás de cualquier parte de un programa. Eso incluye las ideas detrás de sus interfaces {{law Directive 2009/24/EC Article 1(2)}}. Dos artículos dan entonces dos derechos a un usuario lícito.

El artículo 5(3) es el derecho a estudiar un programa en ejecución. Una persona con derecho a usar una copia puede observar, estudiar o probar cómo funciona el programa, sin permiso del titular del derecho. La meta debe ser encontrar las ideas y principios detrás de una parte del programa. La condición es que la persona lo haga dentro de lo que la licencia ya permite. Eso es cargar, mostrar, ejecutar, transmitir o almacenar el programa {{law Directive 2009/24/EC Article 5(3)}}.

La Corte de Justicia lo aplicó en C-406/10. Allí un licenciatario estudió el SAS System para reproducir su funcionalidad en un segundo programa, sin descompilación, y no infringió.

El artículo 6(1) es el derecho de descompilación. No necesita permiso cuando copiar el código y traducir su forma son necesarios para obtener alguna información. Esa información es la que un programa creado de forma independiente necesita para interoperar con otros programas {{law Directive 2009/24/EC Article 6(1)}}.

Siguen tres condiciones. Primera, una persona con derecho a usar una copia hace los actos. Segunda, la información para la interoperabilidad no estaba fácilmente disponible antes {{law Directive 2009/24/EC Article 6(1)(b)}}. Tercera, los actos se quedan dentro de las partes del programa que la interoperabilidad necesita {{law Directive 2009/24/EC Article 6(1)(c)}}.

El artículo 6(2)(c) prohíbe usar el resultado para desarrollar, producir o comercializar un programa de expresión sustancialmente similar {{law Directive 2009/24/EC Article 6(2)(c)}}. Un contrato no puede quitar estos derechos. Bajo el artículo 8, un término contractual es nulo. Lo es si contradice al artículo 6 o a las excepciones de los artículos 5(2) y 5(3) {{law Directive 2009/24/EC Article 8}}.

En C-13/20 la Corte agregó una tercera ruta. Un comprador lícito puede descompilar para corregir errores bajo el artículo 5(1), sin las condiciones del artículo 6. La descompilación no debe ir más allá de lo que la corrección necesita {{law C-13/20 ruling 2}}.

## Dos decisiones: Sega v. Accolade y Sony v. Connectix

En Sega Enterprises Ltd. v. Accolade, Inc., 977 F.2d 1510 (9th Cir. 1992), Accolade compró una consola Genesis y cartridges. Desensabló el código objeto, escribió un manual de requisitos de interfaz, y luego escribió sus propios juegos.

La corte decidió que el desensamblado es fair use como cuestión de ley cuando se cumplen dos condiciones. El desensamblado es la única forma de alcanzar las ideas y los elementos funcionales de un programa con copyright. Hay una razón legítima para alcanzarlos {{law Sega v. Accolade, 977 F.2d at 1527-1528}}. El único código que Accolade conservó fue una cabecera de 20 a 25 bytes que la consola requería.

En Sony Computer Entertainment, Inc. v. Connectix Corp., 203 F.3d 596 (9th Cir. 2000), Connectix copió la BIOS de PlayStation en memoria muchas veces mientras construía un emulator que no contenía código de Sony. La corte decidió que las copias intermedias que Connectix hizo mientras hacía reverse engineering de la BIOS de Sony fueron fair use. Esas copias eran necesarias para que su propio Virtual Game Station, que no infringe, corriiera juegos de PlayStation {{law Sony v. Connectix, 203 F.3d 596}}.

La corte listó cuatro formas de alcanzar los elementos funcionales de un programa. Dos son el examen estático de las instrucciones y el examen dinámico de un programa en ejecución, y llamó a ambas desensamblado. Las dos decisiones protegen las copias intermedias y no dicen nada sobre el código copiado en el producto terminado.

```figure
id: fig-2-1
kind: decision
title: cinco preguntas antes del primer comando
claim: Cinco preguntas de 17 USC 1201(f), la Directiva 2009/24/EC, Sega y Connectix preceden al primer comando, y los fixtures del manual responden las cinco.
caption: Lee las cinco preguntas de arriba abajo, y sigue una flecha rose discontinua en el primer no. Las referencias son los estatutos y decisiones que referencia la lista de fuentes.
```

## La regla de este manual

Cada objetivo de este manual es un programa escrito para él. `ledger.c` y `ledger-main.c` son las fuentes C, `js-app/` es una aplicación de seis archivos, y `wasm/ledger.wat` es un módulo escrito a mano. El kit de captura registra sus hashes y tamaños:

```listing
title: los fixtures y sus hashes
source: capture/out/00-fixtures.txt
lang: text
note: Cortado a las dos fuentes C, los dos ejecutables arm64, el módulo y su texto. Los archivos objeto, los archivos JavaScript y el programa de smoke-test están cortados.
---
01b5d08b…   33872  fixtures/ledger-arm64-O1
…
8bbbaa58…   33872  fixtures/ledger-arm64-O2
…
80af384b…     743  fixtures/ledger-main.c
…
4564c3e7…     568  fixtures/ledger.c
…
699f6ff7…     290  fixtures/wasm/ledger.wasm
2e0b5792…    1841  fixtures/wasm/ledger.wat
```

Para estos archivos las cinco preguntas de [la figura](#fig-2-1) se responden solas. Tú tienes la copia porque la compilaste. El propósito es el estudio. No se necesita otra forma porque la fuente está al lado del binario, y la comparación de los dos es el punto. El programa entero es tuyo, así que las partes y la expresión son tuyas.

Este manual nunca analiza una protección, un chequeo de licencia, un esquema anti-tamper, un juego, ni un programa que no poseas. Nunca instrumenta un programa en ejecución que no sean sus propios fixtures.

Para cualquier otro programa, responde primero las cinco preguntas y escribe las respuestas. Empieza desde una copia que obtuviste lícitamente. Nombra el propósito que nombra la ley. La ley nombra la interoperabilidad bajo 1201(f) y el artículo 6. Nombra el estudio bajo el artículo 5(3) y la corrección de errores bajo el artículo 5(1). También nombra el security testing con la autorización del dueño bajo 1201(j).

Comprueba que los hechos no estén ya publicados. Confina el trabajo a las partes que necesitas, y convierte el producto final en tu propia expresión. Donde una licencia o un contrato dice más, léelo. La sección 1201(f) no deroga el derecho contractual. El artículo 8 anula solo los términos contrarios a los artículos 5(2), 5(3) y 6.

```takeaways
- Lee `DISCLAIMER.md` una vez. Obtener la autorización es tu tarea, y rea no la comprueba.
- Escribe la copia lícita, el propósito nombrado y los hechos faltantes antes del primer comando.
- Analiza solo programas que escribiste o estás autorizado a examinar, como hace cada sección de este manual.
- Conserva las copias intermedias para el análisis, y deja el código copiado fuera de todo lo que publiques.
```

Sources: readme Disclaimer (rea README.md); rea DISCLAIMER.md, Responsible use, at 27dc42d; law: 17 U.S.C. 1201(a)(1)(A), (a)(3)(A), (c)(1), (f)(1), (f)(4), (j)(1), Directive 2009/24/EC Articles 1(2), 5(1), 5(3), 6(1), 6(2)(c), 8, CJEU C-406/10 and C-13/20, Sega v. Accolade, 977 F.2d 1510, Sony v. Connectix, 203 F.3d 596; capture/out/00-fixtures.txt
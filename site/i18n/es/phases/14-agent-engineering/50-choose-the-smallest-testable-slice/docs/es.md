# Elige el segmento más pequeño que pueda cambiar la decisión

> Lo pequeño solo es útil cuando demuestra algo importante. Una construcción minúscula que no puede cambiar la siguiente decisión es simplemente incompleta.

**Tipo:** Aprender + Construir
**Lenguajes:** Python (stdlib), TypeScript
**Prerrequisitos:** Fase 14, lección 49
**Tiempo:** ~65 minutos

## Objetivos de aprendizaje

- Definir un segmento por los supuestos que demuestra.
- Equilibrar el valor del resultado, la reducción de incertidumbre, el esfuerzo y la consecuencia.
- Preferir la evidencia reversible al compromiso prematuro con producción.
- Rechazar los segmentos que omiten la parte arriesgada del flujo de trabajo.

## Vertical significa evidencia de extremo a extremo

Un segmento útil atraviesa el flujo de trabajo real mínimo necesario para observar un resultado. Puede ser estrecho en usuarios, datos, duración y capacidad. No debería ser estrecho eliminando justo la incertidumbre que necesita probar.

Ejemplos:

- Un replay de solo lectura que abarca diez incidentes reales prueba la identificación de servicios y la confianza del operador.
- Un panel pulido sobre datos sintéticos puede probar la comprensión pero no la viabilidad de los datos.
- Un autorremediador en producción prueba todo a la vez con una consecuencia inaceptable.

## Define primero la prueba requerida

Tome los supuestos abiertos de mayor riesgo y conviértalos en un conjunto de pruebas requeridas. Un segmento candidato es elegible solo si cubre ese conjunto.

Luego compare los segmentos elegibles según:

| Dimensión | Dirección |
|---|---|
| Valor del resultado | Más es mejor |
| Incertidumbre reducida | Más es mejor |
| Esfuerzo | Menos es mejor |
| Consecuencia | Menos es mejor |
| Reversibilidad | Más es mejor |

La puntuación del laboratorio es deliberadamente sencilla. El requisito de elegibilidad importa más que la aritmética.

```mermaid
flowchart TD
  R[Prueba requerida] --> C1[Segmento candidato 1]
  R --> C2[Segmento candidato 2]
  R --> C3[Segmento candidato 3]
  C1 --> G{¿Cubre toda la prueba?}
  C2 --> G
  C3 --> G
  G -->|No| X[Rechazar]
  G -->|Sí| S[Compara cada segmento candidato: evidencia obtenida por unidad de esfuerzo y riesgo]
  S --> B[Construir un segmento]
```

## Falsos mínimos comunes

- **El mínimo solo de UI:** elimina la incertidumbre de datos y operativa.
- **El mínimo solo de infraestructura:** demuestra la posibilidad técnica sin valor para el usuario.
- **El mínimo del camino feliz:** omite la excepción que crea la mayor parte del riesgo.
- **El mínimo de demostración:** produce un artefacto persuasivo pero ninguna medición repetible.
- **El mínimo de plataforma:** construye maquinaria reutilizable antes de que un solo flujo de trabajo la justifique.

## Añada una regla de parada

Antes de la implementación, escriba qué ocurre si el segmento falla:

- abandonar el resultado;
- cambiar el usuario objetivo o la situación;
- probar un mecanismo diferente;
- recopilar mejor evidencia;
- limitar aún más la autoridad.

Si todos los resultados llevan a “seguir construyendo”, el segmento no es un experimento.

## Constrúyalo

El laboratorio filtra los candidatos según la prueba requerida, puntúa los segmentos elegibles y escribe `outputs/slice-decision.json`.

```bash
python3 code/main.py
npx tsx code/main.ts
python3 -m unittest discover code/tests -v
```

Añada un candidato más barato que demuestre un solo supuesto requerido. Debería seguir siendo inelegible incluso si su puntuación numérica es alta.

## Ejercicios

1. Diseñar tres segmentos para el mismo resultado con distintos niveles de consecuencia.
2. Enunciar el conjunto de pruebas requeridas antes de puntuarlos.
3. Eliminar una capacidad conservando la evidencia decisiva.
4. Añadir una regla de parada para un piloto fallido.
5. Identificar un componente de plataforma reutilizable que debería esperar hasta después del segmento.

## Lecturas adicionales

- [Barry Boehm, A Spiral Model of Software Development and Enhancement](https://dl.acm.org/doi/10.1145/12944.12948), para asociar cada ciclo de desarrollo con los riesgos que debe resolver.
- [Lenarduzzi y Taibi, MVP Explained: A Systematic Mapping Study on the Definitions of Minimal Viable Product](https://arxiv.org/abs/1609.07592), por la ambigüedad en torno a “mínimo” y “viable” en la práctica de productos de software.

## Lo que conserva

Conserve `outputs/slice-decision.json`. Registra por qué este segmento es el más pequeño que puede cambiar la decisión.
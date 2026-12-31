---
id: hash-bucket-assignment
title: Read the prompt router's experiment assignment
card: production-mlops
kind: code-reading
level: 2
roles: [ai-evaluation-reliability-engineer, applied-ai-engineer, ai-data-engineer]
rounds: [coding, debugging]
tags: [ab-testing, assignment, hashing, prompt-versions]
minutes: 8
lessons: [phases/11-llm-engineering/13-production-app]
manuals: []
practice: []
cheatsheet: [production-llm-app, progressive-delivery]
related: [production-mlops/split-ratio-mismatch, production-mlops/evals-or-ab-test]
updated: 2026-11-03
---

Esta función de la aplicación de producción escoge la versión de prompt para una solicitud. Explica qué hace, por qué calcula el hash del identificador de usuario junto con el nombre del experimento, y qué significa el número 10 en la configuración del experimento para un usuario a lo largo de una semana.

```python
AB_EXPERIMENTS = {
    "general_chat_v2_test": {
        "template": "general_chat",
        "control": "v1",
        "variant": "v2",
        "traffic_pct": 10,
    },
}


def select_prompt(template_name, user_id, variables):
    versions = PROMPT_TEMPLATES.get(template_name)
    if not versions:
        raise ValueError(f"Unknown template: {template_name}")
    version = "v1"
    for exp_name, exp in AB_EXPERIMENTS.items():
        if exp["template"] == template_name:
            bucket = int(hashlib.md5(f"{user_id}:{exp_name}".encode()).hexdigest(), 16) % 100
            if bucket < exp["traffic_pct"]:
                version = exp["variant"]
            else:
                version = exp["control"]
            break
    template = versions.get(version, versions["v1"])
    return template, template.template.format(**variables)
```

## Respuesta corta

El código calcula el hash del identificador de usuario más el nombre del experimento, toma el resultado módulo 100, y envía a los usuarios cuyo bucket cae por debajo del porcentaje de tráfico a la variante. El hash es determinista, así que un usuario aterriza en el mismo brazo en cada solicitud durante la vida del experimento. El nombre del experimento en el hash mantiene independientes los buckets de dos experimentos, de modo que los usuarios que vieron la variante en un test no son los mismos usuarios en el siguiente. Con un porcentaje de tráfico de 10, cerca de una décima parte de los usuarios ve la variante en cada solicitud toda la semana, y los demás nunca.

## Respuesta completa

### Línea por línea

1. La versión default es `v1`, así que un template sin experimento siempre resuelve.
2. El bucle encuentra el experimento para este template y se detiene en el primer match. Un experimento por template a la vez.
3. El bucket es un hash de `user_id:exp_name`, leído como entero y reducido módulo 100. Eso da un valor de 0 a 99.
4. Un bucket por debajo de `traffic_pct` recibe la variante, y todo bucket otro recibe el control.
5. El template se renderiza con las variables de la solicitud.

### Por qué el hash es determinista

La lección es explícita: calcula el hash del identificador de usuario, no saques al azar. Un sorteo aleatorio por solicitud voltearía a un usuario entre los dos prompts, así que el usuario vería dos comportamientos y las métricas por usuario mezclarían ambos brazos. Un brazo estable por usuario también hace que el conteo de exposición sea un conteo de usuarios, que el análisis del experimento necesita.

### Por qué el nombre del experimento está en la clave

Sin él, el bucket de un usuario es el mismo en cada experimento, así que la misma décima parte de los usuarios sería el grupo variante cada vez. Los experimentos estarían correlacionados, y los efectos de uno pasarían al siguiente. El nombre del experimento actúa como una sal que da a cada experimento su propio split.

### Qué vigilar

- El módulo 100 da pasos de un por ciento. Una porción más pequeña necesita un módulo más grande.
- La demo corre 1000 user ids sintéticos por el selector e imprime las porciones de control y variante. Eso es una verificación barata de sample ratio, y pertenece a un test.
- El `break` significa que un segundo experimento sobre el mismo template nunca corre. La shape de la configuración lo hace visible, pero nada te advierte.

## Preguntas de seguimiento

- **Nivel 2:** ¿Por qué un usuario se queda en el mismo brazo entre solicitudes? Esperado: el hash del mismo user id y nombre de experimento da el mismo bucket cada vez.
- **Nivel 2:** Dos experimentos están configurados para el mismo template. ¿Qué pasa? Esperado: el bucle toma el primer match y hace break, así que el segundo experimento nunca asigna a nadie.
- **Nivel 3:** ¿Por qué no calcular el hash de solo el identificador de usuario? Esperado: los mismos usuarios aterrizarían en la variante de cada experimento, así que los experimentos estarían correlacionados y los efectos de arrastre mezclarían los resultados.
- **Nivel 3:** ¿Cómo comprueba la demo el split, y qué añadirías? Esperado: corre 1000 ids sintéticos por el selector e imprime ambas porciones. Añade la misma verificación sobre logs reales de exposición como sample ratio check.

## Respuestas incorrectas

- "Un sorteo aleatorio por debajo del porcentaje sería más simple e igual." Asigna por solicitud, así que un usuario voltea entre brazos y ve ambos prompts.
- "La función de hash es débil, así que la asignación está rota." El hash no es un control de seguridad aquí. Solo tiene que ser determinista y bien distribuido.
- "El porcentaje es la porción de requests." Es la porción de usuarios, porque el bucket es por usuario y se queda fijo.

## Enseñado en

La [lección de la app de producción](../../../phases/11-llm-engineering/13-production-app/) construye el router de prompt con asignación de experimentos por hash y revisa el split en su demo.
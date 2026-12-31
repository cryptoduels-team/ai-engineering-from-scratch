# Modelo de invocación

| Canal | Iniciador | Selección | Uso habitual |
|---|---|---|---|
| Humano explícito | Usuario | Nombre descubierto exacto | Elección deliberada de flujo de trabajo |
| Modelo o agente implícito | Modelo o agente autónomo | Relevancia de la descripción más la política del host | Enrutamiento sensible al contexto |
| Aplicación programática | Runtime del producto | Nombre configurado exacto y lista de destinos permitidos | Flujo de trabajo determinista del producto |
| Composición de skills | Otra skill o subagente | Destino exacto, identidad del llamador y política de profundidad | Dependencia acotada de flujo de trabajo |
| Harness programático | Runtime de evaluación | Nombre configurado exacto y lista de destinos permitidos | Evaluación determinista |

La activación humana y la del modelo forman una matriz de 2x2: ninguna, solo humana, solo modelo o ambas. La activación de aplicación, composición y harness son canales separados con sus propias políticas de destino, llamador y profundidad.

En el enrutamiento implícito, aplica la elegibilidad por actor y por extensión de host antes de ordenar por relevancia. Una skill bloqueada con puntuación alta no gana; elimínala del conjunto de selección y evalúa los candidatos elegibles restantes. Abstiénte si el conjunto elegible está vacío o si su mejor puntuación no alcanza el umbral.

Campos como `user-invocable` o `disable-model-invocation` pueden tener sentido para un host concreto. Un adaptador puede aplicarlos, pero la documentación portátil no debe afirmar que todo runtime reconoce los mismos campos o valores.

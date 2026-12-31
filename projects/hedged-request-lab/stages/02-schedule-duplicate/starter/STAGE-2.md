`Hedged(parent context.Context,client *http.Client,endpoints []string,delay time.Duration)(Receipt,error)`. Acepta uno o dos endpoints y un retraso de 0 a 1 segundo. Receipt contiene el número de intentos lanzados, el índice del ganador, su valor y la latencia del ganador. La validación de la respuesta es andamiaje provisto para esta etapa.

Lanza una segunda lectura segura solo si el retraso vence antes de que haya un ganador.

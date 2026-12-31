`NewBudget(n int)*Budget`; `(*Budget).Take()bool`; `ServerDelay(value string,now time.Time)(time.Duration,error)`. Los valores no válidos fallan. Una espera activa del servidor por encima de MaxMS detiene la petición en lugar de reintentar antes de lo indicado.

Limita los intentos agregados entre clientes, no solo cada petición individual.

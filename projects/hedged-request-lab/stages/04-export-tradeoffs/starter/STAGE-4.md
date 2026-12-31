`Compare(samples int,delay time.Duration)(Comparison,error)` ejecuta fixtures locales en loopback. `CompareEndpoints(samples,delay,client,primary,secondary,workCallback)` reutiliza el ejecutor. Las muestras deben estar entre 1 y 100. La schemaVersion del JSON es 1.

Informa tanto de las respuestas más rápidas como de las solicitudes adicionales que las produjeron.

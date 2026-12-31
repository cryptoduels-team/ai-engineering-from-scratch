El `connect(url,state,onState,signal?):Promise<Answer>` de TypeScript limita cada conexión a un MiB y marca los fallos como interrumpidos. En Go, `Encode(StreamEvent)([]byte,error)`, `After(events,last)([]StreamEvent,error)`, `Handler(events)http.Handler`. No hay ningún bucle de reconexión automática oculto; quien llama elige cada conexión.

Reanuda desde el último evento aceptado, no desde el último byte parcial.

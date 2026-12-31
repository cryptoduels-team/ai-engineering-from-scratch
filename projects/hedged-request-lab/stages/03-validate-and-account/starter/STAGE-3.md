`ValidBody(status int,body []byte)(string,error)`; `Read(ctx,client,endpoint,index) Attempt`. Attempt registra status, valid, cancelled, late, elapsedMs y, de forma opcional, value/error. Receipt distingue cancelRequested y unobserved. Ningún resultado del cliente puede demostrar que el servicio detuvo su cómputo.

Un error rápido no puede ganar, y la cancelación es una observación, no una garantía de facturación.

# Y-reruns-rollback-scale

Segundas ejecuciones de las tres interrupciones de dependencias, una segunda actualización de v1.0.0-rc.3 a v1.0.0 con una reversión, una instalación de v0.6.0 con una actualización directa y una reinstalación, y la versión v0.3.1 de Agent Executor sobre v0.6.0. El README de captura describe cada archivo.

No válidos, y no usados por los resúmenes:

- `10-outages/30-k8s-run1/10-probe.tsv`, el flujo `suspended`: cada fallo es `no worker has room for the actor`, porque los actores en ejecución de las ejecuciones anteriores llenaron el pool.
- `10-outages/*/19-summary.txt`: los recuentos cubren toda la ventana de una ejecución, desde 30 s antes de la interrupción hasta 120 s después de ella.
- `10-outages/*/18-states-after-cleanup.txt`: el paso de limpieza no suspendió los actores en ejecución, así que el archivo repite `17-states-after.txt`.
- `20-upgrade/40-rollback/00-manual-revert-a-cyc.txt` dice que `a-cyc` estaba caído desde el paso 2. El flujo de ciclos muestra que cayó en el paso 3.
- `30-scale/`: las ráfagas no produjeron datos. El pool llegó a 443 de 520 workers en 1,748 s, y después el servidor de la API de Kubernetes de ese clúster dejó de responder.

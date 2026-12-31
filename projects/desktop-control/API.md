# Contrato público de implementación

El trait Backend es la frontera reutilizable. TSV usa capture, click<TAB>x<TAB>y<TAB>generation y type<TAB>text; el ejecutor rechaza acciones desconocidas y limita a 32 llamadas.

La CLI usa el backend fixture. La captura nativa es un comando separado de main.rs, opcional; los métodos click/type de macOS requieren permiso del sistema operativo y quedan sin verificar aquí. La invalidación de generación detecta las mutaciones de este controlador, no cambios arbitrarios del escritorio externo.

El arranque tipado de `main.rs` define Frame, Point, Backend, FixtureBackend, Controller y MacBackend, incluidas todas las firmas de método. `cli.rs` importa tu módulo e implementa solo la entrada TSV acotada y la salida de artefactos. Las coordenadas son píxeles físicos antes de la conversión de escala; las dimensiones de frame y PPM son enteros acotados.

Las pruebas de etapa especifican resultados ordinarios y entradas rechazadas. No reemplaces las importaciones del aprendiz por importaciones de referencia. La etapa final también ejecuta el controlador de entrada provisto contra tu implementación acumulativa.

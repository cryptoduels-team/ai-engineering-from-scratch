`sample(records:&[Record],budget:usize,policy:&str)->Result<Vec<Record>,String>`. La política es exactamente uniform o rarity. Un presupuesto de cero y una entrada vacía devuelven un vector vacío; un presupuesto mayor que la entrada devuelve cada registro una vez.

Gasta un presupuesto fijo de registros en plantillas comunes o raras.

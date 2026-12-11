# Plan: studio-events-calendar
Orden: reglas puras (T1, T2) → servicio (T3) → UI lista (T4) → UI calendario (T5) → verificación en vivo (T6). Cada tarea: prueba primero, un commit.
Riesgo: `summary.json` más grande (≤ 200 filas × ~200 B = 40 KB) → aceptable. Resúmenes viejos se recalculan solos al abrir.

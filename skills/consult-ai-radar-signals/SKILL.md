---
name: consult-ai-radar-signals
description: Consultar y devolver senales guardadas en snapshots JSON diarios de AI Radar. Usar cuando alguien pida ver, listar, obtener, consultar, ordenar o resumir senales de AI Radar; cuando indique un dia, una cantidad o un orden; o cuando pregunte por las senales mas recientes disponibles.
---

# Consultar senales de AI Radar

Ejecutar siempre `scripts/query-signals.py` antes de responder. No reconstruir ni
ordenar las senales manualmente.

## Flujo

1. Localizar la raiz del repositorio AI Radar que contiene
   `scripts/query-signals.py` y `snapshots/daily/`.
2. Convertir la solicitud a argumentos:
   - Dia: `--date YYYY-MM-DD`. Omitirlo para usar el snapshot mas reciente.
   - Cantidad: `--count N`. Usar `5` cuando no se indique.
   - Orden: `--order VALOR`. Usar `original` cuando no se indique.
3. Ejecutar desde la raiz del repositorio:

```powershell
python scripts/query-signals.py --date 2026-06-10 --count 5 --order impact-desc
```

4. Devolver el arreglo JSON producido por el script. Si el usuario pide un
   resumen o explicacion, basarla exclusivamente en ese arreglo.
5. Si el comando falla, comunicar el error concreto; no inventar senales.

## Ordenes disponibles

- `original`
- `impact-desc`, `impact-asc`
- `evidence-desc`, `evidence-asc`
- `title-asc`, `title-desc`
- `category-asc`, `category-desc`

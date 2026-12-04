# Evidencias de la entrega — versos-ia

Todo lo que hay en esta carpeta sale de ejecuciones reales contra las APIs de Groq.

## Salidas de consola

| Archivo | Qué muestra |
| --- | --- |
| `ejecuciones.txt` | Ejecución completa de los **dos mundos** (comando y salida) y la **segunda ejecución** del mundo 1, donde no se llama a ninguna API porque los archivos ya existen. |
| `errores-provocados.txt` | **Cinco errores provocados** a propósito con su mensaje en español: argumentos insuficientes, sentimientos repetidos, clave inválida (401), modelo inexistente (404) y URL mal escrita (`TypeError` de fetch). Todos terminan con código de salida 1. |
| `npm-publish-dry-run.txt` | `npm publish --dry-run` **con** `.gitignore` (10 archivos, sin `.env`) y **sin** `.gitignore` (13 archivos, con `.env` y las carpetas generadas). |
| `git-ls-files.txt` | `git ls-files`, el `.gitignore` y el historial de commits. Demuestra que el `.env` **no** está versionado. |

## Archivos generados

| Archivo | Qué es |
| --- | --- |
| `mundo_a12c808e.wav` | Audio del mundo 1 (Aerópolis). 24000 Hz, mono, 16 bits, 572.230 bytes, ~11,9 s. |
| `mundo_6404c4cc.wav` | Audio del mundo 2 (Dunaria). 24000 Hz, mono, 16 bits, 522.310 bytes, ~10,9 s. |
| `mundo_a12c808e.txt`, `mundo_6404c4cc.txt` | Los versos que lee cada audio. |

## Experimento de idiomas (pregunta de reflexión 2)

| Archivo | Qué es |
| --- | --- |
| `comparacion-verso-espanol.txt` | El mismo mundo 1, pero con el verso pedido en **español**. |
| `comparacion-voz-inglesa-leyendo-espanol.wav` | Ese verso en español leído por la voz **inglesa** (Orpheus). ~13,8 s. |

Escúchalo junto a `mundo_a12c808e.wav` (verso en inglés, voz inglesa): el servicio no da ningún error, pero la pronunciación del español con una voz entrenada en inglés es la razón por la que `VERSO_IDIOMA` tiene que coincidir con el idioma de la voz.

## Capturas de pantalla

Los archivos `.txt` de arriba son la salida literal de la consola. Para las capturas de pantalla que pide el enunciado, los comandos son exactamente los que aparecen en cada archivo, precedidos por `$`.

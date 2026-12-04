# versos-ia

Programa de consola en Node.js que convierte una **situación**, un **mundo imaginario** y **3 sentimientos** en un verso escrito por un modelo de lenguaje y narrado por un modelo de voz. Pensado para las pantallas de carga de un estudio de videojuegos.

El flujo es siempre el mismo:

```
 [Terminal: situación, mundo y 3 sentimientos]
                  │  process.argv
                  ▼
 data/mundo_<id>.json              (objeto JSON)
                  │  se lee el JSON guardado
                  ▼
 API de TEXTO  (fetch)  ───►  versos/mundo_<id>.txt
                  │  se envía el verso leído del .txt
                  ▼
 API de VOZ    (fetch)  ───►  audios/mundo_<id>.wav
```

## Servicios elegidos

| Uso | Servicio | Modelo | Enlace |
| --- | --- | --- | --- |
| Texto | Groq | `openai/gpt-oss-20b` | https://console.groq.com/docs/models |
| Voz | Groq · Orpheus V1 English | `canopylabs/orpheus-v1-english` | https://console.groq.com/docs/text-to-speech |

Combinación **Groq + Groq**: una sola clave `gsk_...` para los dos pasos. Como Orpheus solo habla inglés (y árabe saudí), el verso se pide en inglés con `VERSO_IDIOMA=English`.

Dos detalles de este servicio de voz:

- **Límite de entrada: 200 caracteres por petición.** Por eso al modelo de texto se le pide un verso de máximo 180 caracteres y el programa lo recorta si se pasa.
- **La primera vez hay que aceptar los términos del modelo** en la consola de Groq (https://console.groq.com/playground?model=canopylabs%2Forpheus-v1-english). Si no, el servicio responde `400` con `model_terms_required`; el programa detecta ese caso y lo explica en español.

`src/voz.js` también soporta **Cloudflare Workers AI · Deepgram Aura-2 en español** (voz en español) sin tocar el código: basta cambiar las variables del `.env` por el bloque de la Opción B de `.env.example`. El módulo reconoce el servicio por la URL y arma el cuerpo de la petición que corresponde.

## Requisitos previos

- Node.js **20.12 o superior** (`node -v`); probado en v24.15.0.
- npm y Git.
- Una cuenta gratuita en Groq con su clave de API.
- Un reproductor de audio que abra archivos `.wav`.

## Configuración

1. Clona el repositorio y entra en la carpeta:

   ```
   git clone <url-del-repositorio>
   cd versos-ia
   ```

2. Copia el archivo de ejemplo y pon tus claves reales:

   ```
   copy .env.example .env      (Windows)
   cp .env.example .env         (Linux/Mac)
   ```

3. Edita `.env` y pega tu clave de Groq en `TEXTO_API_KEY` y `VOZ_API_KEY`. **Nunca subas el `.env` a Git** (ya está en `.gitignore`).

4. Instala las dependencias:

   ```
   npm install
   ```

5. Acepta una vez los términos del modelo de voz en la consola de Groq (enlace arriba).

## Uso

La situación y el mundo van **entre comillas**; los 3 sentimientos, sueltos:

```
npm start -- "Una tormenta electrica amenaza la ciudad flotante" "Aeropolis, un archipielago de islas que flotan sobre las nubes" nostalgia miedo esperanza
```

Salida de la primera ejecución:

```
Paso 1: mundo guardado en data/mundo_a12c808e.json
Paso 2: verso guardado en versos/mundo_a12c808e.txt
Paso 3: audio guardado en audios/mundo_a12c808e.wav
Listo. Escucha la carpeta audios/
```

Si repites el mismo comando, **no se llama a ninguna API** (así no se gasta la cuota gratuita):

```
Paso 1: mundo guardado en data/mundo_a12c808e.json
Paso 2: el verso ya existia, no se llamo al modelo de texto.
Paso 3: el audio ya existia, no se llamo al modelo de voz.
Listo. Escucha la carpeta audios/
```

### Validaciones de los parámetros

Si algo está mal, el programa lo dice en español, muestra un ejemplo de uso y termina con `process.exitCode = 1`:

- Deben llegar **exactamente 5** argumentos.
- Ninguno puede estar vacío ni tener solo espacios.
- Los **3 sentimientos deben ser distintos** (no importan las mayúsculas).

### Mensajes de error

| Situación | Mensaje del programa |
| --- | --- |
| 401 / 403 | La API key no es válida o no tiene permisos. Revisa tu archivo .env. |
| 402 / 429 | Superaste el límite gratuito del servicio. Espera un momento. (añade `retry-after` si el servicio lo envía) |
| 404 / 410 | El modelo o la URL no existen (puede que el modelo fuera retirado). Revisa tu configuración en el .env. |
| 400 | El servicio rechazó la petición. Revisa el modelo, el nombre de la voz o que el verso no supere los 200 caracteres. |
| 400 con `model_terms_required` | El modelo de voz exige aceptar sus términos antes del primer uso. |
| `TypeError` de fetch | No se pudo conectar. Revisa tu internet o la URL del servicio en el .env. |
| `TimeoutError` | El servicio tardó demasiado en responder. Inténtalo de nuevo en un momento. |

Ninguna clave se imprime nunca, ni completa ni en parte.

## Estructura de carpetas

```
versos-ia/
├── data/                  # JSON de cada mundo (mundo_<id>.json) — no va a Git
├── versos/                # verso de cada mundo (mundo_<id>.txt) — no va a Git
├── audios/                # audio de cada mundo (mundo_<id>.wav) — no va a Git
├── evidencias/            # capturas y salidas de consola de la entrega
├── src/
│   ├── index.js           # orquesta los pasos 1 a 3 y traduce los errores
│   ├── mundo.js           # valida argumentos, crea el objeto y lo guarda/lee (JSON)
│   ├── verso.js           # consulta al modelo de lenguaje (fetch) y devuelve el verso
│   └── voz.js             # consulta al modelo de voz (fetch) y devuelve los bytes
├── .env                   # claves reales (NO va a Git)
├── .env.example           # nombres de variables sin claves reales (SÍ va a Git)
├── .gitignore
├── package.json
├── package-lock.json
├── PROMPT.md
└── README.md
```

Las rutas de `data/`, `versos/` y `audios/` se construyen con `path.join(__dirname, '..', ...)`, es decir desde la ubicación del archivo y no desde donde se ejecuta el comando. Así el programa funciona igual se llame desde dentro o desde fuera de la carpeta.

## Publicación (`npm publish --dry-run`)

```
npm publish --dry-run
```

Lista los archivos que se publicarían. Gracias al `.gitignore`, **no** aparecen `.env`, `data/`, `versos/` ni `audios/`.

### Experimento obligatorio (Parte 6)

Se renombró temporalmente `.gitignore` a `.gitignore.off` y se repitió `npm publish --dry-run`.

**Qué pasó:** al no existir `.gitignore` (y no haber `.npmignore`), npm metió en el paquete **todo** lo que había en la carpeta, incluido `.env` con la clave real y las carpetas generadas `data/`, `versos/` y `audios/`.

**Por qué es peligroso:** publicar el `.env` regala la clave de API a cualquiera que descargue el paquete. Con esa clave un desconocido puede gastar la cuota, y si la cuenta tiene saldo, el dinero. Además se filtran archivos privados del proyecto. Después del experimento se restauró el nombre `.gitignore`.

Las dos salidas están en `evidencias/`.

## Preguntas de reflexión

**¿Por qué el id se calcula sin la fecha? ¿Qué pasaría si la incluyeras?**
El id son los 8 primeros caracteres del hash de `object-hash` sobre `{ situacion, mundo, sentimientos }`, sin `creadoEn`. Así los mismos datos dan siempre el mismo id y el programa puede reconocer que ya generó ese mundo. Si incluyera la fecha, el hash cambiaría en cada ejecución, el id sería distinto, nunca se reutilizarían los archivos y cada corrida gastaría cuota de las dos APIs.

**¿Por qué el idioma del verso debe coincidir con el idioma de la voz?**
Porque el modelo de voz pronuncia aplicando las reglas fonéticas del idioma para el que fue entrenado. Orpheus está entrenado en inglés: si recibe un verso en español, lee las letras como si fueran inglesas, y las tildes y la ñ no le dicen nada. El resultado es un acento muy marcado y palabras difíciles de reconocer, aunque el audio se genere sin ningún error (el servicio no avisa: le da igual el idioma del texto). Por eso `VERSO_IDIOMA` del `.env` entra en el mensaje de sistema con un template literal: el idioma que se le pide al modelo de texto es el mismo que habla la voz.

La prueba está hecha y se puede escuchar: en `evidencias/` hay un verso en español (`comparacion-verso-espanol.txt`) leído por la voz inglesa (`comparacion-voz-inglesa-leyendo-espanol.wav`, 13,8 s). Comparándolo con cualquiera de los audios de `audios/`, que llevan el verso en inglés, se oye la diferencia.

**¿Qué diferencia hay entre una respuesta JSON de texto y una respuesta con los bytes de un audio? ¿Qué es base64?**
La API de texto devuelve un JSON, que es texto legible: se lee con `await respuesta.json()` y el verso está en `datos.choices[0].message.content`. La API de voz devuelve un archivo binario: no es texto, son los bytes crudos del WAV, que se recogen con `Buffer.from(await respuesta.arrayBuffer())`. Base64 es una forma de escribir datos binarios usando solo caracteres de texto (letras, números, `+`, `/`), para poder meterlos dentro de un JSON. Cuando un servicio manda el audio así, hay que deshacer esa conversión con `Buffer.from(textoBase64, 'base64')` para recuperar los bytes originales. En `src/voz.js` se mira el `content-type` de la respuesta para saber cuál de los dos casos es.

**¿Qué pasaría si guardas el audio con 'utf-8'? ¿Por qué?**
El archivo quedaría dañado y el reproductor no lo abriría, o sonaría como ruido. `writeFileSync(ruta, bytes, 'utf-8')` le dice a Node que interprete los datos como texto: cualquier byte que no sea un carácter UTF-8 válido se sustituye por el carácter de reemplazo, así que los bytes cambian y el WAV deja de ser un WAV. Un binario se escribe tal cual: `fs.writeFileSync(ruta, bytes)`, sin codificación.

**¿Qué pasos consumen cuota gratuita y cómo evitaste repetirlos?**
Consumen cuota el paso 2 (modelo de texto) y el paso 3 (modelo de voz); el plan gratuito de voz es bastante más pequeño que el de texto. El paso 1 es solo disco. Para no repetirlos, antes de cada llamada el programa comprueba con `fs.existsSync` si ya existe `versos/mundo_<id>.txt` o `audios/mundo_<id>.wav`: si existe, usa el archivo y no llama a la API. Esto funciona porque el id es determinista. Además, si un paso falla se conservan los archivos de los pasos anteriores, así que al reintentar el programa sigue desde donde quedó en vez de empezar de cero.

**Si usaste IA: ¿qué fue lo más difícil de pedirle y qué parte tuviste que corregir tú?**
Lo más difícil fue el mensaje de sistema del verso. La primera versión pedía "máximo 180 caracteres contando espacios y saltos de línea", y el modelo `gpt-oss-20b` se puso a contar las letras una por una en su razonamiento interno, se quedó sin tokens y devolvió el contenido **vacío** tres veces seguidas. Lo corregí cambiando la regla por "muy breve, máximo 180 caracteres, unas 25 palabras, no cuentes los caracteres" y dejando el control exacto de la longitud en el código, no en el modelo: a partir de ahí funcionó 3 de 3. La otra corrección importante fue leer el cuerpo del error `400` en `src/voz.js`, porque Groq devuelve ahí `model_terms_required` y el mensaje genérico "revisa el modelo o la voz" no ayudaba a entender qué pasaba. Está contado en detalle en `PROMPT.md`.

# PROMPT.md — Cómo se construyó versos-ia

## A. Declaración

**Usé IA: sí.** Todo el código de `src/`, el `README.md` y este documento se escribieron con la ayuda de un asistente de IA, y después se probaron contra las APIs reales hasta que funcionaron. No hay ninguna parte del programa que no se haya ejecutado de verdad: las salidas de consola y los archivos de `evidencias/` son de ejecuciones reales.

Ninguna clave de API aparece en el código, en los commits, en las capturas ni en este documento.

## B. Herramienta y modelo

- **Herramienta:** Claude Code (asistente de IA en la terminal / aplicación de escritorio).
- **Modelo:** Claude Opus 5 (Anthropic).

## C. Prompt inicial completo (literal)

El prompt inicial fue corto, porque el asistente tenía acceso al enunciado del taller y a la carpeta de trabajo:

> en el ambiente de trabajo que te deje, editalo y haz este trabajo https://academy.mrd2.co/mod/assign/view.php?id=1014&action=editsubmission

A partir de ese enlace, el asistente abrió la tarea en el navegador y leyó el enunciado completo. El **contexto y las restricciones** no se escribieron a mano: son los del propio taller, y se aplicaron tal cual:

```
CONTEXTO (solo lo visto en clase): process.argv, módulos con require/module.exports,
módulos nativos fs (writeFileSync, readFileSync, existsSync, mkdirSync) y path,
npm (init, install, scripts), el paquete object-hash como único paquete externo,
variables de entorno con .env y process.loadEnvFile, async/await con try/catch,
el fetch nativo de Node y AbortSignal.timeout.

OBJETIVO:
1. Recibir por parámetros una situación, un mundo y 3 sentimientos, y guardarlos
   en un objeto JSON en data/mundo_<id>.json.
2. Leer ese JSON y enviarlo con fetch a la API de un modelo de lenguaje para que
   escriba un verso literario corto (máximo 200 caracteres). Guardarlo en
   versos/mundo_<id>.txt.
3. Enviar ese verso con fetch a la API de un modelo de texto a voz y guardar el
   audio (bytes) en audios/mundo_<id>.wav.

RESTRICCIONES:
- No uses dotenv, axios, SDK de proveedores, librerías de audio, readline,
  commander ni frameworks.
- Código simple, con comentarios en español numerados ("paso 1", "paso 2"...).
- Las API keys se leen del archivo .env y nunca se escriben en el código.
- Si el .txt o el audio ya existen, no vuelvas a llamar a las APIs.
- Divide el código en src/index.js, src/mundo.js, src/verso.js y src/voz.js.

SERVICIOS: texto con Groq (openai/gpt-oss-20b), voz con Groq Orpheus
(canopylabs/orpheus-v1-english, límite de 200 caracteres por petición).
```

Lo primero que hizo el asistente fue comparar el enunciado con lo que ya había en la carpeta de trabajo: un proyecto anterior llamado `mundos-ia` (situación + mundo + **5 colores** → descripción → **imagen**). Confirmó que este taller es otro programa distinto (**3 sentimientos** → verso → **audio**) y empezó un proyecto nuevo, `versos-ia`, en vez de modificar el anterior.

## D. Prompts siguientes (las 3 iteraciones más importantes)

### Iteración 1 — ¿qué servicios se pueden usar sin claves?

**Lo que se pidió:** comprobar qué servicios de la sección 5 del taller funcionan con lo que había en el equipo, porque el `.env` del proyecto anterior solo tenía el placeholder `TU_CLAVE_GROQ_AQUI`.

**Qué pasó:** se probó Pollinations (texto, sin clave) con `curl` y respondió `HTTP 200`. Los dos servicios de voz permitidos (Groq Orpheus y Cloudflare Aura-2) necesitan clave sí o sí, así que el paso 3 era imposible sin una.

**Qué se hizo con la respuesta:** se escribió el programa de forma que `TEXTO_API_KEY` pueda ir **vacía** (la cabecera `Authorization` solo se envía si hay clave), para que el paso 2 funcione con Pollinations sin clave. Después, con una clave de Groq disponible, se cambió el `.env` a la combinación **Groq + Groq**, que es la más simple porque usa una sola clave. El código no hubo que tocarlo: solo el `.env`.

### Iteración 2 — el modelo de texto devolvía el verso vacío

**Lo que se pidió:** arreglar que `escribirVerso()` lanzara `RESPUESTA_VACIA` tres veces seguidas, mientras que una petición de prueba sencilla a la misma URL y con la misma clave sí devolvía texto.

**Qué respondió:** al imprimir la respuesta completa de Groq se vio que el campo `choices[0].message.content` llegaba vacío, pero el campo `reasoning` (el razonamiento interno de `gpt-oss-20b`) estaba lleno de esto:

```
We must count characters including spaces and newlines. Let's count.
Line1: S(1)i2l3v4e5r6 space7b8o9l10t11s12 space13s14c15a16r17 ...
```

El modelo se estaba gastando todos sus tokens **contando las letras una por una**, porque el mensaje de sistema decía "máximo 180 caracteres en total, contando espacios y saltos de línea".

**Qué se hizo con la respuesta:** se reescribió esa regla del mensaje de sistema:

```
'2) Muy breve: maximo 180 caracteres en total, unas 25 palabras. No cuentes los ' +
'caracteres en tu respuesta, simplemente escribe lineas cortas. '
```

El control exacto de la longitud se dejó en el código (`recortarVerso()`), no en el modelo. Con el cambio, 3 ejecuciones de 3 devolvieron versos válidos de 135 a 169 caracteres.

### Iteración 3 — el servicio de voz respondía 400 sin explicar por qué

**Lo que se pidió:** entender un `400` del endpoint de voz, que el programa traducía al mensaje genérico "revisa el modelo, la voz o que el verso no supere los 200 caracteres", cuando el verso medía 134 caracteres y el modelo y la voz estaban bien escritos.

**Qué respondió:** al leer el cuerpo de la respuesta apareció la causa real:

```json
{"error":{"message":"The model `canopylabs/orpheus-v1-english` requires terms acceptance...",
          "code":"model_terms_required"}}
```

Es el caso que el propio taller menciona en la sección 5.2: hay que aceptar los términos del modelo una vez en la consola de Groq.

**Qué se hizo con la respuesta:** se cambió `src/voz.js` para que, cuando la respuesta no sea `ok`, lea el cuerpo del error y, si menciona los términos, marque el error con `code = 'TERMINOS'` y un mensaje propio en español. `src/index.js` lo imprime tal cual. Ahora el programa dice exactamente qué hay que hacer en vez de dar una lista de sospechosos.

## E. Cambios hechos sobre lo que entregó la IA

1. **El mensaje de sistema no debe pedir que el modelo cuente caracteres.** Es el cambio de la iteración 2. La primera versión era literalmente lo que pide el enunciado ("máximo 180 caracteres contando espacios y saltos de línea") y hacía fallar al modelo. La longitud se controla en el código con `recortarVerso()`, que usa `lastIndexOf('\n', 200)` y, si no hay salto de línea, `slice(0, 200)`.

2. **El `.env` se carga una sola vez y después de los `require`.** El plan inicial era repetir `process.loadEnvFile` en `src/verso.js` y en `src/voz.js`, como se había hecho en el taller anterior. Se descartó por dos razones: cargaría el mismo archivo tres veces, y es justo donde se cae el error `ReferenceError: Cannot access 'path' before initialization` si la llamada queda por encima de `const path = require('path')`. En su lugar hay una función `cargarEnv()` en `src/index.js`, colocada después de los `require`, que además comprueba con `fs.existsSync` que el `.env` exista y, si no, lo dice en español en vez de reventar con un error técnico. Los módulos `verso.js` y `voz.js` solo leen `process.env`.

3. **Limpieza defensiva del verso antes de mandarlo a la voz.** El mensaje de sistema prohíbe comillas, asteriscos y corchetes, pero el modelo no siempre obedece, y la voz **lee en voz alta todo lo que recibe**. Se añadió `limpiarVerso()`, que quita esos símbolos, recorta cada línea y elimina las líneas vacías. Sin esto, el audio podía acabar diciendo "asterisco asterisco".

4. **Validar el audio antes de guardarlo, no después.** La primera versión escribía el archivo y luego comprobaba. Ahora `generarVoz()` valida los bytes **antes** de devolverlos: que no estén vacíos y que empiecen por `RIFF` (`bytes.toString('ascii', 0, 4) === 'RIFF'`). Así nunca queda en `audios/` un `.wav` que en realidad es un JSON de error, que es justo el caso que haría creer que el programa funciona cuando no.

5. **Leer el cuerpo de los errores HTTP.** Es el cambio de la iteración 3: sin leerlo, un `400` es indistinguible de otro `400`.

6. **Un solo módulo dueño de cada carpeta.** `mundo.js` es el único que escribe en `data/`, `verso.js` en `versos/` y `voz.js` en `audios/`; cada uno exporta su función `ruta...(id)` y crea su carpeta si falta. `index.js` no escribe nada por su cuenta: solo pregunta rutas, decide y manda. Así `index.js` se lee de arriba abajo como los tres pasos del enunciado.

## F. Una línea de código que no se entendía al principio

```js
const bytes = Buffer.from(await respuesta.arrayBuffer());
```

Explicada con mis palabras: cuando la respuesta es texto o JSON se usa `respuesta.json()` o `respuesta.text()`, pero un audio no es texto, son bytes. `respuesta.arrayBuffer()` entrega esos bytes en bruto, en una estructura de JavaScript que no sabe de archivos, y hay que esperarla con `await` porque llega por la red. `Buffer.from(...)` los envuelve en un `Buffer`, que es el tipo que Node usa para datos binarios y el que `fs.writeFileSync` sabe escribir tal cual en el disco. Dicho de otra forma: `arrayBuffer()` trae los bytes y `Buffer.from()` los pone en el formato que entiende `fs`. Es el camino inverso al de la sesión 5, donde `readFileSync('audio.mp3')` devolvía un `Buffer` leído del disco.

La línea hermana, `Buffer.from(textoBase64, 'base64')`, hace otra cosa: ahí los bytes venían **escritos como texto** dentro de un JSON y hay que deshacer esa codificación. En `src/voz.js` se eligen uno u otro camino mirando el `content-type` de la respuesta.

## G. Un error y cómo se resolvió

**Mensaje de error:**

```
El modelo de texto no devolvio ningun verso. Vuelve a intentarlo.
```

(Internamente, `RESPUESTA_VACIA`: `datos.choices[0].message.content` llegaba como cadena vacía con `HTTP 200` y `finish_reason: "stop"`.)

**Por qué costó:** no era un fallo de red, ni de clave, ni de modelo. La petición salía bien, el servicio contestaba `200` y el programa, correctamente, se negaba a guardar un verso vacío. Lo confuso es que una petición de prueba a la misma URL, con la misma clave y el mismo modelo, sí devolvía texto. Cambiaba una sola cosa: el mensaje de sistema.

**Cómo se resolvió:** imprimiendo la respuesta completa en lugar de solo el campo que interesaba. Ahí se vio el campo `reasoning` lleno de "S(1)i2l3v4e5r6 space7b8o9l10t11s12...": el modelo estaba contando letras a mano porque se le había pedido respetar un límite exacto de caracteres, y agotaba su presupuesto de salida antes de escribir el verso. La solución fue pedirle que fuera breve sin pedirle que contara, y dejar el recorte exacto en el código.

**Lo que se aprende:** una respuesta `200` con el campo vacío no significa que el programa esté mal; conviene imprimir la respuesta completa antes de dar por bueno `datos.choices[0].message.content`, que es justo el error frecuente que avisa la sección 9 del enunciado.

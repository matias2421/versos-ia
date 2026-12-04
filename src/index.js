// src/index.js
// Responsabilidad: orquestar los tres pasos y traducir cualquier fallo a un
// mensaje claro en espanol. No hace fetch ni escribe archivos por su cuenta.

const path = require('path');
const fs = require('fs');

const mundoModulo = require('./mundo.js');
const versoModulo = require('./verso.js');
const vozModulo = require('./voz.js');

const RAIZ = path.join(__dirname, '..');

// Las claves se leen del .env. loadEnvFile va DESPUES de los require:
// si se pone antes, "path" todavia no existe y Node falla.
function cargarEnv() {
  const rutaEnv = path.join(RAIZ, '.env');
  if (!fs.existsSync(rutaEnv)) {
    const error = new Error(
      'No se encontro el archivo .env. Copia .env.example a .env y pon tus claves.'
    );
    error.code = 'CONFIGURACION';
    throw error;
  }
  process.loadEnvFile(rutaEnv);
}

// Muestra las rutas como en el enunciado: data/mundo_<id>.json
function rutaCorta(rutaAbsoluta) {
  return path.relative(RAIZ, rutaAbsoluta).split(path.sep).join('/');
}

// Traduce el fallo a espanol. Nunca imprime ni una parte de las claves.
function mensajeDeError(error) {
  if (error.code === 'USO' || error.code === 'CONFIGURACION' || error.code === 'TERMINOS') {
    return error.message;
  }
  if (error.name === 'TimeoutError') {
    return 'El servicio tardo demasiado en responder. Intentalo de nuevo en un momento.';
  }
  if (error instanceof TypeError) {
    return 'No se pudo conectar. Revisa tu internet o la URL del servicio en el .env.';
  }
  switch (error.status) {
    case 401:
    case 403:
      return 'La API key no es valida o no tiene permisos. Revisa tu archivo .env.';
    case 402:
    case 429: {
      const espera = error.retryAfter ? ` Reintenta en ${error.retryAfter} segundos.` : '';
      return `Superaste el limite gratuito del servicio. Espera un momento.${espera}`;
    }
    case 404:
    case 410:
      return 'El modelo o la URL no existen (puede que el modelo fuera retirado). Revisa tu configuracion en el .env.';
    case 400:
      return 'El servicio rechazo la peticion. Revisa el modelo, el nombre de la voz o que el verso no supere los 200 caracteres.';
  }
  if (error.code === 'RESPUESTA_VACIA') {
    return 'El modelo de texto no devolvio ningun verso. Vuelve a intentarlo.';
  }
  if (error.code === 'AUDIO_VACIO' || error.code === 'AUDIO_INVALIDO' || error.code === 'SIN_AUDIO') {
    return `${error.message} Revisa el servicio de voz en el .env.`;
  }
  return error.message;
}

async function main() {
  cargarEnv();

  // ---------- Paso 1: de los parametros al objeto JSON ----------
  const argumentos = process.argv.slice(2);
  const mundoNuevo = mundoModulo.crearMundo(argumentos);
  const rutaJson = mundoModulo.guardarMundo(mundoNuevo);
  console.log(`Paso 1: mundo guardado en ${rutaCorta(rutaJson)}`);

  // Se vuelve a leer el JSON desde el archivo, no se usa el de memoria.
  const mundo = mundoModulo.leerMundo(rutaJson);

  // ---------- Paso 2: el verso, con el modelo de lenguaje ----------
  const rutaTxt = versoModulo.rutaVerso(mundo.id);
  let verso;

  if (fs.existsSync(rutaTxt)) {
    // Ahorro de cuota: el archivo ya existe, no se llama a la API.
    verso = versoModulo.leerVerso(rutaTxt);
    console.log('Paso 2: el verso ya existia, no se llamo al modelo de texto.');
  } else {
    const resultado = await versoModulo.escribirVerso(mundo);
    verso = resultado.verso;
    if (resultado.recortado) {
      console.log(
        `Aviso: el verso superaba los ${versoModulo.MAXIMO_CARACTERES} caracteres y se recorto.`
      );
    }
    versoModulo.guardarVerso(mundo.id, verso);
    console.log(`Paso 2: verso guardado en ${rutaCorta(rutaTxt)}`);
  }

  // ---------- Paso 3: el audio, con el modelo de voz ----------
  const rutaWav = vozModulo.rutaAudio(mundo.id);

  if (fs.existsSync(rutaWav)) {
    console.log('Paso 3: el audio ya existia, no se llamo al modelo de voz.');
  } else {
    // El verso que se envia se lee del .txt guardado en el paso 2.
    const versoDelArchivo = versoModulo.leerVerso(rutaTxt);
    const bytes = await vozModulo.generarVoz(versoDelArchivo);
    vozModulo.guardarAudio(mundo.id, bytes);
    console.log(`Paso 3: audio guardado en ${rutaCorta(rutaWav)}`);
  }

  console.log('Listo. Escucha la carpeta audios/');
}

main().catch((error) => {
  // Si un paso falla, los archivos de los pasos anteriores se conservan:
  // al ejecutar de nuevo, el programa continua desde donde quedo.
  console.error(mensajeDeError(error));
  process.exitCode = 1;
});

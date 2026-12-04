// src/mundo.js
// Responsabilidad: validar los argumentos de la terminal, crear el objeto
// "mundo", guardarlo como JSON y volverlo a leer desde el archivo.

const fs = require('fs');
const path = require('path');
const hash = require('object-hash');

// Carpeta donde viven los JSON. Se construye desde la ubicacion de ESTE
// archivo (__dirname) y no desde donde se ejecuta el comando.
const RUTA_DATA = path.join(__dirname, '..', 'data');

const EJEMPLO_DE_USO =
  'Ejemplo de uso:\n' +
  '  npm start -- "Una tormenta electrica amenaza la ciudad flotante" ' +
  '"Aeropolis, un archipielago de islas que flotan sobre las nubes" ' +
  'nostalgia miedo esperanza';

// Crea un error "de uso": index.js lo reconoce por el codigo y muestra solo
// el mensaje en espanol, sin rastro tecnico.
function errorDeUso(mensaje) {
  const error = new Error(mensaje + '\n' + EJEMPLO_DE_USO);
  error.code = 'USO';
  return error;
}

// paso 1.1: validar los 5 argumentos y construir el objeto del mundo.
function crearMundo(args) {
  if (args.length !== 5) {
    throw errorDeUso(
      `Se esperaban exactamente 5 argumentos (situacion, mundo y 3 sentimientos) y llegaron ${args.length}.\n` +
        'Recuerda escribir la situacion y el mundo entre comillas.'
    );
  }

  // Ningun argumento puede estar vacio ni tener solo espacios.
  const limpios = args.map((valor) => valor.trim());
  if (limpios.some((valor) => valor === '')) {
    throw errorDeUso('Ningun argumento puede estar vacio ni tener solo espacios.');
  }

  const situacion = limpios[0];
  const mundo = limpios[1];
  const sentimientos = limpios.slice(2);

  // Los 3 sentimientos deben ser distintos, sin distinguir mayusculas.
  const enMinusculas = sentimientos.map((s) => s.toLowerCase());
  const distintos = new Set(enMinusculas);
  if (distintos.size !== 3) {
    throw errorDeUso('Los 3 sentimientos deben ser distintos entre si (no importan las mayusculas).');
  }

  // paso 1.2: el id son los 8 primeros caracteres del hash. NO incluye
  // creadoEn: si la fecha entrara en el hash, el id cambiaria en cada
  // ejecucion y nunca podriamos reutilizar los archivos ya generados.
  const id = hash({ situacion, mundo, sentimientos }).slice(0, 8);

  return {
    id,
    situacion,
    mundo,
    sentimientos,
    creadoEn: new Date().toISOString(),
  };
}

// Devuelve la ruta del JSON de un mundo (sin escribir nada).
function rutaMundo(id) {
  return path.join(RUTA_DATA, `mundo_${id}.json`);
}

// paso 1.3: guardar el objeto en data/mundo_<id>.json con sangria de 2.
function guardarMundo(mundo) {
  if (!fs.existsSync(RUTA_DATA)) {
    fs.mkdirSync(RUTA_DATA, { recursive: true });
  }
  const ruta = rutaMundo(mundo.id);
  fs.writeFileSync(ruta, JSON.stringify(mundo, null, 2), 'utf-8');
  return ruta;
}

// paso 1.4: volver a leer el JSON desde el disco (no se reutiliza el objeto
// que ya estaba en memoria: el programa consulta lo guardado).
function leerMundo(ruta) {
  const contenido = fs.readFileSync(ruta, 'utf-8');
  return JSON.parse(contenido);
}

module.exports = { crearMundo, guardarMundo, leerMundo, rutaMundo, RUTA_DATA };

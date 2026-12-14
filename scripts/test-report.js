'use strict';

// src/main/report.js: el informe de errores que se copia al portapapeles.
// Lo importante: NUNCA lleva credenciales, ni las conocidas ni las que un
// servidor devuelva dentro de un mensaje de error (se redacta el informe
// entero, no solo los campos).

const path = require('path');
const t = require('./test-lib');

const { check, section, finish } = t;
const { redact, buildReport, tailLines } = require(path.join(__dirname, '..', 'src', 'main', 'report'));

section('redact: un caso por patron');

const JWT = 'eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjM0NTYifQ.c2lnbmF0dXJhLWZpY3RpY2lh';
const CASOS = [
  ['sk-ant-oat', 'tok sk-ant-oat01-AbCdEfGhIjKlMnOp_123-xyz fin'],
  ['sk-ant-api', 'key sk-ant-api03-AbCdEfGhIjKlMnOp_123-xyz fin'],
  ['sk-cp-', 'key sk-cp-AbCdEfGhIjKlMnOp123456 fin'],
  ['sk- generico', 'key sk-AbCdEfGhIjKlMnOp123456 fin'],
  ['ya29.', 'access ya29.a0AfH6SMBx-ficticio_123 fin'],
  ['gho_', 'gh gho_AbCdEfGhIjKlMnOp1234567890 fin'],
  ['Bearer', 'Authorization fallo con Bearer abc.DEF-123_xyz== fin'],
  ['JWT', `jwt ${JWT} fin`],
  ['x-dsh-auth-token', 'cabecera x-dsh-auth-token: valorsecreto123 fin'],
  ['Authorization', 'cabecera Authorization: Basic dXNlcjpwYXNz fin'],
  ['enc:v1:', 'cred enc:v1:QUJDREVGR0hJSktMTU5PUA== fin'],
];
const SECRETOS = ['AbCdEfGh', 'ficticio_123', 'abc.DEF', 'c2lnbmF0dXJh', 'valorsecreto123', 'dXNlcjpwYXNz', 'QUJDREVGR0hJ'];

for (const [nombre, texto] of CASOS) {
  check(`redact: ${nombre}`, () => {
    const out = redact(texto);
    t.assert.ok(out.includes('[redactado]'), out);
    for (const s of SECRETOS) t.assert.ok(!out.includes(s), `${nombre}: queda ${s} en ${out}`);
    t.assert.ok(out.startsWith(texto.split(' ')[0]) && out.endsWith('fin'), 'no se come el texto de alrededor');
  });
}

check('redact: la ruta con el nombre de usuario pierde el nombre', () => {
  const out = redact('en C:\\Users\\carch\\AppData\\Roaming\\Usagia y c:/users/Maria/x y /home/pepe/.config');
  t.assert.ok(!/carch|Maria|pepe/.test(out), out);
  t.assert.ok(out.includes('C:\\Users\\<usuario>\\AppData'), out);
});

check('redact: texto sin secretos queda igual y no revienta con no-texto', () => {
  t.assert.strictEqual(redact('todo bien: 42 %'), 'todo bien: 42 %');
  t.assert.strictEqual(redact(undefined), '');
  t.assert.strictEqual(redact(null), '');
});

section('buildReport:');

const CLAVE = 'sk-ant-oat01-ClaveConocidaDeLaCuenta0123456789';
const datos = () => ({
  version: '1.2.3',
  versions: { electron: '45.0.0', node: '26.0.0', chrome: '140.0.0.0' },
  platform: 'win32',
  logs: {
    'crash.log': Array.from({ length: 100 }, (_, i) => `linea ${i}`).join('\n'),
    'debug.log': `fallo con Bearer ${JWT} en C:\\Users\\carch\\x`,
    'updater/update.log': '',
  },
  accounts: [
    { label: 'ana@example.com', provider: 'claude', status: 'error', error: `401 ${CLAVE} rechazada`, note: '' },
    { label: 'Trabajo', provider: 'deepseek', status: 'ok', error: '', note: 'saldo bajo' },
  ],
  // Datos que NUNCA deben entrar aunque se cuelen en el objeto.
  config: { accounts: [{ credentials: { apiKey: CLAVE } }] },
  apiKey: CLAVE,
});

check('el informe NO contiene la apiKey conocida (ni en un error devuelto por el servidor)', () => {
  const r = buildReport(datos());
  t.assert.ok(!r.includes(CLAVE), 'la clave entera');
  t.assert.ok(!r.includes('ClaveConocida'), 'ni un trozo');
  t.assert.ok(!r.includes('eyJhbGci'), 'ni el JWT del log');
  t.assert.ok(!r.includes('carch'), 'ni el nombre de usuario');
});

check('lleva version, plataforma, versiones, cuentas con estado y el error', () => {
  const r = buildReport(datos());
  for (const s of ['1.2.3', 'win32', 'electron', '45.0.0', 'claude', 'deepseek', 'Trabajo', 'error', 'saldo bajo', '401']) {
    t.assert.ok(r.includes(s), `falta ${s}`);
  }
});

check('las etiquetas que parecen un correo se enmascaran (a***@dominio)', () => {
  const r = buildReport(datos());
  t.assert.ok(!r.includes('ana@example.com'), r);
  t.assert.ok(r.includes('a***@example.com'), r);
});

check('de cada log solo van las ultimas ~40 lineas; el que no existe o esta vacio se dice', () => {
  const r = buildReport(datos());
  t.assert.ok(r.includes('linea 99') && r.includes('linea 60'), 'las ultimas');
  t.assert.ok(!r.includes('linea 59\n') && !r.includes('linea 10'), 'no las primeras');
  t.assert.strictEqual(tailLines('a\nb\nc', 2), 'b\nc');
  t.assert.ok(/update\.log/.test(r));
});

check('buildReport aguanta datos incompletos', () => {
  t.assert.ok(typeof buildReport({}) === 'string');
  t.assert.ok(typeof buildReport() === 'string');
});

finish('el informe redacta las credenciales');
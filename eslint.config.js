// A diferencia del fichero eslint del cliente
//este revisa el codigo del servido Node.js y
//los modulos compartidos. (El otro revisa vue + codigo navegador)

// Importamos las variables globales propias de Node.js.
const globals = require('globals');

module.exports = [
    // Indicamos qué carpetas no debe revisar.
    {
        ignores: [
            'node_modules/**',
            'client/**',
            'dist/**',
            'coverage/**'
        ]
    },

    // Configuración para los archivos JavaScript del backend.
    {
        files: ['server/**/*.js', 'shared/**/*.js'],

        languageOptions: {
            ecmaVersion: 'latest',
            sourceType: 'commonjs',

            // Reconocemos variables propias de Node.js.
            globals: {
                ...globals.node
            }
        },

        // Reglas básicas para detectar errores.
        rules: {
            'no-unused-vars': 'warn',
            'no-undef': 'error',
            'eqeqeq': 'error',
            'semi': ['error', 'always'],
            'quotes': ['error', 'single']
        }
    }
];
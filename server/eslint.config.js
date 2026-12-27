import js from '@eslint/js';
import globals from 'globals';
import prettierRecommended from 'eslint-plugin-prettier/recommended';

export default [
    js.configs.recommended,
    prettierRecommended,
    {
        languageOptions: { globals: globals.node },
        rules: {
            eqeqeq: 'error', // Requires === instead of ==
            curly: ['error', 'multi-line'], // Allows short one-line ifs
            'default-case': 'error', // Requires default case in switch
            'no-implicit-coercion': 'error' // Disables tricks like !!value
        }
    }
];

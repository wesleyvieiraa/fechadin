import eslintJs from "@eslint/js";
import prettierConfig from "eslint-config-prettier";
import reactHooks from "eslint-plugin-react-hooks";
import globals from "globals";
import tseslint from "typescript-eslint";

/**
 * Nomenclatura verificada pelo lint: variáveis, parâmetros e funções em camelCase, constantes em
 * UPPER_CASE, tipos e componentes em PascalCase. Propriedades de objeto (snake_case nos dados) não são
 * verificadas porque as bibliotecas usam camelCase nas próprias opções.
 */
const regrasNomenclatura = [
    "error",
    { selector: "default", format: ["camelCase"], leadingUnderscore: "allow" },
    { selector: "import", format: null },
    { selector: "variable", format: ["camelCase", "UPPER_CASE", "PascalCase"] },
    { selector: "variable", modifiers: ["destructured"], format: null },
    { selector: "function", format: ["camelCase", "PascalCase"] },
    { selector: "parameter", format: ["camelCase"], leadingUnderscore: "allow" },
    { selector: "parameter", modifiers: ["destructured"], format: null },
    { selector: "typeLike", format: ["PascalCase"] },
    { selector: "enumMember", format: ["UPPER_CASE"] },
    { selector: ["objectLiteralProperty", "objectLiteralMethod", "typeProperty", "typeMethod"], format: null },
    { selector: ["classProperty", "classMethod", "accessor"], format: ["camelCase", "snake_case", "UPPER_CASE"] },
];

export default tseslint.config(
    {
        ignores: [
            "**/node_modules/**",
            "**/dist/**",
            "**/out/**",
            "**/.next/**",
            "**/.turbo/**",
            "**/coverage/**",
            "backend/src/db/migrations/**",
            "**/next-env.d.ts",
        ],
    },
    eslintJs.configs.recommended,
    ...tseslint.configs.recommended,
    {
        languageOptions: {
            globals: { ...globals.node },
        },
        rules: {
            "@typescript-eslint/naming-convention": regrasNomenclatura,
            "@typescript-eslint/no-unused-vars": ["error", { argsIgnorePattern: "^_", varsIgnorePattern: "^_" }],
            "@typescript-eslint/consistent-type-imports": "error",
            "id-length": ["error", { min: 2, exceptions: ["i", "j", "_"], properties: "never" }],
            eqeqeq: ["error", "always"],
            "no-console": ["error", { allow: ["warn", "error"] }],
        },
    },
    {
        files: [
            "frontend/**/*.{ts,tsx}",
            "frontend-admin/**/*.{ts,tsx}",
            "landing/**/*.{ts,tsx}",
            "packages/templates-orcamento/**/*.{ts,tsx}",
        ],
        languageOptions: {
            globals: { ...globals.browser },
        },
        plugins: { "react-hooks": reactHooks },
        rules: reactHooks.configs.recommended.rules,
    },
    {
        files: ["**/*.config.{js,ts,mjs}", "eslint.config.js"],
        rules: {
            "@typescript-eslint/naming-convention": "off",
        },
    },
    prettierConfig,
);

/**
 * Build-time flag (vite.config.ts `define`): true on the dev server and in `npm run build:lab`,
 * false in the production build, where the PDF lab is removed as dead code.
 */
declare const __PDF_LAB__: boolean;

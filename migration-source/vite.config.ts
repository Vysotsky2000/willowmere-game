import {defineConfig} from 'vite';
import {resolve} from 'node:path';
/** The live release is not touched: this is a multi-page DEV build.
 * /index.html remains unchanged; /pixi-preview.html is separate.
 */
export default defineConfig({build:{rollupOptions:{input:{game:resolve(__dirname,'index.html'),gpuPreview:resolve(__dirname,'pixi-preview.html')}}}});

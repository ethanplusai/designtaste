import {createPreviewServer} from './preview-static.mjs';
import {fileURLToPath} from 'node:url';
const root=fileURLToPath(new URL('../apps/gallery/out',import.meta.url));
createPreviewServer(root).listen(4382,'127.0.0.1',()=>console.log('DesignTaste: http://127.0.0.1:4382'));

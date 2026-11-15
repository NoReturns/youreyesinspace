import { defineConfig } from 'vite';
import { resolve } from 'node:path';
export default defineConfig({root:resolve('.'),server:{port:5186,host:'127.0.0.1'},
  build:{outDir:resolve('development/cylindrical-stage-a1/build'),emptyOutDir:true,
    rollupOptions:{input:resolve('development/cylindrical-stage-a1/index.html')}}});

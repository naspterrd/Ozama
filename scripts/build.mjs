import {build} from 'esbuild';
await build({entryPoints:['src/main.js'],bundle:true,format:'esm',target:['es2022'],outfile:'web/assets/app.js',minify:true,sourcemap:false,legalComments:'none'});
console.log('Aplicación empaquetada en web/. Sólo este directorio se publica.');

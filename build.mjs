import { mkdir, copyFile, readdir } from 'node:fs/promises';
async function copy(src, dest, names) {
  await mkdir(dest, {recursive:true});
  for (const name of names) await copyFile(`${src}/${name}`,`${dest}/${name}`);
}
await copy('site','dist',await readdir('site'));
const ff='node_modules/@ffmpeg/ffmpeg/dist/esm';
await copy(ff,'dist/ffmpeg',(await readdir(ff)).filter(x=>x.endsWith('.js')));
await copy('node_modules/@ffmpeg/core/dist/esm','dist/core',['ffmpeg-core.js','ffmpeg-core.wasm']);
await copy('node_modules/vosk-browser/dist','dist/asr',['vosk.js']);
for (const pkg of ['@ffmpeg/ffmpeg','@ffmpeg/core','vosk-browser']) {
 const root=`node_modules/${pkg}`;
 await copy(root,`dist/licenses/${pkg}`, (await readdir(root)).filter(n=>/^(license|copying|notice)/i.test(n)));
}

const fs = require('node:fs');
const path = require('node:path');

const file = name => path.join(__dirname, name);
const read = name => fs.readFileSync(file(name), 'utf8').replace(/\r\n/g, '\n');
const sources = {
  WALKER: 'src/explore.js',
  ATLAS: 'src/atlas.js',
  WINTER: 'src/winter.js',
  EAST: 'src/east.js',
  ISLAND: 'src/island.js',
  LAKE: 'src/lake.js',
  ROAD: 'src/road.js',
  LIB: 'vendor/three.min.js'
};

let html = read('src/page.html');
for (const [key, source] of Object.entries(sources)) {
  const marker = '/*' + key + '*/';
  if (html.split(marker).length !== 2) throw new Error('请检查网页模板的标记 ' + marker);
  const notice = key === 'LIB' ? '/*!\n' + read('vendor/LICENSE.txt') + '\n*/\n' : '';
  html = html.replace(marker, () => notice + read(source));
}
if (html.split('/*BIRDS*/').length !== 2) throw new Error('请检查湖心岛模型标记');
html = html.replace('/*BIRDS*/', fs.readFileSync(file('src/island.bin')).toString('base64'));
const steps = fs.readFileSync(file('src/footsteps.mp3')).toString('base64');
if (html.split('/*STEPS*/').length !== 2) throw new Error('请检查录音标记');
html = html.replace('/*STEPS*/', steps);
for (const script of html.matchAll(/<script>([\s\S]*?)<\/script>/g)) {
  new Function(script[1]);
}
fs.mkdirSync(file('docs'), {recursive: true});
fs.writeFileSync(file('docs/index.html'), html);
console.log('已生成可离线打开的 docs/index.html');

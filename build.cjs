const fs = require('node:fs')
const js = require('esbuild').buildSync({
  entryPoints:['game.js'], bundle:true, write:false, minify:true, format:'iife', target:'es2020'
}).outputFiles[0].text
const html = fs.readFileSync('layout.html','utf8')
  .replace('/*STYLE*/',()=>fs.readFileSync('style.css','utf8'))
  .replace('/*GAME*/',()=>js.replace(/<\/script/gi,'<\\/script'))
  .replace('THREE_LICENSE', fs.readFileSync('node_modules/three/LICENSE','utf8'))
fs.writeFileSync('index.html',html)

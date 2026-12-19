const fs=require('node:fs'),esbuild=require('esbuild')
const options={absWorkingDir:__dirname,entryPoints:['game.js'],bundle:true,write:false,minify:true,format:'iife',target:'es2020'}
function page(result){
 const js=result.outputFiles[0].text
 return fs.readFileSync('layout.html','utf8')
  .replace('GAME_VERSION',JSON.parse(fs.readFileSync('package.json','utf8')).version)
  .replace('/*STYLE*/',()=>fs.readFileSync('style.css','utf8'))
  .replace(/CAT_(santa|ginger)/g,(_,id)=>'data:image/jpeg;base64,'+fs.readFileSync('assets/'+id+'.jpg','base64'))
  .replace('/*GAME*/',()=>js.replace(/<\/script/gi,'<\\/script'))
  .replace('THREE_LICENSE',()=>fs.readFileSync('node_modules/three/LICENSE','utf8'))
}
module.exports={options,page}
if(require.main===module)fs.writeFileSync('index.html',page(esbuild.buildSync(options)))

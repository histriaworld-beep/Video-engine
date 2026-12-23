import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';
const root=process.cwd();
const out=process.env.DAM_GRID_OUT||'/tmp/dam_sempurna_grid';
fs.mkdirSync(out,{recursive:true});
const mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.json':'application/json','.png':'image/png','.jpg':'image/jpeg','.glb':'model/gltf-binary'};
const server=http.createServer((req,res)=>{
  const url=decodeURIComponent(new URL(req.url,'http://x').pathname);
  if(url==='/'){
    res.writeHead(200,{'content-type':'text/html'});
    res.end(`<!doctype html><style>html,body{margin:0;background:#111}canvas{display:block}</style>
<script type="importmap">{"imports":{"three":"/node_modules/three/build/three.module.js","three/addons/":"/node_modules/three/examples/jsm/"}}</script>
<canvas id="c" width="1620" height="960"></canvas>`);
    return;
  }
  const file=path.join(root,url);
  if(!file.startsWith(root)||!fs.existsSync(file)||fs.statSync(file).isDirectory()){res.writeHead(404);res.end();return;}
  res.writeHead(200,{'content-type':mime[path.extname(file).toLowerCase()]||'application/octet-stream'});
  fs.createReadStream(file).pipe(res);
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const port=server.address().port;
const browser=await chromium.launch({args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const page=await browser.newPage({viewport:{width:1620,height:960}});
page.on('pageerror',e=>console.error('PAGEERROR',e.message));
await page.goto(`http://127.0.0.1:${port}/`);
const report=await page.evaluate(async()=>{
  const THREE=await import('three');
  const canvas=document.getElementById('c');
  const renderer=new THREE.WebGLRenderer({canvas,antialias:true,preserveDrawingBuffer:true});
  renderer.setPixelRatio(1);
  renderer.setSize(1620,960,false);
  renderer.outputColorSpace=THREE.SRGBColorSpace;
  function createToonGradient(){
    const data=new Uint8Array([90,90,90,255,175,175,175,255,255,255,255,255]);
    const tex=new THREE.DataTexture(data,3,1,THREE.RGBAFormat);
    tex.minFilter=THREE.NearestFilter;tex.magFilter=THREE.NearestFilter;
    tex.generateMipmaps=false;tex.needsUpdate=true;return tex;
  }
  const shots=[['01',2.6,.62],['02',8.6,.62],['03',12.6,.62]];
  const out=[];
  for(let i=0;i<3;i++){
    const [id,tSec,progress]=shots[i];
    const scene=new THREE.Scene();
    scene.background=new THREE.Color(0xbde0fe);
    scene.fog=new THREE.Fog(0xbde0fe,40,155);
    scene.add(new THREE.HemisphereLight(0xd9efff,0x7c8a6e,0.95));
    const sun=new THREE.DirectionalLight(0xfff5e4,1.25);
    sun.position.set(18,28,14);scene.add(sun);
    const camera=new THREE.PerspectiveCamera(40,9/16,.5,250);
    const mod=await import(`/projects/bendungan/scenes/shot_${id}.mjs`);
    const update=await mod.buildShot({scene,camera,renderer,THREE,shot:{id},mode:'draft',createToonGradient});
    if(update)update(tSec,progress);
    renderer.setScissorTest(true);
    renderer.setViewport(i*540,0,540,960);
    renderer.setScissor(i*540,0,540,960);
    renderer.render(scene,camera);
    out.push({shot:id,children:scene.children.length});
  }
  renderer.setScissorTest(false);
  return out;
});
fs.writeFileSync(path.join(out,'bendungan_sempurna_grid.png'),await page.screenshot({type:'png'}));
fs.writeFileSync(path.join(out,'bendungan_sempurna_report.json'),JSON.stringify(report,null,2));
console.log(JSON.stringify(report,null,2));
await browser.close();server.close();

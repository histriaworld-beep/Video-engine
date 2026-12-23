import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';
const root=process.cwd();
const out=process.env.DAM_GRID_OUT||'/tmp/dam_grid';
fs.mkdirSync(out,{recursive:true});
const mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.json':'application/json','.png':'image/png','.jpg':'image/jpeg','.glb':'model/gltf-binary'};
const server=http.createServer((req,res)=>{
  const url=decodeURIComponent(new URL(req.url,'http://x').pathname);
  if(url==='/'){
    res.writeHead(200,{'content-type':'text/html'});
    res.end(`<!doctype html><style>html,body{margin:0;background:#111}canvas{display:block}</style>
<script type="importmap">{"imports":{"three":"/node_modules/three/build/three.module.js","three/addons/":"/node_modules/three/examples/jsm/"}}</script>
<canvas id="c" width="1620" height="1920"></canvas>`);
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
const page=await browser.newPage({viewport:{width:1620,height:1920}});
page.on('pageerror',e=>console.error('PAGEERROR',e.message));
await page.goto(`http://127.0.0.1:${port}/`);
const report=await page.evaluate(async()=>{
  const THREE=await import('three');
  const canvas=document.getElementById('c');
  const renderer=new THREE.WebGLRenderer({canvas,antialias:true,preserveDrawingBuffer:true});
  renderer.setSize(1620,1920,false);
  renderer.shadowMap.enabled=true;
  renderer.outputColorSpace=THREE.SRGBColorSpace;
  const kinds=['hook','river','foundation','rise','turbine','finale'];
  const labels=['1 HOOK BENDUNGAN','2 SUNGAI DITAHAN','3 FONDASI','4 DINDING NAIK','5 TURBIN','6 SPILLWAY'];
  const {buildDamShot}=await import('/projects/bendungan_bukti/scenes/dam_world.mjs');
  const out=[];
  for(let i=0;i<6;i++){
    const col=i%3,row=Math.floor(i/3);
    const scene=new THREE.Scene();
    const camera=new THREE.PerspectiveCamera(40,9/16,.5,400);
    const update=await buildDamShot(kinds[i],{scene,camera,THREE});
    if(update)update(1.5,.62);
    renderer.setScissorTest(true);
    renderer.setViewport(col*540,1920-(row+1)*960,540,960);
    renderer.setScissor(col*540,1920-(row+1)*960,540,960);
    renderer.render(scene,camera);
    out.push({shot:kinds[i],label:labels[i],children:scene.children.length});
  }
  renderer.setScissorTest(false);
  const ctx=canvas.getContext('2d');
  return out;
});
const shot=await page.screenshot({type:'png'});
fs.writeFileSync(path.join(out,'bendungan_grid_v2.png'),shot);
fs.writeFileSync(path.join(out,'bendungan_grid_v2_report.json'),JSON.stringify(report,null,2));
console.log(JSON.stringify(report,null,2));
await browser.close();server.close();

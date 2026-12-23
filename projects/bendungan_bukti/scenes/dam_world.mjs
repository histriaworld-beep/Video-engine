import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { loadCc0Asset } from '/premium-library/assets/cc0/loader.js';
import { ThreeMaterialFactory } from '/premium-library/core/materialManager/threeMaterialFactory.js';
import { buildExcavator20t } from '/premium-library/assets/construction/excavator_20t.js';
import { buildBulldozer } from '/premium-library/assets/construction/bulldozer.js';

const ease=x=>x<.5?4*x*x*x:1-Math.pow(-2*x+2,3)/2;
const clamp01=x=>Math.max(0,Math.min(1,x));
const lerp=(a,b,t)=>a+(b-a)*t;
let catalogPromise=null;
async function cc0(THREE,id,desired,x=0,y=0,z=0,rotY=0){
  catalogPromise ||= fetch('/premium-library/assets/cc0/catalog.json').then(r=>{if(!r.ok)throw new Error('catalog CC0 tidak ditemukan');return r.json();});
  const catalog=await catalogPromise;
  const entry=catalog.assets.find(a=>a.id===id);
  const obj=await loadCc0Asset(THREE,GLTFLoader,catalog,id,'/premium-library/assets/cc0/');
  obj.scale.multiplyScalar(desired/(entry.targetMaxDimension||desired));
  obj.position.set(x,y,z); obj.rotation.y=rotY;
  obj.traverse(n=>{if(n.isMesh){n.castShadow=true;n.receiveShadow=true;}});
  return obj;
}
function mat(THREE,color,roughness=.9){return new THREE.MeshStandardMaterial({color,roughness});}
function box(THREE,w,h,d,color,x=0,y=0,z=0,rotY=0){
  const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),mat(THREE,color));
  m.position.set(x,y,z);m.rotation.y=rotY;m.castShadow=true;m.receiveShadow=true;return m;
}
function cyl(THREE,r,h,color,x=0,y=0,z=0,seg=24){
  const m=new THREE.Mesh(new THREE.CylinderGeometry(r,r,h,seg),mat(THREE,color));
  m.position.set(x,y,z);m.castShadow=true;m.receiveShadow=true;return m;
}
function environment(scene,THREE){
  scene.background=new THREE.Color('#bfe9ff');
  scene.fog=new THREE.Fog('#bfe9ff',90,240);
  scene.add(new THREE.HemisphereLight(0xffffff,0x8a6a4a,2.6));
  const sun=new THREE.DirectionalLight(0xffffff,3.4);
  sun.position.set(24,36,22);sun.castShadow=true;sun.shadow.mapSize.set(1024,1024);
  sun.shadow.camera.left=-45;sun.shadow.camera.right=45;sun.shadow.camera.top=45;sun.shadow.camera.bottom=-45;
  scene.add(sun);
  const ground=new THREE.Mesh(new THREE.CircleGeometry(58,64),mat(THREE,'#79c76a',1));
  ground.rotation.x=-Math.PI/2;ground.position.y=-.08;ground.receiveShadow=true;scene.add(ground);
  const hillMat=mat(THREE,'#4da85e',1);
  for(let i=0;i<7;i++){
    const hill=new THREE.Mesh(new THREE.ConeGeometry(13+i*1.5,15+i*1.4,7),hillMat);
    hill.scale.y=.62;hill.position.set(-48+i*16,3.4,-42-(i%2)*8);scene.add(hill);
  }
  const cloudMat=mat(THREE,'#ffffff',1);
  for(const [x,y,z] of [[-26,25,-38],[20,29,-44],[2,34,-52]]){
    const cloud=new THREE.Group();
    for(const [ox,oy,r] of [[-3,0,2.8],[0,.8,3.8],[3.2,0,3]]){
      const puff=new THREE.Mesh(new THREE.SphereGeometry(r,20,14),cloudMat);
      puff.position.set(ox,oy,0);puff.scale.y=.55;cloud.add(puff);
    }
    cloud.position.set(x,y,z);scene.add(cloud);
  }
}
function waterPlane(THREE,w,d,color='#25a7e8',opacity=.88){
  const m=new THREE.Mesh(new THREE.PlaneGeometry(w,d,24,12),
    new THREE.MeshStandardMaterial({color,transparent:true,opacity,roughness:.25,metalness:.05}));
  m.rotation.x=-Math.PI/2;m.receiveShadow=true;return m;
}
function damWall(THREE,height=13,width=34){
  const group=new THREE.Group();
  const layers=[];
  const rows=6;
  for(let r=0;r<rows;r++){
    const layer=new THREE.Group();
    const y=(r+.5)*(height/rows);
    for(let i=-4;i<=4;i++){
      const a=i*.13;
      const seg=box(THREE,width/8.4,height/rows+.08,4.6,r%2?'#d9dee3':'#c7d0d8',Math.sin(a)*width*.52,y,Math.cos(a)*3.2-3.2,-a);
      layer.add(seg);
    }
    const crest=box(THREE,width,.55,5.4,'#f2c14e',0,y+height/rows/2,0);
    if(r===rows-1)layer.add(crest);
    layer.userData.baseY=0;
    group.add(layer);layers.push(layer);
  }
  group.userData.layers=layers;
  return group;
}
async function dressing(scene,THREE){
  const [tree1,tree2,rock,props]=await Promise.all([
    cc0(THREE,'09_pohon',7,-24,0,-12),cc0(THREE,'09_pohon',6,25,0,-10,.7),
    cc0(THREE,'10_batu',4,-20,0,12,.4),cc0(THREE,'11_props',5,19,0,13,-.4)
  ]);
  scene.add(tree1,tree2,rock,props);
}
function cameraMove(camera,THREE,from,to,look,progress){
  const e=ease(clamp01(progress));
  camera.position.set(lerp(from[0],to[0],e),lerp(from[1],to[1],e),lerp(from[2],to[2],e));
  camera.lookAt(look[0],look[1],look[2]);
}

export async function buildDamShot(kind,{scene,camera,THREE}){
  environment(scene,THREE);
  await dressing(scene,THREE);
  const factory=new ThreeMaterialFactory(THREE);

  if(kind==='hook'){
    const dam=damWall(THREE,14,36);scene.add(dam);
    const reservoir=waterPlane(THREE,54,26,'#1e9be0');reservoir.position.set(0,9.5,-17);scene.add(reservoir);
    const river=waterPlane(THREE,18,30,'#35b6ee');river.position.set(0,.25,20);scene.add(river);
    const [power,trans,intake]=await Promise.all([
      cc0(THREE,'07_powerhouse',15,15,0,10,-.35),cc0(THREE,'08_transformer',7,25,0,4,.3),cc0(THREE,'05_intake',13,-17,0,-9,.25)
    ]);
    scene.add(power,trans,intake);
    return(_t,p)=>{reservoir.position.y=8.6+ease(p)*1.4;cameraMove(camera,THREE,[30,22,42],[22,16,34],[0,7,0],p);};
  }
  if(kind==='river'){
    const river=waterPlane(THREE,20,64,'#1e9be0');river.position.set(0,.3,0);scene.add(river);
    const coffer=new THREE.Group();
    for(let i=-4;i<=4;i++)coffer.add(box(THREE,4.2,3.4,3,'#ff8c42',i*4.1,1.7,-4));
    scene.add(coffer);
    const dry=box(THREE,34,.35,20,'#e6c98f',0,.18,10);scene.add(dry);
    const dozer=buildBulldozer(THREE,factory).group;dozer.position.set(-9,0,13);dozer.rotation.y=.5;scene.add(dozer);
    return(_t,p)=>{river.scale.x=1-ease(p)*.45;coffer.position.y=-1.8+ease(p)*1.8;cameraMove(camera,THREE,[-28,20,38],[-20,15,31],[0,3,2],p);};
  }
  if(kind==='foundation'){
    const pit=box(THREE,38,.4,24,'#c9a86a',0,.2,0);scene.add(pit);
    for(let i=0;i<7;i++)scene.add(box(THREE,4.6,1.2,5,i%2?'#9fb0ba':'#c7d0d8',-15+i*5,.8,6));
    const excavator=buildExcavator20t(THREE,factory).group;
    excavator.position.set(-7,0,-4);excavator.rotation.y=-.45;scene.add(excavator);
    const upper=excavator.getObjectByName('upper_structure');
    const boom=excavator.getObjectByName('boom');
    return(_t,p)=>{if(upper)upper.rotation.y=-.35+ease(p)*.7;if(boom)boom.rotation.z=Math.sin(p*Math.PI)*.09;cameraMove(camera,THREE,[24,17,34],[17,13,27],[0,4,0],p);};
  }
  if(kind==='rise'){
    const dam=damWall(THREE,15,37);scene.add(dam);
    const reservoir=waterPlane(THREE,52,24,'#1e9be0');reservoir.position.set(0,2,-16);scene.add(reservoir);
    const crane=new THREE.Group();
    crane.add(box(THREE,1,24,1,'#f2c14e',-20,12,4));
    crane.add(box(THREE,30,1,1,'#f2c14e',-7,23.5,4));
    const cable=cyl(THREE,.07,10,'#334155',4,18,4,8);crane.add(cable);
    const bucket=box(THREE,3.4,2.6,3.4,'#ff8c42',4,12.5,4);crane.add(bucket);
    scene.add(crane);
    return(_t,p)=>{
      dam.userData.layers.forEach((layer,i)=>{const local=clamp01(p*1.25-i*.12);layer.scale.y=Math.max(.02,ease(local));layer.position.y=-(1-ease(local))*1.2;});
      reservoir.position.y=2+ease(p)*7.5;bucket.position.y=17-ease(p)*5;cable.scale.y=1+ease(p)*.5;
      cameraMove(camera,THREE,[-32,24,42],[-23,18,34],[0,8,0],p);
    };
  }
  if(kind==='turbine'){
    const [intake,penstock,power]=await Promise.all([
      cc0(THREE,'05_intake',15,-18,0,-8,.25),cc0(THREE,'06_penstock',17,0,4,0,Math.PI/2),cc0(THREE,'07_powerhouse',16,17,0,7,-.35)
    ]);
    scene.add(intake,penstock,power);
    const reservoir=waterPlane(THREE,44,22,'#1e9be0');reservoir.position.set(-8,8,-18);scene.add(reservoir);
    const rotor=new THREE.Group();
    const ring=new THREE.Mesh(new THREE.TorusGeometry(3.2,.45,12,32),mat(THREE,'#f2c14e',.5));rotor.add(ring);
    for(let i=0;i<6;i++){const blade=box(THREE,.7,2.7,.35,'#2bb3a3',0,1.45,0);const holder=new THREE.Group();holder.rotation.z=i*Math.PI/3;holder.add(blade);rotor.add(holder);}
    rotor.position.set(8,5,13);scene.add(rotor);
    const flow=waterPlane(THREE,20,5,'#7dd3fc',.75);flow.position.set(0,3.2,8);scene.add(flow);
    return(_t,p)=>{rotor.rotation.z=p*Math.PI*8;flow.material.opacity=.35+ease(p)*.5;cameraMove(camera,THREE,[28,18,40],[20,14,32],[0,6,0],p);};
  }
  // finale spillway
  const dam=damWall(THREE,14,36);scene.add(dam);
  const reservoir=waterPlane(THREE,54,26,'#1e9be0');reservoir.position.set(0,10.2,-17);scene.add(reservoir);
  const spill=waterPlane(THREE,13,30,'#a5e3ff',.82);spill.position.set(0,4.8,17);spill.rotation.x=-Math.PI/2.7;scene.add(spill);
  const river=waterPlane(THREE,20,30,'#35b6ee');river.position.set(0,.3,24);scene.add(river);
  const [power,trans]=await Promise.all([cc0(THREE,'07_powerhouse',15,16,0,10,-.35),cc0(THREE,'08_transformer',7,26,0,3,.3)]);
  scene.add(power,trans);
  const lamps=[];
  for(let i=0;i<6;i++){const lamp=new THREE.Mesh(new THREE.SphereGeometry(.55,16,12),new THREE.MeshStandardMaterial({color:'#ffe66d',emissive:'#ffcc33',emissiveIntensity:0}));lamp.position.set(-15+i*6,15,3);scene.add(lamp);lamps.push(lamp);}
  return(_t,p)=>{spill.scale.y=.35+ease(p)*.85;spill.material.opacity=.35+ease(p)*.55;lamps.forEach((l,i)=>l.material.emissiveIntensity=clamp01(p*1.4-i*.08)*2.2);cameraMove(camera,THREE,[34,25,46],[24,18,36],[0,8,2],p);};
}

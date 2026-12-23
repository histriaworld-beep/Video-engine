import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { loadCc0Asset } from '/premium-library/assets/cc0/loader.js';
import { frameObject } from '/premium-library/core/premiumCamera.js';
import { ThreeMaterialFactory } from '/premium-library/core/materialManager/threeMaterialFactory.js';
import { buildExcavator20t } from '/premium-library/assets/construction/excavator_20t.js';
import { buildBulldozer } from '/premium-library/assets/construction/bulldozer.js';

const ease=x=>x<.5?4*x*x*x:1-Math.pow(-2*x+2,3)/2;
const clamp01=x=>Math.max(0,Math.min(1,x));
let catalogPromise=null;
async function cc0(THREE,id,desired,x=0,y=0,z=0,rotY=0){
  catalogPromise ||= fetch('/premium-library/assets/cc0/catalog.json').then(r=>r.json());
  const catalog=await catalogPromise;
  const entry=catalog.assets.find(a=>a.id===id);
  const obj=await loadCc0Asset(THREE,GLTFLoader,catalog,id,'/premium-library/assets/cc0/');
  obj.scale.multiplyScalar(desired/(entry.targetMaxDimension||desired));
  obj.position.set(x,y,z);obj.rotation.y=rotY;
  obj.traverse(n=>{if(n.isMesh){n.castShadow=true;n.receiveShadow=true;}});
  return obj;
}
const mat=(THREE,color,roughness=.92)=>new THREE.MeshStandardMaterial({color,roughness});
function box(THREE,w,h,d,color,x=0,y=0,z=0,rotY=0){
  const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),mat(THREE,color));
  m.position.set(x,y,z);m.rotation.y=rotY;m.castShadow=true;m.receiveShadow=true;return m;
}
function cyl(THREE,r,h,color,x=0,y=0,z=0,seg=20){
  const m=new THREE.Mesh(new THREE.CylinderGeometry(r,r,h,seg),mat(THREE,color));
  m.position.set(x,y,z);m.castShadow=true;m.receiveShadow=true;return m;
}
function environment(scene,THREE){
  scene.background=new THREE.Color('#aee3ff');
  scene.fog=new THREE.Fog('#aee3ff',120,300);
  scene.add(new THREE.HemisphereLight(0xffffff,0x7a5c3e,2.7));
  const sun=new THREE.DirectionalLight(0xffffff,3.5);
  sun.position.set(28,42,26);sun.castShadow=true;sun.shadow.mapSize.set(1024,1024);
  sun.shadow.camera.left=-55;sun.shadow.camera.right=55;sun.shadow.camera.top=55;sun.shadow.camera.bottom=-55;
  scene.add(sun);
  const ground=new THREE.Mesh(new THREE.CircleGeometry(72,64),mat(THREE,'#6fbf5e',1));
  ground.rotation.x=-Math.PI/2;ground.position.y=-.1;ground.receiveShadow=true;scene.add(ground);
  // Lembah: tebing kiri-kanan membingkai bendungan, bukan bukit kerucut acak.
  for(const side of [-1,1]){
    for(let i=0;i<4;i++){
      const cliff=new THREE.Mesh(new THREE.ConeGeometry(15-i*1.6,24-i*2.4,7),mat(THREE,i%2?'#4da85e':'#5fb96b',1));
      cliff.scale.set(1,.78,1.25);
      cliff.position.set(side*(34+i*7),6.5,-8-i*13);
      cliff.castShadow=true;scene.add(cliff);
    }
  }
  const cloudMat=mat(THREE,'#ffffff',1);
  for(const [x,y,z,s] of [[-30,34,-52,1],[24,38,-58,1.25],[0,44,-70,1.5]]){
    const cloud=new THREE.Group();
    for(const [ox,oy,r] of [[-3.4,0,3.2],[0,.9,4.4],[3.6,0,3.4]]){
      const puff=new THREE.Mesh(new THREE.SphereGeometry(r,20,14),cloudMat);
      puff.position.set(ox,oy,0);puff.scale.y=.52;cloud.add(puff);
    }
    cloud.position.set(x,y,z);cloud.scale.setScalar(s);scene.add(cloud);
  }
}
function water(THREE,w,d,color='#1597dc',opacity=.92){
  const m=new THREE.Mesh(new THREE.PlaneGeometry(w,d,20,10),
    new THREE.MeshStandardMaterial({color,transparent:true,opacity,roughness:.22,metalness:.05}));
  m.rotation.x=-Math.PI/2;m.receiveShadow=true;return m;
}
// Bendungan gravitasi melengkung: badan berundak, penopang, gerbang spillway, jalan crest, lampu.
function damHero(THREE,{height=17,width=38,built=1,spill=false}={}){
  const g=new THREE.Group();
  const rows=7;
  for(let r=0;r<rows;r++){
    const local=clamp01(built*rows-r);
    if(local<=0)continue;
    const y=(r+.5)*(height/rows);
    const depth=6.4-r*.55;
    for(let i=-4;i<=4;i++){
      const a=i*.115;
      const seg=box(THREE,width/8.6,(height/rows)*local+.06,depth,
        r%2?'#7e9db3':'#93b2c6',Math.sin(a)*width*.54,y*local,Math.cos(a)*3.4-3.4,-a);
      g.add(seg);
    }
  }
  for(let i=-3;i<=3;i++){
    const b=box(THREE,1.7,height*.78*built,2.6,'#5d7d94',i*width/7.4,height*.39*built,3.6);
    g.add(b);
  }
  if(built>=1){
    g.add(box(THREE,width+2,.8,6.8,'#f2c14e',0,height+.4,0));           // jalan crest
    g.add(box(THREE,width+2,.35,1.1,'#334155',0,height+.95,3.1));      // pagar crest
    for(let i=-2;i<=2;i++){                                             // pilar gerbang
      g.add(box(THREE,1.5,3.6,1.5,'#5d7d94',i*6.4,height+2.2,-.6));
      g.add(box(THREE,5.2,2.6,.5,'#2bb3a3',i*6.4,height+1.5,-1.5));
    }
    for(let i=0;i<7;i++){
      const lamp=new THREE.Mesh(new THREE.SphereGeometry(.5,14,10),
        new THREE.MeshStandardMaterial({color:'#ffe66d',emissive:'#ffcc33',emissiveIntensity:spill?2.4:.7}));
      lamp.position.set(-width/2+3+i*(width-6)/6,height+1.35,3.1);g.add(lamp);
    }
  }
  return g;
}
async function dressing(scene,THREE){
  const [t1,t2,rock,props]=await Promise.all([
    cc0(THREE,'09_pohon',7,-27,0,10),cc0(THREE,'09_pohon',6,28,0,8,.7),
    cc0(THREE,'10_batu',4.5,-23,0,17,.4),cc0(THREE,'11_props',5,22,0,18,-.4)]);
  scene.add(t1,t2,rock,props);
}
function frame(THREE,camera,hero,shot='wide',direction=[.62,.34,1]){
  hero.updateWorldMatrix(true,true);
  return frameObject(THREE,camera,hero,{shot,direction,aspect:9/16});
}

export async function buildDamShot(kind,{scene,camera,THREE}){
  environment(scene,THREE);
  await dressing(scene,THREE);
  const factory=new ThreeMaterialFactory(THREE);
  const hero=new THREE.Group();scene.add(hero);

  if(kind==='hook'){
    hero.add(damHero(THREE,{}));
    const reservoir=water(THREE,58,30);reservoir.position.set(0,13.6,-19);hero.add(reservoir);
    const river=water(THREE,17,34,'#2db3ec');river.position.set(0,.25,23);hero.add(river);
    const power=await cc0(THREE,'07_powerhouse',9,24,0,12,-.4);hero.add(power);
    frame(THREE,camera,hero,'wide',[.58,.3,1]);
    return(_t,p)=>{reservoir.position.y=12.4+ease(p)*1.5;frame(THREE,camera,hero,'wide',[.58-ease(p)*.1,.3,1]);};
  }
  if(kind==='river'){
    const river=water(THREE,19,66);river.position.set(0,.3,-6);hero.add(river);
    for(let i=-4;i<=4;i++)hero.add(box(THREE,4.4,4,3.4,'#ff8c42',i*4.3,2,2));
    hero.add(box(THREE,36,.4,22,'#e8cd92',0,.2,15));
    const dozer=buildBulldozer(THREE,factory).group;
    dozer.position.set(-3,0,14);dozer.rotation.y=.55;dozer.scale.setScalar(2.1);hero.add(dozer);
    frame(THREE,camera,hero,'medium',[-.55,.32,1]);
    return(_t,p)=>{dozer.position.x=-6+ease(p)*6;river.scale.x=1-ease(p)*.4;frame(THREE,camera,hero,'medium',[-.55+ease(p)*.12,.32,1]);};
  }
  if(kind==='foundation'){
    hero.add(box(THREE,40,.45,26,'#d9ba7d',0,.22,2));
    for(let i=0;i<7;i++)hero.add(box(THREE,4.8,1.5,5.4,i%2?'#7e9db3':'#a9c2d4',-15+i*5,.95,9));
    const excavator=buildExcavator20t(THREE,factory).group;
    excavator.position.set(-4,0,-3);excavator.rotation.y=-.5;excavator.scale.setScalar(2.2);hero.add(excavator);
    const upper=excavator.getObjectByName('upper_structure');
    const boom=excavator.getObjectByName('boom');
    frame(THREE,camera,hero,'medium',[.55,.3,1]);
    return(_t,p)=>{if(upper)upper.rotation.y=-.4+ease(p)*.8;if(boom)boom.rotation.z=Math.sin(p*Math.PI)*.09;frame(THREE,camera,hero,'medium',[.55-ease(p)*.1,.3,1]);};
  }
  if(kind==='rise'){
    const damHolder=new THREE.Group();hero.add(damHolder);
    const reservoir=water(THREE,56,28);reservoir.position.set(0,3,-18);hero.add(reservoir);
    const crane=new THREE.Group();
    crane.add(box(THREE,1.6,30,1.6,'#f2c14e',-21,15,7));
    crane.add(box(THREE,5,1.4,5,'#334155',-21,.7,7));
    crane.add(box(THREE,40,1.4,1.4,'#f2c14e',-3,29.5,7));
    const cable=cyl(THREE,.1,10,'#334155',7,24,7,8);crane.add(cable);
    const bucket=box(THREE,4,3,4,'#ff8c42',7,18,7);crane.add(bucket);
    hero.add(crane);
    const renderDam=built=>{damHolder.clear();damHolder.add(damHero(THREE,{built}));};
    renderDam(.72);
    frame(THREE,camera,hero,'wide',[-.5,.3,1]);
    return(_t,p)=>{renderDam(.45+ease(p)*.55);reservoir.position.y=3+ease(p)*9;bucket.position.y=22-ease(p)*6;frame(THREE,camera,hero,'wide',[-.5+ease(p)*.1,.3,1]);};
  }
  if(kind==='turbine'){
    const [intake,penstock,power]=await Promise.all([
      cc0(THREE,'05_intake',13,-19,0,-8,.25),
      cc0(THREE,'06_penstock',13,-3,6,-2,Math.PI/2),
      cc0(THREE,'07_powerhouse',11,20,0,10,-.4)]);
    hero.add(intake,penstock,power);
    const reservoir=water(THREE,46,24);reservoir.position.set(-10,10,-20);hero.add(reservoir);
    const rotor=new THREE.Group();
    rotor.add(new THREE.Mesh(new THREE.TorusGeometry(3.4,.5,12,36),mat(THREE,'#f2c14e',.5)));
    for(let i=0;i<6;i++){
      const holder=new THREE.Group();holder.rotation.z=i*Math.PI/3;
      holder.add(box(THREE,.8,2.9,.4,'#2bb3a3',0,1.55,0));rotor.add(holder);
    }
    rotor.position.set(9,5,15);hero.add(rotor);
    frame(THREE,camera,hero,'wide',[.5,.3,1]);
    return(_t,p)=>{rotor.rotation.z=p*Math.PI*8;frame(THREE,camera,hero,'wide',[.5-ease(p)*.08,.3,1]);};
  }
  hero.add(damHero(THREE,{spill:true}));
  const reservoir=water(THREE,58,30);reservoir.position.set(0,14.2,-19);hero.add(reservoir);
  const spill=water(THREE,11,30,'#bdeaff',.85);
  spill.position.set(0,6,16);spill.rotation.x=-Math.PI/2.65;hero.add(spill);
  const river=water(THREE,19,32,'#2db3ec');river.position.set(0,.25,25);hero.add(river);
  const power=await cc0(THREE,'07_powerhouse',9,24,0,12,-.4);hero.add(power);
  frame(THREE,camera,hero,'wide',[.58,.3,1]);
  return(_t,p)=>{spill.scale.y=.4+ease(p)*.8;spill.material.opacity=.4+ease(p)*.5;frame(THREE,camera,hero,'wide',[.58-ease(p)*.1,.3,1]);};
}

import { buildBendunganWorld, addCleanEdges, easeInOutQuint, easeOutBack } from './bendungan_world.js';
import { ThreeMaterialFactory } from '/premium-library/core/materialManager/threeMaterialFactory.js';
import { buildDumpTruck } from '/premium-library/assets/construction/dump_truck.js';

export async function buildShot({ scene, camera, THREE, createToonGradient, mode }) {
  const world = buildBendunganWorld({ scene, THREE, createToonGradient, mode });
  world.host.userData.setMood('worried');

  // Posisikan karakter host di bibir tebing kanan agar wajah & helm terlihat jelas
  world.host.position.set(4.9, 8.16, -7.6);
  world.host.scale.setScalar(0.62);

  // Bendungan lengkung solid tebal melintang tepat di celah lembah (-7.8 s/d +7.8)
  const damGroup = new THREE.Group();
  const segCount = 9;
  const wallMat = world.concreteMat.clone();
  for (let i = 0; i < segCount; i++) {
    const t = i / (segCount - 1);
    const angle = (t - 0.5) * 1.15; // melengkung melawan arus (-Z)
    const x = Math.sin(angle) * 14.8;
    const z = -9.5 + (Math.cos(angle) - 1.0) * 10.5;
    const seg = new THREE.Mesh(new THREE.BoxGeometry(2.75, 8.4, 2.2), wallMat);
    seg.position.set(x, 3.6, z);
    seg.rotation.y = angle;
    damGroup.add(seg);
  }

  // Penopang buttress + garis lift beton horizontal (dinding tidak polos/petak)
  const buttressMat = new THREE.MeshToonMaterial({ color: 0xa9b4be, gradientMap: world.grad });
  for (let i = 1; i < segCount - 1; i += 2) {
    const t = i / (segCount - 1);
    const angle = (t - 0.5) * 1.15;
    const bx = Math.sin(angle) * 14.8;
    const bz = -9.5 + (Math.cos(angle) - 1.0) * 10.5;
    const buttress = new THREE.Mesh(new THREE.BoxGeometry(0.85, 7.6, 1.5), buttressMat);
    buttress.position.set(bx, 3.2, bz + 1.55);
    buttress.rotation.y = angle;
    damGroup.add(buttress);
  }
  // Jalan crest mengikuti lengkung bendungan: aspal mulus satu jalur,
  // garis tepi kuning + marka putus-putus putih, tanpa petak-petak.
  const asphaltMat = new THREE.MeshToonMaterial({ color: 0x3d4450, gradientMap: world.grad });
  const edgeMat = new THREE.MeshBasicMaterial({ color: 0xf4b400 });
  const dashMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const railMat = new THREE.MeshToonMaterial({ color: 0x9fb4c4, gradientMap: world.grad });
  for (let i = 0; i < segCount; i++) {
    const t = i / (segCount - 1);
    const angle = (t - 0.5) * 1.15;
    const x = Math.sin(angle) * 14.8;
    const z = -9.5 + (Math.cos(angle) - 1.0) * 10.5;
    const slab = new THREE.Mesh(new THREE.BoxGeometry(2.42, 0.42, 3.1), asphaltMat);
    slab.position.set(x, 7.95, z);
    slab.rotation.y = angle;
    damGroup.add(slab);
    for (const off of [-1.32, 1.32]) {
      const line = new THREE.Mesh(new THREE.BoxGeometry(2.42, 0.08, 0.18), edgeMat);
      line.position.set(x + Math.sin(angle) * off, 8.2, z + Math.cos(angle) * off);
      line.rotation.y = angle;
      damGroup.add(line);
      const rail = new THREE.Mesh(new THREE.BoxGeometry(2.42, 0.14, 0.14), railMat);
      rail.position.set(x + Math.sin(angle) * (off * 1.08), 8.78, z + Math.cos(angle) * (off * 1.08));
      rail.rotation.y = angle;
      damGroup.add(rail);
    }
    if (i % 2 === 0) {
      const dash = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.08, 0.22), dashMat);
      dash.position.set(x, 8.2, z);
      dash.rotation.y = angle;
      damGroup.add(dash);
    }
  }

  // Garis retak zig-zag menempel langsung di permukaan depan dinding bendungan
  const crackGroup = new THREE.Group();
  const crackCore = new THREE.MeshBasicMaterial({ color: 0x1a0505 });
  const crackGlow = new THREE.MeshBasicMaterial({ color: 0xff2d20, transparent: true, opacity: 0.92 });
  const seepMat = new THREE.MeshBasicMaterial({ color: 0x7dd3fc, transparent: true, opacity: 0.85 });
  // Retakan utama bercabang: inti hitam gelap + tepi merah menyala
  const branches = [
    [[0.0,7.9],[0.28,7.0],[-0.05,6.1],[0.34,5.2],[0.02,4.3],[0.30,3.4],[-0.02,2.5],[0.18,1.5],[0.0,0.6]],
    [[0.28,7.0],[0.85,6.55],[1.25,6.75]],
    [[-0.05,6.1],[-0.70,5.75],[-1.15,5.95]],
    [[0.34,5.2],[0.95,4.85],[1.45,5.05]],
    [[0.02,4.3],[-0.62,3.95],[-1.05,4.15]],
    [[0.30,3.4],[0.88,3.05],[1.30,3.25]],
    [[-0.02,2.5],[-0.58,2.15],[-0.95,2.35]],
  ];
  function crackSegment(a,b,w,mat,z){
    const dx=b[0]-a[0], dy=b[1]-a[1];
    const len=Math.hypot(dx,dy);
    const m=new THREE.Mesh(new THREE.BoxGeometry(w,len+0.12,0.1),mat);
    m.position.set((a[0]+b[0])/2,(a[1]+b[1])/2,z);
    m.rotation.z=Math.atan2(dy,dx)-Math.PI/2;
    crackGroup.add(m);
  }
  for (const br of branches) {
    for (let i=0;i<br.length-1;i++) {
      crackSegment(br[i],br[i+1],0.34,crackGlow,-8.30);
      crackSegment(br[i],br[i+1],0.17,crackCore,-8.24);
    }
  }
  // Rembesan air dari retakan + puing beton jatuh di kaki bendungan
  for (const [x,y] of [[0.3,5.0],[-0.1,3.9],[0.25,2.8]]) {
    const drop=new THREE.Mesh(new THREE.SphereGeometry(0.13,10,8),seepMat);
    drop.scale.y=1.9; drop.position.set(x,y,-8.18); crackGroup.add(drop);
  }
  const debrisMat=new THREE.MeshToonMaterial({color:0x9aa3ad});
  for (const [x,z,r] of [[-0.7,-7.7,0.34],[0.15,-7.45,0.26],[0.85,-7.8,0.4],[1.5,-7.55,0.24]]) {
    const d=new THREE.Mesh(new THREE.DodecahedronGeometry(r,0),debrisMat);
    d.position.set(x,r*0.55,z); d.rotation.set(x*2,z,r*3); crackGroup.add(d);
  }
  crackGroup.visible = false;
  damGroup.add(crackGroup);

  // Dump truck aset premium asli melintas jalan crest
  const truck = buildDumpTruck(THREE, new ThreeMaterialFactory(THREE));
  const truckRoot = truck.root || truck.group || truck;
  truckRoot.scale.setScalar(0.88);
  truckRoot.position.set(-3.4, 8.18, -8.9);
  truckRoot.rotation.y = Math.PI / 2 - 0.12;
  damGroup.add(truckRoot);

  scene.add(damGroup);

  return (tSec, progress) => {
    world.updateAmbient(tSec);

    // Pop-in bendungan di 2 detik pertama
    const pop = Math.min(1, progress * 2.8);
    damGroup.scale.y = Math.max(0.08, easeOutBack(pop));

    // Momen bahaya saat kata "jebol!" (~5.0s+)
    const danger = tSec >= 5.0;
    crackGroup.visible = danger;
    const shake = danger ? Math.sin(tSec * 52) * 0.22 * Math.max(0, 1 - (tSec - 5.0) * 0.5) : 0;
    wallMat.color.setHex(danger && Math.floor(tSec * 12) % 2 === 0 ? 0xffb3ad : 0xffffff);

    // Kamera di koridor tengah lembah (bebas halangan tebing!)
    const e = easeInOutQuint(progress);
    // Upgrade: 4 sub-shot dalam scene asli (satu ide per potongan)
    if (tSec < 2.2) { camera.position.set(7.5, 9.6, -1.5); camera.lookAt(4.9, 8.7, -7.6); }
    else if (tSec < 4.6) { camera.position.set(-8, 10.5, 16); camera.lookAt(0, 4, -9); }
    else if (tSec < 6.0) { camera.position.set(2.5 + shake, 7.5, 8); camera.lookAt(0, 4.2, -8.6); }
    else { camera.position.set(10, 12, 20); camera.lookAt(0, 3.8, -9); }
    world.host.lookAt(camera.position.x, world.host.position.y, camera.position.z);
  };
}
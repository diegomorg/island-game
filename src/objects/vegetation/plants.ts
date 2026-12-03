import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import type { ShadowGenerator } from '@babylonjs/core/Lights/Shadows/shadowGenerator';
import '@babylonjs/core/Meshes/instancedMesh';
import { islandHeight } from '../terrain/shape';
import type { Scene } from '@babylonjs/core/scene';
import { facetedMesh } from '../../shared/mesh';
import { seededRandom } from '../../shared/random';

export function createPlantGeometry(scene: Scene) {
  const random = seededRandom(183);
  const material = new StandardMaterial('plant-vertex-colors', scene);
  material.diffuseColor = Color3.White();
  material.specularColor = Color3.Black();
  material.backFaceCulling = false;
  material.twoSidedLighting = true;

  const trunkPoints: number[] = [];
  const trunkFaces: number[] = [];
  // Overlapping flared segments form the sculpted trunk in the reference.
  for (let segment = 0; segment < 11; segment++) {
    const start = trunkPoints.length / 3;
    for (let ring = 0; ring < 2; ring++) {
      const t = Math.min(1, (segment + ring * 1.12) / 11);
      const radius = (ring === 0 ? 0.15 : 0.255) * (1 - t * 0.35);
      for (let side = 0; side < 7; side++) {
        const angle = side / 7 * Math.PI * 2;
        trunkPoints.push(0.42 * t * t + Math.cos(angle) * radius,
          t * 3.8 + (ring === 1 ? Math.cos(angle) * 0.055 : 0),
          0.12 * t * t + Math.sin(angle) * radius);
      }
    }
    for (let side = 0; side < 7; side++) {
      const a = start + side;
      const b = start + (side + 1) % 7;
      trunkFaces.push(a, b, b + 7, a, b + 7, a + 7);
    }
  }
  const trunk = facetedMesh('segmented-plant-trunk', trunkPoints, trunkFaces, scene, (_x, y) => {
    const band = (y / 3.8 * 11) % 1;
    return Color3.FromHexString(band > 0.75 ? '#a08c60' : '#3e7053');
  });
  trunk.material = material;
  trunk.isVisible = false;

  const points: number[] = [];
  const faces: number[] = [];
  for (let leaf = 0; leaf < 8; leaf++) {
    const angle = leaf / 8 * Math.PI * 2 + (random() - 0.5) * 0.2;
    const length = 1.8 + random() * 0.7;
    const lift = [0.2, 1.5, 2.3, 0.6, 1.8, 0.3, 2.6, 0.8][leaf];
    const base = points.length / 3;
    for (let step = 0; step <= 5; step++) {
      const t = step / 5;
      const width = 0.60 * Math.pow(Math.max(0, Math.sin(Math.PI * t)), 0.75);
      const reach = length * t * (lift > 2 ? 0.65 : 1);
      for (const side of [-1, 0, 1]) {
        const lateral = width * side;
        points.push(Math.cos(angle) * reach - Math.sin(angle) * lateral,
          lift * t - 0.65 * t * t - Math.abs(side) * width * 0.3,
          Math.sin(angle) * reach + Math.cos(angle) * lateral);
      }
      if (step < 5) {
        const a = base + step * 3;
        faces.push(a, a + 3, a + 1, a + 1, a + 3, a + 4,
          a + 1, a + 4, a + 2, a + 2, a + 4, a + 5);
      }
    }
  }
  const crown = facetedMesh('broad-tropical-leaves', points, faces, scene, (x, y, z) => {
    const tint = Math.min(1, Math.max(0, 0.4 + y * 0.18 + Math.sin(x + z) * 0.12));
    return Color3.Lerp(Color3.FromHexString('#27835c'), Color3.FromHexString('#8bc975'), tint);
  });
  crown.material = material;
  crown.isVisible = false;
  return { trunk, crown };
}

export function createVegetation(scene: Scene, shadows: ShadowGenerator, random: () => number) {
  const {trunk,crown}=createPlantGeometry(scene);
  const palms=[[-8,3,1.2],[-6,5,1.4],[-4,4,1.05],[-2,6,1.25],[1,5,1.35],[3,6,0.95],[5,4,1.25],[7,3,1.1],[-9,0,0.95],[-7,-2,1.05],[-5,1,1.2],[-3,2,1],[0,3,1.15],[3,1,1.25],[6,-1,1],[9,-2,0.85],[-10,-4,0.8],[8,-5,0.95]];
  const crowns=palms.map(([x,z,scale],i)=>{
    const rotation=random()*Math.PI*2;
    const stem=trunk.createInstance(`palm-trunk-${i}`); stem.scaling.setAll(scale); stem.position.set(x,islandHeight(x,z)-0.05,z); stem.rotation.y=rotation; shadows.addShadowCaster(stem);
    const leaves=crown.createInstance(`palm-crown-${i}`); leaves.scaling.setAll(scale);
    leaves.position.set(x+(0.42*Math.cos(rotation)+0.12*Math.sin(rotation))*scale,stem.position.y+3.8*scale,z+(-0.42*Math.sin(rotation)+0.12*Math.cos(rotation))*scale);
    leaves.rotation.y=rotation; shadows.addShadowCaster(leaves); return leaves;
  });
  for(let i=0;i<100;i++) {
    const x=(random()-0.5)*23,z=random()*10-1,y=islandHeight(x,z); if(y<0.3)continue;
    const shrub=crown.createInstance(`shrub-${i}`),size=0.25+random()*0.45;
    shrub.scaling.set(size*1.3,size*0.65,size); shrub.position.set(x,y,z); shrub.rotation.y=random()*Math.PI; shadows.addShadowCaster(shrub);
  }
  return(time:number)=>crowns.forEach((leaves,i)=>{leaves.rotation.z=Math.sin(time*0.8+i)*0.025;leaves.rotation.x=Math.cos(time*0.65+i*2)*0.02;});
}

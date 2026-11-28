import { useEffect, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { isWebGLAvailable } from '../lib/webgl';
import { buildInsertGeometry, cornerAnglesFor } from '../lib/insertGeometry';

// dimensions に加えて頂角情報（角数・第1頂角）を受け取り、3/4/6角形と円形（R）を 3D に反映する
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function box(dimensions: any, apexAngle: any) {
  const canvas = document.querySelector<HTMLCanvasElement>("#webgl");
  if (!canvas) return;
  const width = window.innerWidth / 1.2
  const height = window.innerHeight / 2
  const sizes = { width, height }
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x0b0e13);
  const camera = new THREE.PerspectiveCamera(45, sizes.width / sizes.height, 0.1, 1000);
  const renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));

  //寸法・形状パラメータ
  const APEX: number = apexAngle?.value ? +apexAngle.value : +dimensions.shape;
  const APEX2: number = apexAngle?.value2 ? +apexAngle.value2 : APEX;
  const REF = +dimensions.reliefAngle!;
  const RS = +dimensions.rSize;
  const TK = +dimensions.thickness!;
  const IC = +dimensions.inscribedcircle! / 2;
  const CORNER: number = apexAngle?.corner ? +apexAngle.corner : 4;

  // スローアウェイチップ（超硬インサート）の質感:
  // ワイヤーフレームではなく、銀灰色の金属ソリッドで表示する。
  // 金属は環境の映り込みがないと黒く沈むため、RoomEnvironment を環境マップとして使う。
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envTexture = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = envTexture;
  const chipMaterial = new THREE.MeshStandardMaterial({
    color: 0xc9ccd2,
    metalness: 0.9,
    roughness: 0.32,
    flatShading: true,
  });
  const group = new THREE.Group();
  const disposables: { dispose: () => void }[] = [chipMaterial, envTexture, pmrem];

  let outerRadius = IC * 2;
  if (CORNER === 0) {
    // 円形（R形状）: 内接円を半径とし、上面が逃げ角の分だけ小さい円柱で表示する
    const shrink = TK * Math.tan((Math.PI / 180) * REF);
    const cylinderGeometry = new THREE.CylinderGeometry(Math.max(IC - shrink, 0.1), IC, TK, 64);
    disposables.push(cylinderGeometry);
    group.add(new THREE.Mesh(cylinderGeometry, chipMaterial));
    outerRadius = IC;
  } else {
    // 多角形: 内接円に接する辺とコーナーR円弧からなる実形状（insertGeometry）を表示する
    let angles = cornerAnglesFor(CORNER, APEX, APEX2);
    if (angles.length === 0) angles = [90, 90, 90, 90];
    const data = buildInsertGeometry({
      cornerAnglesDeg: angles,
      inscribedRadius: IC,
      cornerRadius: RS,
      thickness: TK,
      reliefAngleDeg: REF,
    });
    const bufferGeometry = new THREE.BufferGeometry();
    bufferGeometry.setAttribute('position', new THREE.Float32BufferAttribute(data.positions, 3));
    bufferGeometry.setAttribute('normal', new THREE.Float32BufferAttribute(data.normals, 3));
    disposables.push(bufferGeometry);
    group.add(new THREE.Mesh(bufferGeometry, chipMaterial));
    outerRadius = data.maxRadius;
  }

  //光源（金属の質感を出すため、複数方向から当てる）
  const hemiLight = new THREE.HemisphereLight(0xffffff, 0x30303a, 0.85);
  const keyLight = new THREE.DirectionalLight(0xffffff, 1.8);
  keyLight.position.set(30, 50, 40);
  const fillLight = new THREE.DirectionalLight(0xaac4ff, 0.6);
  fillLight.position.set(-40, -10, -30);
  scene.add(hemiLight, keyLight, fillLight);

  renderer.setSize(sizes.width, sizes.height);
  camera.position.set(outerRadius * 0.9, outerRadius * 1.5, outerRadius * 3.1);

  scene.add(group);

  // OrbitControls: ドラッグ回転・ホイール拡大縮小・自動回転
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.autoRotate = true;
  controls.autoRotateSpeed = 1.2;
  controls.target.set(0, 0, 0);

  const clock = new THREE.Clock();
  let rafId = 0;
  const animate = () => {
    clock.getDelta();
    controls.update();
    renderer.render(scene, camera);
    rafId = window.requestAnimationFrame(animate);
  };
  animate();

  // クリーンアップ：アニメーションループを止め、GPUリソースを解放する（WebGLリーク対策）
  // 注意: forceContextLoss() は呼ばない。このキャンバスは effect の再実行時に再利用されるが、
  // コンテキストを強制喪失させると次の WebGLRenderer 生成が
  // "Cannot read properties of null (reading 'precision')" で失敗し、
  // useEffect 内の例外でアプリ全体が真っ白になるため。
  return () => {
    window.cancelAnimationFrame(rafId);
    controls.dispose();
    disposables.forEach((d) => d.dispose());
    renderer.dispose();
  };
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function WebGL({ dimensions, apexAngle }: any) {
  // WebGL の初期化に失敗しても計算フォーム全体を巻き込まないよう、
  // 失敗をこのコンポーネント内で隔離し、3D領域だけフォールバック表示にする
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (failed) return;
    if (!isWebGLAvailable()) {
      setFailed(true);
      return;
    }
    try {
      return box(dimensions, apexAngle);
    } catch (e) {
      console.error('3Dプレビューの初期化に失敗しました:', e);
      setFailed(true);
    }
  }, [dimensions, apexAngle, failed])

  if (failed) {
    return (
      <div>
        <p className="px-3 py-2 text-xs text-gray-500 dark:text-gray-300">3Dプレビューを表示できません（この端末・ブラウザでは WebGL が利用できないか、初期化に失敗しました）。計算は通常どおり利用できます。</p>
      </div>
    )
  }
  return (
    <div>
      <canvas id='webgl' className='w-full h-full'></canvas>
      <p className="px-3 py-1 text-xs text-gray-500 dark:text-gray-300">形状プレビュー（{apexAngle?.corner ? `${apexAngle.corner}角形` : "4角形"}・内接円 {dimensions.inscribedcircle}mm・R {dimensions.rSize}mm を反映）: ドラッグで回転、スクロールで拡大縮小できます。</p>
    </div>
  )
}

export default WebGL;

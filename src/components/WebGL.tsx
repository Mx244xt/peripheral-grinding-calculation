import { useEffect, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { isWebGLAvailable } from '../lib/webgl';

// dimensions に加えて頂角情報（角数・第1頂角）を受け取り、3/4/6角形と円形（R）を 3D に反映する
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function box(dimensions: any, apexAngle: any) {
  const canvas = document.querySelector<HTMLCanvasElement>("#webgl");
  if (!canvas) return;
  const width = window.innerWidth / 1.2
  const height = window.innerHeight / 2
  const sizes = { width, height }
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(45, sizes.width / sizes.height, 0.1, 1000);
  const renderer = new THREE.WebGLRenderer({ canvas: canvas });

  //頂点位置計算
  const APEX = +dimensions.shape;
  const OBTUSE = 180 - APEX;
  const REF = +dimensions.reliefAngle!;
  const RS = +dimensions.rSize;
  const TK = +dimensions.thickness!;
  const TKH = +dimensions.thickness! / 2;
  const IC = +dimensions.inscribedcircle! / 2;
  const SA_DIFF = TK * Math.tan((Math.PI / 180) * REF);
  const CORNER: number = apexAngle?.corner ? +apexAngle.corner : 4;
  function cornerheight(apex: number, inscribedcircle: number) {
    return (
      (1 /
        Math.sin(apex * (Math.PI / 180) / 2) -
        1) *
      (inscribedcircle - RS)) + inscribedcircle;
  }

  const basicMaterial = new THREE.MeshBasicMaterial({ color: 0x00ff00, wireframe: true });
  const group = new THREE.Group();
  const disposables: { dispose: () => void }[] = [basicMaterial];

  if (CORNER === 0) {
    // 円形（R形状）: 内接円を半径とする円柱で表示する
    const cylinderGeometry = new THREE.CylinderGeometry(IC, IC - SA_DIFF, TK, 48);
    disposables.push(cylinderGeometry);
    group.add(new THREE.Mesh(cylinderGeometry, basicMaterial));
  } else {
    // 多角形プリズム: 上面リングは逃げ角の分だけ内接円が小さい
    const n = CORNER;
    const topPts: THREE.Vector3[] = [];
    const bottomPts: THREE.Vector3[] = [];
    for (let i = 0; i < n; i++) {
      const apex = i % 2 === 0 ? APEX : OBTUSE;
      const theta = (i / n) * Math.PI * 2 + Math.PI / 4;
      const rTop = cornerheight(apex, IC - SA_DIFF);
      const rBottom = cornerheight(apex, IC);
      topPts.push(new THREE.Vector3(Math.cos(theta) * rTop, TKH, Math.sin(theta) * rTop));
      bottomPts.push(new THREE.Vector3(Math.cos(theta) * rBottom, -TKH, Math.sin(theta) * rBottom));
      // Rコーナー: 各頂点に R サイズの円柱を配置する
      const cornerCylinder = new THREE.CylinderGeometry(RS, RS, TK, 16);
      disposables.push(cornerCylinder);
      const cm = new THREE.Mesh(cornerCylinder, basicMaterial);
      cm.position.set(Math.cos(theta) * rBottom, 0, Math.sin(theta) * rBottom);
      group.add(cm);
    }
    const positions: number[] = [];
    const push = (v: THREE.Vector3) => positions.push(v.x, v.y, v.z);
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      // 側面（2三角形）
      push(bottomPts[i]); push(bottomPts[j]); push(topPts[j]);
      push(bottomPts[i]); push(topPts[j]); push(topPts[i]);
      // 上面・下面（中心からのファン）
      push(new THREE.Vector3(0, TKH, 0)); push(topPts[i]); push(topPts[j]);
      push(new THREE.Vector3(0, -TKH, 0)); push(bottomPts[j]); push(bottomPts[i]);
    }
    const bufferGeometry = new THREE.BufferGeometry();
    bufferGeometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    disposables.push(bufferGeometry);
    group.add(new THREE.Mesh(bufferGeometry, basicMaterial));
  }

  //光源
  const light = new THREE.DirectionalLight("#fff", 0.5)
  const pointLight = new THREE.PointLight("#fff", 1)
  light.position.set(0, 0, 100);

  renderer.setSize(sizes.width, sizes.height);
  camera.position.set(0, IC * 3, IC * 9);

  scene.add(group);
  scene.add(light, pointLight);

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

import { useEffect, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { isWebGLAvailable } from '../lib/webgl';
import { buildInsertGeometry, cornerAnglesFor } from '../lib/insertGeometry';
import { applyAutoRotate, applyDrag, type Rotation } from '../lib/rotation';

// dimensions に加えて頂角情報（角数・第1頂角）を受け取り、3/4/6角形と円形（R）を 3D に反映する
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function box(dimensions: any, apexAngle: any) {
  const canvas = document.querySelector<HTMLCanvasElement>("#webgl");
  if (!canvas) return;
  const width = window.innerWidth / 1.2
  const height = window.innerHeight / 2
  const sizes = { width, height }
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x151b24);
  const camera = new THREE.PerspectiveCamera(45, sizes.width / sizes.height, 0.1, 1000);
  const renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.12;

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
    metalness: 0.85,
    roughness: 0.3,
    flatShading: true,
    envMapIntensity: 1.35,
    // 上下にも 360 度回して裏返した姿勢でも面が消えたり真っ黒になったりしないよう両面表示にする。
    // DoubleSide では裏面の法線が自動で反転されるため、ライティングも両面で自然に見える。
    side: THREE.DoubleSide,
  });
  const group = new THREE.Group();
  // 回転は Y（ターンテーブル）→ X（傾け）の順で適用する。どちらも無制限に回る。
  group.rotation.order = 'YXZ';
  const disposables: { dispose: () => void }[] = [chipMaterial, envTexture, pmrem];

  let outerRadius = IC * 2;
  if (CORNER === 0) {
    // 円形（R形状）: 内接円を半径とし、下面が逃げ角の分だけ小さい円柱で表示する
    const shrink = TK * Math.tan((Math.PI / 180) * REF);
    const cylinderGeometry = new THREE.CylinderGeometry(IC, Math.max(IC - shrink, 0.1), TK, 64);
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

  // 光源: カメラは固定なので、光源も「見る側の上方」を基準に固定配置する。
  // 被写体を回しても、上面には常に真上のキー光が当たり、正面側の面は前方上方からの光で判別できる。
  const hemiLight = new THREE.HemisphereLight(0xffffff, 0x4a4a58, 1.15);
  // 上面用のキー光（ほぼ真上から）
  const topLight = new THREE.DirectionalLight(0xffffff, 2.4);
  topLight.position.set(outerRadius * 0.4, outerRadius * 3, outerRadius * 0.7);
  // 見る側・右上からのキー光（カメラ方向の面を照らす）
  const keyLight = new THREE.DirectionalLight(0xffffff, 1.9);
  keyLight.position.set(outerRadius * 0.9, outerRadius * 1.6, outerRadius * 2.4);
  // 背面上方からのリム光（暗い背景から輪郭を分離する）
  const rimLight = new THREE.DirectionalLight(0xbfd4ff, 1.5);
  rimLight.position.set(-outerRadius * 1.4, outerRadius * 1.7, -outerRadius * 2.4);
  // 左前方からの弱いフィル
  const fillLight = new THREE.DirectionalLight(0xaac4ff, 0.55);
  fillLight.position.set(-outerRadius * 2.2, outerRadius * 0.4, outerRadius * 1.6);
  scene.add(hemiLight, topLight, keyLight, rimLight, fillLight);

  renderer.setSize(sizes.width, sizes.height);

  // カメラは固定（位置は初期方向のまま、ズーム時だけ距離が変わる）。
  // 回転はカメラではなく被写体（group）側を動かす。
  const camDir = new THREE.Vector3(outerRadius * 0.9, outerRadius * 1.5, outerRadius * 3.1).normalize();
  const baseDist = new THREE.Vector3(outerRadius * 0.9, outerRadius * 1.5, outerRadius * 3.1).length();
  const minDist = baseDist * 0.45;
  const maxDist = baseDist * 2.4;

  scene.add(group);

  // --- 被写体回転の操作状態 ---
  // 回転は lib/rotation の蓄積式で管理する: 横・縦ともクランプもラップもせず、
  // ドラッグ量に応じて 360 度を超えて回り続け、離しても角度が保持される。
  const rot: Rotation = { x: 0, y: 0 }; // 現在値（ダンピングで target に追随）
  let rotTarget: Rotation = { x: 0, y: 0 };
  let dist = baseDist;
  let distTarget = baseDist;
  let dragging = false;
  let lastInteractAt = performance.now();
  const pointers = new Map<number, { x: number; y: number }>();
  let pinchDist = 0;

  const clampDist = (v: number) => Math.min(maxDist, Math.max(minDist, v));

  const onPointerDown = (e: PointerEvent) => {
    // 環境によってはポインターキャプチャが例外になることがある。
    // その場合でもドラッグ自体は継続できるよう、失敗を無視する。
    try {
      canvas.setPointerCapture(e.pointerId);
    } catch {
      // キャプチャできなくても pointers の記録でドラッグを追跡する
    }
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    dragging = true;
    lastInteractAt = performance.now();
    if (pointers.size === 2) {
      const [a, b] = [...pointers.values()];
      pinchDist = Math.hypot(a.x - b.x, a.y - b.y);
    }
  };
  const onPointerMove = (e: PointerEvent) => {
    const prev = pointers.get(e.pointerId);
    if (!prev) return;
    const dx = e.clientX - prev.x;
    const dy = e.clientY - prev.y;
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    lastInteractAt = performance.now();
    if (pointers.size === 1) {
      // ドラッグで被写体を回す（横: ターンテーブル回転 / 縦: 傾け）
      // 横・縦ともドラッグ量に応じて無制限に蓄積される（上下左右に360度以上回り続ける）
      rotTarget = applyDrag(rotTarget, dx, dy);
    } else if (pointers.size === 2) {
      // ピンチで拡大縮小（回転とは競合させない）
      const [a, b] = [...pointers.values()];
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      if (pinchDist > 0 && d > 0) distTarget = clampDist(distTarget * (pinchDist / d));
      pinchDist = d;
    }
  };
  const onPointerEnd = (e: PointerEvent) => {
    pointers.delete(e.pointerId);
    if (pointers.size === 0) dragging = false;
    if (pointers.size < 2) pinchDist = 0;
    lastInteractAt = performance.now();
  };
  const onWheel = (e: WheelEvent) => {
    e.preventDefault();
    distTarget = clampDist(distTarget * (1 + e.deltaY * 0.001));
    lastInteractAt = performance.now();
  };
  canvas.style.touchAction = 'none';
  canvas.addEventListener('pointerdown', onPointerDown);
  canvas.addEventListener('pointermove', onPointerMove);
  canvas.addEventListener('pointerup', onPointerEnd);
  canvas.addEventListener('pointercancel', onPointerEnd);
  canvas.addEventListener('wheel', onWheel, { passive: false });

  const clock = new THREE.Clock();
  let rafId = 0;
  const animate = () => {
    const delta = Math.min(clock.getDelta(), 0.05);
    // 操作していない間はターンテーブルとしてゆっくり回す（被写体側の回転、蓄積式で全周を回り続ける）
    // 再開は操作の 3 秒後: 早すぎると、見たい角度で止めた直後に勝手に動き出してしまうため
    if (!dragging && performance.now() - lastInteractAt > 3000) {
      rotTarget = applyAutoRotate(rotTarget, delta);
    }
    const ease = 1 - Math.exp(-10 * delta);
    rot.x += (rotTarget.x - rot.x) * ease;
    rot.y += (rotTarget.y - rot.y) * ease;
    dist += (distTarget - dist) * ease;
    group.rotation.set(rot.x, rot.y, 0);
    camera.position.copy(camDir).multiplyScalar(dist);
    camera.lookAt(0, 0, 0);
    renderer.render(scene, camera);
    rafId = window.requestAnimationFrame(animate);
  };
  animate();

  // クリーンアップ：アニメーションループを止め、イベントリスナとGPUリソースを解放する（WebGLリーク対策）
  // 注意: forceContextLoss() は呼ばない。このキャンバスは effect の再実行時に再利用されるが、
  // コンテキストを強制喪失させると次の WebGLRenderer 生成が
  // "Cannot read properties of null (reading 'precision')" で失敗し、
  // useEffect 内の例外でアプリ全体が真っ白になるため。
  return () => {
    window.cancelAnimationFrame(rafId);
    canvas.removeEventListener('pointerdown', onPointerDown);
    canvas.removeEventListener('pointermove', onPointerMove);
    canvas.removeEventListener('pointerup', onPointerEnd);
    canvas.removeEventListener('pointercancel', onPointerEnd);
    canvas.removeEventListener('wheel', onWheel);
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
      <p className="px-3 py-1 text-xs text-gray-500 dark:text-gray-300">形状プレビュー（{apexAngle?.corner ? `${apexAngle.corner}角形` : "4角形"}・内接円 {dimensions.inscribedcircle}mm・R {dimensions.rSize}mm を反映）: ドラッグで上下左右に360度回転、ピンチ／スクロールで拡大縮小できます。</p>
    </div>
  )
}

export default WebGL;

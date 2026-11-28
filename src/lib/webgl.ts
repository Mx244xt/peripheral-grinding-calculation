// WebGL が利用可能かを、使い捨てキャンバスで事前に判定する。
// 本体表示用のキャンバスとは別にすることで、判定が本体のコンテキストを汚染しない。
// 判定に使ったコンテキストは WEBGL_lose_context で即座に解放し、
// ブラウザの WebGL コンテキスト数上限を圧迫しないようにする。
// createCanvas はテストで差し替えられるよう引数化している（通常は省略する）。
export function isWebGLAvailable(
  createCanvas: () => HTMLCanvasElement = () => document.createElement('canvas'),
): boolean {
  try {
    const canvas = createCanvas();
    const gl =
      canvas.getContext('webgl2') ??
      canvas.getContext('webgl') ??
      canvas.getContext('experimental-webgl');
    if (!gl) return false;
    const ext = (gl as WebGLRenderingContext).getExtension('WEBGL_lose_context');
    ext?.loseContext();
    return true;
  } catch {
    return false;
  }
}

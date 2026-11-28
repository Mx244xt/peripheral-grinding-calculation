import { describe, test, expect, jest } from '@jest/globals';
import { isWebGLAvailable } from './webgl';

function fakeCanvas(getContext: unknown): HTMLCanvasElement {
  return { getContext } as unknown as HTMLCanvasElement;
}

describe('isWebGLAvailable', () => {
  test('コンテキストを取得できない環境では false を返す', () => {
    const canvas = fakeCanvas(() => null);
    expect(isWebGLAvailable(() => canvas)).toBe(false);
  });

  test('getContext が例外を投げる環境でも false を返し、例外を外に出さない', () => {
    const canvas = fakeCanvas(() => {
      throw new Error('webgl unavailable');
    });
    expect(isWebGLAvailable(() => canvas)).toBe(false);
  });

  test('webgl2 が無くても webgl が取れれば true を返す', () => {
    const fakeGl = { getExtension: () => null };
    const canvas = fakeCanvas((type: string) => (type === 'webgl' ? fakeGl : null));
    expect(isWebGLAvailable(() => canvas)).toBe(true);
  });

  test('コンテキストを取得できる環境では true を返し、判定用コンテキストを解放する', () => {
    const loseContext = jest.fn();
    const fakeGl = {
      getExtension: (name: string) =>
        name === 'WEBGL_lose_context' ? { loseContext } : null,
    };
    const canvas = fakeCanvas(() => fakeGl);
    expect(isWebGLAvailable(() => canvas)).toBe(true);
    expect(loseContext).toHaveBeenCalledTimes(1);
  });
});

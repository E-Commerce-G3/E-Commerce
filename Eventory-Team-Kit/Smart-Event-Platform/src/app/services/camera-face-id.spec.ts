import { TestBed } from '@angular/core/testing';
import { CameraFaceId, FaceMatchProgress, matchesFace } from './camera-face-id';

describe('camera face matching', () => {
  const descriptor = () => Array<number>(128).fill(0);

  it('compares the full vector against the matching distance', () => {
    const saved = descriptor();
    const near = descriptor();
    near[127] = 0.5;
    const far = descriptor();
    far[127] = 0.51;
    expect(matchesFace(near, [far, saved])).toBe(true);
    expect(matchesFace(far, [saved])).toBe(false);
    expect(matchesFace([0], [saved])).toBe(false);
    expect(matchesFace(descriptor(), [Array(128).fill(Infinity)])).toBe(false);
  });

  it('requires five continuous seconds of matching frames', () => {
    const match = new FaceMatchProgress();
    for (const now of [0, 1000, 2000, 3000, 4000, 4999]) {
      expect(match.update(true, now).complete).toBe(false);
    }
    expect(match.update(true, 5000)).toEqual({ elapsed: 5000, complete: true });
  });

  it('restarts the match after a mismatch or when fresh frames stop arriving', () => {
    const match = new FaceMatchProgress();
    for (const now of [0, 1000, 2000, 3000, 4000]) match.update(true, now);
    expect(match.update(false, 4900).elapsed).toBe(0);
    expect(match.update(true, 5000)).toEqual({ elapsed: 0, complete: false });
    expect(match.update(true, 6000).elapsed).toBe(1000);
    expect(match.update(true, 8100)).toEqual({ elapsed: 0, complete: false });
  });

  it('stores descriptors for the exact account and removes them independently', () => {
    const faceId = TestBed.inject(CameraFaceId);
    const samples = Array.from({ length: 9 }, descriptor);
    try {
      expect(() => faceId.save('camera-test-a', [[0]])).toThrow(/incomplete/i);
      faceId.save('camera-test-a', samples);
      expect(faceId.descriptors(faceId.enrollment('camera-test-a')!)).toEqual(samples);
      expect(faceId.enrollment('camera-test-b')).toBeNull();
      faceId.remove('camera-test-a');
      expect(faceId.enrollment('camera-test-a')).toBeNull();
    } finally {
      faceId.remove('camera-test-a');
    }
  });
});

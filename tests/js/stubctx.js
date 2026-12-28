// A canvas context that records nothing and accepts every call, for checking that drawing code runs.
export function stubCtx() {
  const target = { canvas: { width: 1600, height: 900 }, calls: 0 };
  return new Proxy(target, {
    get: (t, k) => (k in t ? t[k] : (k === 'createLinearGradient' || k === 'createRadialGradient' ? () => ({ addColorStop() {} }) : (...a) => { t.calls++; })),
    set: (t, k, v) => { t[k] = v; return true; },
  });
}

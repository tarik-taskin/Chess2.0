import '@testing-library/jest-dom/vitest'

Element.prototype.animate =
  Element.prototype.animate ??
  function animate() {
    return {
      cancel() {},
      finish() {},
      play() {},
      pause() {},
    } as Animation
  }

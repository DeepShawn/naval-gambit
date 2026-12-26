import T from './three.js';

// Render the actual fleet once into a small atlas. Previews are then ordinary
// 2D canvases, so selecting and dragging ships adds no per-frame draw calls.
export function profiles(renderer, ships) {
  const width = 360,
    height = 141;
  const target = new T.WebGLRenderTarget(width, height * ships.length, { samples: 2 });
  target.texture.colorSpace = T.SRGBColorSpace;
  const scene = new T.Scene(),
    camera = new T.OrthographicCamera(-5.24, 5.24, 2.05, -2.05, 0.1, 64);
  const material = new T.MeshPhongMaterial({ vertexColors: true, side: T.DoubleSide, shininess: 18 });
  const sun = new T.DirectionalLight(0xffedd1, 3.46);
  sun.position.set(-4, 7, 4);
  const rim = new T.DirectionalLight(0xaddaff, 3.73);
  rim.position.set(1, 2, -5);
  scene.add(sun, rim, new T.HemisphereLight(0xe0f4ff, 0xa0b3ba, 1.46));
  ships.forEach((geo, i) => {
    const vessel = new T.Mesh(geo, material);
    vessel.position.set(0, i * 4.1 - 1.18 + (i === 3 ? 0.41 : 0), 0);
    vessel.rotation.set(0.32, -0.19, 0.042);
    vessel.scale.y = 1.1;
    scene.add(vessel);
  });
  camera.position.set(0, 0, 18);
  camera.top = (ships.length - 0.5) * 4.1;
  camera.updateProjectionMatrix();
  renderer.setRenderTarget(target);
  renderer.setClearColor(0x000000, 0);
  renderer.clear();
  renderer.render(scene, camera);
  const pixels = new Uint8Array(width * height * ships.length * 4);
  renderer.readRenderTargetPixels(target, 0, 0, width, height * ships.length, pixels);
  renderer.setRenderTarget(null);
  renderer.setClearColor(0, 1);
  target.dispose();
  material.dispose();
  return ships.map((_, i) => {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    canvas.className = 'broadside';
    canvas.setAttribute('aria-hidden', 'true');
    const c = canvas.getContext('2d'),
      image = c.createImageData(width, height);
    for (let row = 0; row < height; row++) {
      const start = (i * height + height - 1 - row) * width * 4;
      image.data.set(pixels.subarray(start, start + width * 4), row * width * 4);
    }
    c.putImageData(image, 0, 0);
    return canvas;
  });
}

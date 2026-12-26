// Keep the same Three.js revision on either CDN. No build step or import maps.
const THREE = await import('https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js').catch(
  () => import('https://unpkg.com/three@0.170.0/build/three.module.js')
);
export default THREE;

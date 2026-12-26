import T from './three.js';

// Cross-fade through a single GPU copy. Avoid readPixels and drawing the two
// scenes simultaneously on every frame. Never carry an image across players.
export class CameraFade {
  scene = new T.Scene();
  camera = new T.Camera();
  uniforms = { frame: { value: null }, alpha: { value: 0 } };
  constructor() {
    const quad = new T.Mesh(
      new T.PlaneGeometry(2, 2),
      new T.ShaderMaterial({
        transparent: true,
        depthTest: false,
        depthWrite: false,
        uniforms: this.uniforms,
        vertexShader: `varying vec2 st;void main(){st=uv;gl_Position=vec4(position.xy,0.,1.);}`,
        fragmentShader: `varying vec2 st;uniform sampler2D frame;uniform float alpha;
        void main(){gl_FragColor=vec4(texture2D(frame,st).rgb,alpha);}`,
      })
    );
    quad.frustumCulled = false;
    this.scene.add(quad);
  }
  snapshot(renderer, now) {
    const { width, height } = renderer.domElement;
    const frame = this.uniforms.frame;
    if (frame.value?.image.width !== width || frame.value?.image.height !== height) {
      frame.value?.dispose();
      frame.value = new T.FramebufferTexture(width, height);
    }
    renderer.copyFramebufferToTexture(frame.value);
    this.start = now;
  }
  draw(renderer, now) {
    if (this.start == null || now - this.start > 185) return;
    this.uniforms.alpha.value = 1 - T.MathUtils.smoothstep(now - this.start, 0, 185);
    renderer.render(this.scene, this.camera);
  }
  clear() {
    this.start = null;
    this.uniforms.frame.value?.dispose();
    this.uniforms.frame.value = null;
  }
}

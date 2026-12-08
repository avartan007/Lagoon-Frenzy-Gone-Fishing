/* Lagoon Frenzy: Gone Fishing — Three.js WebGL Ocean Caustics, Sun-Glitter & GSAP Time-of-Day Backdrop */
(function (root) {
  'use strict';

  const PRESETS = {
    day: {
      deep: [0.02, 0.24, 0.44],
      shallow: [0.08, 0.62, 0.78],
      sun: [1.0, 0.96, 0.78],
      glow: [0.22, 0.82, 0.96],
      sparkle: [0.95, 0.99, 1.0],
      sparkleOpacity: 0.45
    },
    sunset: {
      deep: [0.16, 0.08, 0.34],
      shallow: [0.82, 0.32, 0.44],
      sun: [1.0, 0.66, 0.28],
      glow: [1.0, 0.45, 0.62],
      sparkle: [1.0, 0.85, 0.55],
      sparkleOpacity: 0.65
    },
    night: {
      deep: [0.01, 0.06, 0.18],
      shallow: [0.03, 0.26, 0.42],
      sun: [0.35, 0.88, 0.95],
      glow: [0.12, 0.95, 0.78],
      sparkle: [0.38, 0.96, 0.88],
      sparkleOpacity: 0.85
    }
  };

  class BackdropRenderer {
    constructor(canvas) {
      this.canvas = canvas || null;
      this.active = false;
      this.enabled = true;
      this.ambience = 'day';
      this.frenzy = 0;
      this.time = 0;
      this.renderer = null;
      this.scene = null;
      this.camera = null;
      this.waterMesh = null;
      this.waterMat = null;
      this.sparklePoints = null;
      this.sparkleMat = null;
      this._blendTween = null;
      this._blendState = { k: 1 };
      this._fromPreset = PRESETS.day;
      this._toPreset = PRESETS.day;
    }

    init() {
      if (this.active || !this.canvas || typeof root.THREE === 'undefined') {
        return false;
      }
      const THREE = root.THREE;
      try {
        this.renderer = new THREE.WebGLRenderer({
          canvas: this.canvas,
          alpha: true,
          antialias: true,
          powerPreference: 'high-performance'
        });
        this.renderer.setPixelRatio(Math.min(root.devicePixelRatio || 1, 1.5));
        this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
        this.renderer.toneMappingExposure = 1.05;

        this.scene = new THREE.Scene();
        this.camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 10);
        this.camera.position.z = 2;

        // Ocean shader plane (summed sine waves, Fresnel depth, sun glitter, Golden Fever shimmer)
        const waterGeo = new THREE.PlaneGeometry(2, 2, 1, 1);
        this.waterMat = new THREE.ShaderMaterial({
          transparent: false,
          depthWrite: false,
          uniforms: {
            uTime: { value: 0 },
            uFrenzy: { value: 0 },
            uAspect: { value: 1.77 },
            uDeepColor: { value: new THREE.Color(...PRESETS.day.deep) },
            uShallowColor: { value: new THREE.Color(...PRESETS.day.shallow) },
            uSunColor: { value: new THREE.Color(...PRESETS.day.sun) },
            uGlowColor: { value: new THREE.Color(...PRESETS.day.glow) }
          },
          vertexShader: `
            varying vec2 vUv;
            void main() {
              vUv = uv;
              gl_Position = vec4(position.xy, 0.0, 1.0);
            }
          `,
          fragmentShader: `
            uniform float uTime;
            uniform float uFrenzy;
            uniform float uAspect;
            uniform vec3 uDeepColor;
            uniform vec3 uShallowColor;
            uniform vec3 uSunColor;
            uniform vec3 uGlowColor;
            varying vec2 vUv;

            float waveHeight(vec2 p, float t) {
              float w = 0.0;
              w += sin(p.x * 9.0 + t * 1.45) * 0.35;
              w += sin(p.y * 12.0 - t * 1.2) * 0.30;
              w += sin((p.x + p.y) * 15.0 + t * 1.85) * 0.20;
              w += cos((p.x * 1.4 - p.y) * 21.0 - t * 2.1) * 0.15;
              return w;
            }

            void main() {
              vec2 centered = (vUv - vec2(0.5, 0.48)) * vec2(uAspect, 1.0);
              float dist = length(centered);
              float t = uTime;

              float eps = 0.015;
              float h0 = waveHeight(centered, t);
              float hx = waveHeight(centered + vec2(eps, 0.0), t);
              float hy = waveHeight(centered + vec2(0.0, eps), t);
              vec3 n = normalize(vec3((h0 - hx) * 1.35, (h0 - hy) * 1.35, 1.0));

              // Radial lagoon depth gradient
              float depthMix = smoothstep(0.05, 0.52, dist);
              vec3 baseWater = mix(uShallowColor, uDeepColor, depthMix);

              // Caustic shimmer bands
              float caustic = pow(max(0.0, 0.5 + 0.5 * sin(centered.x * 18.0 + h0 * 3.2 + t)), 4.0);
              baseWater += uGlowColor * caustic * (0.14 + 0.18 * uFrenzy);

              // Sun glitter specular highlight
              vec3 viewDir = normalize(vec3(0.0, -0.25, 1.0));
              vec3 sunDir = normalize(vec3(0.28, 0.55, 0.78));
              vec3 refl = reflect(-viewDir, n);
              float glitter = pow(max(0.0, dot(refl, sunDir)), 48.0) * 0.95;
              vec3 col = baseWater + uSunColor * glitter;

              // 2x Golden Fever Frenzy warm aura
              vec3 frenzyGold = vec3(1.0, 0.84, 0.25);
              col = mix(col, col + frenzyGold * 0.28, uFrenzy * (0.55 + 0.45 * sin(t * 4.5)));

              gl_FragColor = vec4(col, 1.0);
            }
          `
        });
        this.waterMesh = new THREE.Mesh(waterGeo, this.waterMat);
        this.waterMesh.frustumCulled = false;
        this.scene.add(this.waterMesh);

        // 3D Particle Sparkles / Bioluminescent Motes
        const count = 48;
        const positions = new Float32Array(count * 3);
        const seeds = new Float32Array(count);
        for (let i = 0; i < count; i++) {
          positions[i * 3] = (Math.random() - 0.5) * 1.4;
          positions[i * 3 + 1] = (Math.random() - 0.5) * 1.2;
          positions[i * 3 + 2] = 0.2 + Math.random() * 0.5;
          seeds[i] = Math.random() * Math.PI * 2;
        }
        const pGeo = new THREE.BufferGeometry();
        pGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
        pGeo.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 1));
        this.sparkleMat = new THREE.ShaderMaterial({
          transparent: true,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
          uniforms: {
            uTime: { value: 0 },
            uColor: { value: new THREE.Color(...PRESETS.day.sparkle) },
            uOpacity: { value: PRESETS.day.sparkleOpacity },
            uFrenzy: { value: 0 }
          },
          vertexShader: `
            attribute float aSeed;
            uniform float uTime;
            uniform float uFrenzy;
            varying float vAlpha;
            void main() {
              vec3 pos = position;
              pos.x += sin(uTime * 0.7 + aSeed) * 0.06;
              pos.y += cos(uTime * 0.55 + aSeed * 1.3) * 0.05;
              vAlpha = 0.35 + 0.65 * (0.5 + 0.5 * sin(uTime * 2.4 + aSeed * 3.0));
              gl_PointSize = (6.0 + 4.0 * uFrenzy) * (0.7 + 0.5 * sin(aSeed));
              gl_Position = vec4(pos.xy, 0.0, 1.0);
            }
          `,
          fragmentShader: `
            uniform vec3 uColor;
            uniform float uOpacity;
            uniform float uFrenzy;
            varying float vAlpha;
            void main() {
              float d = length(gl_PointCoord - vec2(0.5));
              if (d > 0.5) discard;
              float soft = smoothstep(0.5, 0.05, d);
              vec3 c = mix(uColor, vec3(1.0, 0.88, 0.35), uFrenzy * 0.7);
              gl_FragColor = vec4(c, soft * vAlpha * uOpacity);
            }
          `
        });
        this.sparklePoints = new THREE.Points(pGeo, this.sparkleMat);
        this.sparklePoints.frustumCulled = false;
        this.scene.add(this.sparklePoints);

        this.active = true;
        return true;
      } catch (_) {
        this.active = false;
        return false;
      }
    }

    isActive() {
      return this.active && this.enabled;
    }

    setEnabled(val) {
      this.enabled = !!val;
      if (this.canvas) {
        this.canvas.style.display = this.enabled && this.active ? 'block' : 'none';
      }
    }

    resize(width, height) {
      if (!this.active || !this.renderer || width <= 0 || height <= 0) return;
      this.renderer.setSize(width, height, false);
      if (this.waterMat) {
        this.waterMat.uniforms.uAspect.value = width / Math.max(1, height);
      }
    }

    setAmbience(mode, reducedMotion = false) {
      const next = PRESETS[mode] ? mode : 'day';
      if (next === this.ambience) return;
      this._fromPreset = this._snapshotCurrentPreset();
      this._toPreset = PRESETS[next];
      this.ambience = next;

      if (!this.active || !this.waterMat) return;
      if (this._blendTween && typeof this._blendTween.kill === 'function') {
        this._blendTween.kill();
      }

      if (!reducedMotion && root.gsap) {
        this._blendState.k = 0;
        this._blendTween = root.gsap.to(this._blendState, {
          k: 1,
          duration: 2.0,
          ease: 'power2.inOut',
          onUpdate: () => this._applyPresetBlend(this._blendState.k)
        });
      } else {
        this._applyPresetBlend(1);
      }
    }

    _snapshotCurrentPreset() {
      if (!this.waterMat || !this.sparkleMat) return PRESETS[this.ambience] || PRESETS.day;
      return {
        deep: this.waterMat.uniforms.uDeepColor.value.toArray(),
        shallow: this.waterMat.uniforms.uShallowColor.value.toArray(),
        sun: this.waterMat.uniforms.uSunColor.value.toArray(),
        glow: this.waterMat.uniforms.uGlowColor.value.toArray(),
        sparkle: this.sparkleMat.uniforms.uColor.value.toArray(),
        sparkleOpacity: this.sparkleMat.uniforms.uOpacity.value
      };
    }

    _applyPresetBlend(k) {
      if (!this.waterMat || !this.sparkleMat) return;
      const lerpArr = (a, b) => [
        a[0] + (b[0] - a[0]) * k,
        a[1] + (b[1] - a[1]) * k,
        a[2] + (b[2] - a[2]) * k
      ];
      const a = this._fromPreset;
      const b = this._toPreset;
      this.waterMat.uniforms.uDeepColor.value.setRGB(...lerpArr(a.deep, b.deep));
      this.waterMat.uniforms.uShallowColor.value.setRGB(...lerpArr(a.shallow, b.shallow));
      this.waterMat.uniforms.uSunColor.value.setRGB(...lerpArr(a.sun, b.sun));
      this.waterMat.uniforms.uGlowColor.value.setRGB(...lerpArr(a.glow, b.glow));
      this.sparkleMat.uniforms.uColor.value.setRGB(...lerpArr(a.sparkle, b.sparkle));
      this.sparkleMat.uniforms.uOpacity.value = a.sparkleOpacity + (b.sparkleOpacity - a.sparkleOpacity) * k;
    }

    render(dt, frenzyActive, reducedMotion = false) {
      if (!this.isActive() || !this.renderer) return;
      if (!reducedMotion) {
        this.time += dt;
      }
      const targetFrenzy = frenzyActive ? 1 : 0;
      this.frenzy += (targetFrenzy - this.frenzy) * Math.min(1, dt * 6);
      this.waterMat.uniforms.uTime.value = this.time;
      this.waterMat.uniforms.uFrenzy.value = this.frenzy;
      this.sparkleMat.uniforms.uTime.value = this.time;
      this.sparkleMat.uniforms.uFrenzy.value = this.frenzy;
      this.renderer.render(this.scene, this.camera);
    }

    dispose() {
      if (this._blendTween && typeof this._blendTween.kill === 'function') {
        this._blendTween.kill();
      }
      if (this.waterMesh) this.waterMesh.geometry.dispose();
      if (this.waterMat) this.waterMat.dispose();
      if (this.sparklePoints) this.sparklePoints.geometry.dispose();
      if (this.sparkleMat) this.sparkleMat.dispose();
      if (this.renderer) this.renderer.dispose();
      this.active = false;
    }
  }

  const exportsObj = { BackdropRenderer, PRESETS };
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = exportsObj;
  } else {
    root.LagoonWebGL = exportsObj;
  }
})(typeof window !== 'undefined' ? window : globalThis);

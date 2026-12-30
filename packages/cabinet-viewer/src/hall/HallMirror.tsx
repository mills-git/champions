import { useEffect, useMemo } from "react";
import { useThree } from "@react-three/fiber";
import { AdditiveBlending, LinearMipmapLinearFilter, PlaneGeometry, type ShaderMaterial } from "three";
import { Reflector } from "three/examples/jsm/objects/Reflector.js";
import { HALL_WIDTH, type Layout } from "@champions/cabinet-layout";

/** The mirror is blurred anyway, so half the screen's detail is plenty. */
const RESOLUTION = 0.5;

/**
 * Polish on the stone: the hall seen upside down, added over the floor. It is soft, faint looking
 * straight down and stronger at a glance, as real stone is.
 */
const POLISH = {
  name: "HallPolish",
  uniforms: { color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null } },
  vertexShader: `
    uniform mat4 textureMatrix;
    varying vec4 vMirrored;
    varying vec3 vPoint;
    void main() {
      vMirrored = textureMatrix * vec4(position, 1.0);
      vPoint = (modelMatrix * vec4(position, 1.0)).xyz;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }`,
  fragmentShader: `
    uniform vec3 color;
    uniform sampler2D tDiffuse;
    varying vec4 vMirrored;
    varying vec3 vPoint;
    #include <common>
    void main() {
      vec2 at = vMirrored.xy / vMirrored.w;
      // Reflections in stone smear up and down more than sideways.
      vec3 seen = vec3(0.0);
      float total = 0.0;
      for (int i = -3; i <= 3; i++) {
        float weight = exp(-float(i * i) / 5.0);
        seen += weight * textureLod(tDiffuse, at + vec2(0.0, float(i) * 0.007), 1.6).rgb;
        total += weight;
      }
      float facing = normalize(cameraPosition - vPoint).y;
      float strength = mix(0.05, 0.5, pow(1.0 - facing, 3.0));
      gl_FragColor = vec4(min(seen / total, vec3(3.0)) * color * strength, 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
};

/** A mirrored floor for the whole hall, laid just over the stone. */
export function HallMirror({ layout }: { layout: Layout }) {
  const size = useThree((state) => state.size);
  const dpr = useThree((state) => state.viewport.dpr);
  const width = Math.round(size.width * dpr * RESOLUTION);
  const height = Math.round(size.height * dpr * RESOLUTION);
  const near = layout.foyer.zFrom;
  const far = layout.rooms[layout.rooms.length - 1]?.zTo ?? 0;

  const mirror = useMemo(() => {
    const plane = new PlaneGeometry(HALL_WIDTH, near - far);
    const reflector = new Reflector(plane, {
      color: "#fff1dc",
      textureWidth: Math.max(1, width),
      textureHeight: Math.max(1, height),
      multisample: 0,
      shader: POLISH,
    });
    const { texture } = reflector.getRenderTarget();
    texture.generateMipmaps = true;
    texture.minFilter = LinearMipmapLinearFilter;
    const material = reflector.material as ShaderMaterial;
    material.transparent = true;
    material.blending = AdditiveBlending;
    material.depthWrite = false;
    reflector.rotation.x = -Math.PI / 2;
    reflector.position.set(0, 0.003, (near + far) / 2);
    return reflector;
  }, [width, height, near, far]);

  useEffect(
    () => () => {
      mirror.geometry.dispose();
      mirror.dispose();
    },
    [mirror],
  );

  return <primitive object={mirror} dispose={null} />;
}

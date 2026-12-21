import { Environment, Lightformer } from "@react-three/drei";

// Rendered once. Polished gold is mostly a mirror of this, so high contrast matters more than realism.
export function StudioEnvironment() {
  return (
    <Environment frames={1} resolution={256}>
      <color attach="background" args={["#141c33"]} />
      <Lightformer
        form="rect"
        intensity={9}
        color="#fff3d6"
        position={[0, 5, 0]}
        rotation-x={Math.PI / 2}
        scale={[10, 5, 1]}
      />
      <Lightformer
        form="rect"
        intensity={7}
        color="#ffffff"
        position={[-5, 2, 3]}
        rotation-y={Math.PI / 2}
        scale={[1.5, 8, 1]}
      />
      <Lightformer
        form="rect"
        intensity={7}
        color="#ffffff"
        position={[5, 2, 3]}
        rotation-y={-Math.PI / 2}
        scale={[1.5, 8, 1]}
      />
      <Lightformer form="rect" intensity={1.2} color="#7f9cff" position={[0, 1, -6]} scale={[10, 1.5, 1]} />
      <Lightformer
        form="rect"
        intensity={5}
        color="#ffdf9e"
        position={[0, 1.5, 6]}
        rotation-y={Math.PI}
        scale={[6, 5, 1]}
      />
    </Environment>
  );
}

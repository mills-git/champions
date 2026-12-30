import { Environment, Lightformer } from "@react-three/drei";

const LAMP_X = [-2.6, 0, 2.6];
const LAMP_Z = [-6, -2.5, 1, 4.5];

/**
 * What polished metal reflects in the hall: rows of warm lamps overhead, lit green walls with dark
 * wood below, and a dark floor. Drawn once. The homepage keeps the brighter `StudioEnvironment`.
 */
export function HallEnvironment() {
  return (
    <Environment frames={1} resolution={256}>
      <color attach="background" args={["#1c120b"]} />
      {LAMP_Z.flatMap((z) =>
        LAMP_X.map((x) => (
          <Lightformer
            key={`${x} ${z}`}
            form="circle"
            intensity={26}
            color="#ffdca6"
            position={[x, 3.6, z]}
            rotation-x={Math.PI / 2}
            scale={0.75}
          />
        )),
      )}
      {/* Trophies face the aisle, so most of a cup mirrors the far wall and the floor in front of it. */}
      {[-1, 1].map((side) => (
        <group key={side}>
          <Lightformer
            form="rect"
            intensity={1.3}
            color="#e9cfa0"
            position={[side * 5, 1, 0]}
            rotation-y={(-side * Math.PI) / 2}
            scale={[14, 4.4, 1]}
          />
          {[-2.4, 2.4].map((z) => (
            <Lightformer
              key={z}
              form="rect"
              intensity={7}
              color="#fff0d8"
              position={[side * 4.6, 1.4, z]}
              rotation-y={(-side * Math.PI) / 2}
              scale={[0.9, 5, 1]}
            />
          ))}
        </group>
      ))}
      <Lightformer
        form="rect"
        intensity={0.45}
        color="#b98d5c"
        position={[0, -2, 0]}
        rotation-x={-Math.PI / 2}
        scale={[12, 16, 1]}
      />
      <Lightformer
        form="rect"
        intensity={1.4}
        color="#ffd9a0"
        position={[0, 1, 7]}
        rotation-y={Math.PI}
        scale={[8, 5, 1]}
      />
      <Lightformer form="rect" intensity={1} color="#e0b880" position={[0, 1, -8]} scale={[8, 5, 1]} />
    </Environment>
  );
}

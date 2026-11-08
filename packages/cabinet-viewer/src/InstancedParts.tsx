import { useLayoutEffect, useRef } from "react";
import { Matrix4, Object3D, type InstancedMesh } from "three";
import type { Transform } from "@champions/cabinet-layout";
import type { Part } from "./parts";

function PartInstances({ part, transforms }: { part: Part; transforms: Transform[] }) {
  const mesh = useRef<InstancedMesh>(null);

  useLayoutEffect(() => {
    const instances = mesh.current;
    if (!instances) return;
    const placement = new Object3D();
    const matrix = new Matrix4();
    transforms.forEach((transform, index) => {
      placement.position.set(transform.x, transform.y, transform.z);
      placement.rotation.set(0, transform.yaw, 0);
      placement.scale.setScalar(transform.scale);
      placement.updateMatrix();
      instances.setMatrixAt(index, matrix.multiplyMatrices(placement.matrix, part.matrix));
    });
    instances.instanceMatrix.needsUpdate = true;
    instances.computeBoundingSphere();
  }, [part, transforms]);

  return <instancedMesh ref={mesh} args={[part.geometry, part.material, transforms.length]} />;
}

/** Every copy of a part is one draw call, however many copies there are. */
export function InstancedParts({ parts, transforms }: { parts: Part[]; transforms: Transform[] }) {
  if (transforms.length === 0) return null;
  return (
    <>
      {parts.map((part, index) => (
        <PartInstances key={`${index}:${transforms.length}`} part={part} transforms={transforms} />
      ))}
    </>
  );
}

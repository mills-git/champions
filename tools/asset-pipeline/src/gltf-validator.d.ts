declare module "gltf-validator" {
  export function validateBytes(data: Uint8Array): Promise<{
    issues: { messages: { code: string; message: string; severity: number; pointer: string }[] };
  }>;
}

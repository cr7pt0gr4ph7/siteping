import {
  createPublicUrlMapping
} from "./chunk-BNEOPJSD.js";
import "./chunk-O6NHTIHG.js";

// src/backends/memory.ts
function createMemoryObjectStore({ publicBaseUrl }) {
  const objects = /* @__PURE__ */ new Map();
  return {
    name: "memory",
    ...createPublicUrlMapping(publicBaseUrl),
    async put({ key, bytes, contentType }) {
      objects.set(key, { bytes: bytes.slice(), contentType });
    },
    async remove(key) {
      objects.delete(key);
    },
    async get(key) {
      return objects.get(key) ?? null;
    },
    keys: () => [...objects.keys()]
  };
}
export {
  createMemoryObjectStore
};
//# sourceMappingURL=memory.js.map
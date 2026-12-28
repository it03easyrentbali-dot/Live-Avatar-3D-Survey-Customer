import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTypescript from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTypescript,
  globalIgnores([".planning/**", ".next/**", "node_modules/**", "agent/**", "public/_spatialreal/**", "Live_3D_Survey_Customer/**", "tmp/**"]),
]);

export default eslintConfig;

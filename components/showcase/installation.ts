import { useEffect, useState } from "react";
import { STATEFORM_VARIANT_METADATA, type StateformVariant } from "@/registry/stateform";

export function useInstallCommand(target: "all" | StateformVariant, prefix = "npx shadcn@latest add") {
  const [registry, setRegistry] = useState("https://raw.githubusercontent.com/RickonK/stateform/main/public/r");
  useEffect(() => setRegistry(`${window.location.origin}/r`), []);
  const item = target === "all" ? "stateform" : `stateform-${target}`;
  return `${prefix} ${registry}/${item}.json`;
}

export function rendererExample(variant: StateformVariant, props = 'state="thinking" size={32}') {
  const component = `Stateform${STATEFORM_VARIANT_METADATA[variant].name}`;
  return `import { ${component} } from "@/components/stateform/renderers/${variant}";

export function AgentStatus() {
  return <${component} ${props} />;
}`;
}

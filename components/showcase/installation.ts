import registry from "@/registry.json";
import { STATEFORM_VARIANT_METADATA, type StateformVariant } from "@/registry/stateform";

export function installCommandFor(target: "all" | StateformVariant, prefix = "npx shadcn@latest add") {
  const item = target === "all" ? "stateform" : `stateform-${target}`;
  return `${prefix} ${registry.homepage}/r/${item}.json`;
}

export function rendererExample(variant: StateformVariant, props = 'state="thinking" size={32}') {
  const component = `Stateform${STATEFORM_VARIANT_METADATA[variant].name}`;
  return `import { ${component} } from "@/components/stateform/renderers/${variant}";

export function AgentStatus() {
  return <${component} ${props} />;
}`;
}

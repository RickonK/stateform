import { notFound } from "next/navigation";
import { StyleStudio } from "@/components/showcase/style-studio";
import { STATEFORM_VARIANTS, STATEFORM_VARIANT_METADATA } from "@/registry/stateform";

type Props = {
  params: Promise<{ variant: string }>;
};

async function getVariant(params: Props["params"]) {
  const { variant } = await params;
  return STATEFORM_VARIANTS.find((id) => id === variant) ?? notFound();
}

export async function generateMetadata({ params }: Props) {
  const variant = await getVariant(params);
  return { title: `${STATEFORM_VARIANT_METADATA[variant].name} — stateform` };
}

export default async function StylePage({ params }: Props) {
  const variant = await getVariant(params);
  return <StyleStudio key={variant} variant={variant} />;
}

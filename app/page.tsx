import { connection } from "next/server";
import { Gallery } from "@/components/showcase/gallery";

export default async function HomePage() {
  await connection();
  return <Gallery />;
}

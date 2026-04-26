import type { Metadata } from "next";
import { ProjectSlideshow } from "~/components/ProjectSlideshow";

export const metadata: Metadata = {
  title: "Project Deck | Agents Marketplace",
  description: "Slideshow presentation for the Agents Marketplace project",
};

export default function SlidesPage() {
  return <ProjectSlideshow />;
}

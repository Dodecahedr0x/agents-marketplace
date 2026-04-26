import type { Metadata } from "next";
import { ProjectSlideshow } from "~/components/ProjectSlideshow";

export const metadata: Metadata = {
  title: "Project Deck | Actions Auction",
  description: "Slideshow presentation for the Actions Auction project",
};

export default function SlidesPage() {
  return <ProjectSlideshow />;
}

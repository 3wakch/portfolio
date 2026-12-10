export interface Project {
  title: string;
  category: string;
  description: string;
  stack: string[];
  year: string; // shown as a pill in the modal (leave "" to hide)
  link: string; // live site / GitHub (leave "" to hide the button)
  cover: string; // card image, e.g. "/projects/nextlevel/cover.jpg" ("" = placeholder art)
  shots: string[]; // modal screenshots, e.g. ["/projects/nextlevel/1.jpg", ...]
  tone: string; // placeholder colour used until you add a cover
  github?: string;
  liveDemo?: string;
  contribution?: string;
  features?: string[];
}

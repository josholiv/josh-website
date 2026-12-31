/** Single source of truth for static page metadata: social card images, OG/meta descriptions, and home page cards. */

/** Short tagline shown in the footer. */
export const TAGLINE = "PhD student researcher studying the cognitive neuroscience of memory and aging";

export const PAGE_META: Record<string, { title: string; description: string }> = {
  home:      { title: "Josh Olivier",              description: TAGLINE },
  about:     { title: "About",      description: "My background, research interests, and what I'm up to." },
  blog:      { title: "Blog",       description: "" }, // description is built from the top tags, see top-tags.ts
  bookshelf: { title: "Bookshelf",  description: "A list of recent books I've read and some reading stats." },
  "reading-stats": { title: "Reading Stats", description: "Visualize your own reading stats." },
  cv:        { title: "CV",         description: "My academic and professional history." },
  contact:   { title: "Contact",    description: "Get in touch or connect with me on social media." },
};

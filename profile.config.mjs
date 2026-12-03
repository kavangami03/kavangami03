// Everything on the profile comes from this file.
// Edit it, run `npm run build`, then commit. Empty strings are hidden.

export default {
  login: "kavangami03",
  firstName: "Kavan",
  lastName: "Gami",
  role: "Front-end developer",
  company: "Softqube Technologies", // set "" to hide
  location: "", // e.g. "Ahmedabad, India"

  // Hero headline: "I build websites that <accent>"
  headline: "I build websites that",
  headlineAccent: "move.",

  // Typing line in the hero. Keep each under 32 characters.
  typing: [
    "Next.js + React + TypeScript",
    "GSAP & Lenis motion at 60fps",
    "Responsive from 1920px to 320px",
    "Figma to pixel-perfect code",
  ],

  // Rotating seal text: a short one for the hero, a longer one for the contact card.
  seal: "FRONT-END • MOTION • NEXT.JS • ",
  sealLong: "KAVAN GAMI • FRONT-END • MOTION • NEXT.JS • ",

  // Short intro shown as real text under the hero.
  intro:
    "I turn designs into fast, responsive websites with motion that feels designed, not bolted on. Most of my work is Next.js with GSAP and Lenis, deployed on Vercel.",

  // The About code block.
  about: {
    role: "Front-end developer @ Softqube Technologies",
    stack: ["Next.js", "React", "TypeScript", "Tailwind CSS"],
    motion: ["GSAP", "Lenis", "Framer Motion", "Three.js"],
    standards: ["60fps animation", "responsive 1920 → 320", "Core Web Vitals before launch"],
    currently: "building animated Next.js websites",
  },


  // Toolbox marquee. `icon` is a simple-icons slug; motion tools are highlighted.
  stack: [
    [
      { name: "Next.js", icon: "nextdotjs" },
      { name: "React", icon: "react" },
      { name: "TypeScript", icon: "typescript" },
      { name: "Tailwind CSS", icon: "tailwindcss" },
      { name: "JavaScript", icon: "javascript" },
      { name: "HTML5", icon: "html5" },
      { name: "CSS", icon: "css" },
      { name: "Vite", icon: "vite" },
      { name: "Astro", icon: "astro" },
    ],
    [
      { name: "GSAP", icon: "gsap", hot: true },
      { name: "Lenis", icon: null, hot: true },
      { name: "Framer Motion", icon: "framer", hot: true },
      { name: "Three.js", icon: "threedotjs" },
      { name: "Figma", icon: "figma" },
      { name: "WordPress", icon: "wordpress" },
      { name: "Vercel", icon: "vercel" },
      { name: "Git", icon: "git" },
      { name: "GitHub", icon: "github" },
    ],
  ],

  // Contact buttons. Fill these in; empty ones are left out.
  links: {
    website: "",
    linkedin: "", // e.g. "https://www.linkedin.com/in/your-handle"
    email: "", // e.g. "hello@example.com"
    x: "",
  },
};

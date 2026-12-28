# ROOKAXIS — Official Launch & Extension Download Website

Built with **Next.js (App Router, Static Export)**, **TypeScript**, **GSAP + ScrollTrigger**, **Lenis**, **Motion (`motion/react`)**, **Raw WebGL GLSL Topographic Shader**, and a **Procedural 3D Halftone Faceted Chess Knight**.

## Quick Commands

```bash
cd website
npm install

# Start local development server (http://localhost:3000)
npm run dev

# Package root ROOKAXIS MV3 extension into public/downloads/rookaxis-extension.zip & build static site into out/
npm run build

# Preview production static export locally on http://localhost:4173
npm run start
```

## Extension Packaging Rules

- `npm run package:ext` (automatically run before `npm run build`) bundles the unpacked ROOKAXIS Chrome Manifest V3 extension into `public/downloads/rookaxis-extension.zip` along with SHA-256 metadata in `public/downloads/package-meta.json`.
- Store marketing assets in `../docs/chrome-web-store/` and `../rookaxis-chrome-webstore-kit/` are strictly excluded from the runtime extension `.zip`.

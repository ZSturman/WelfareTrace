/// <reference types="vite/client" />

// Allow importing arbitrary asset files as URL strings via `?url`.
// Vite handles this at build time; the type declaration just keeps
// TypeScript happy about the import path.
declare module '*.csv?url' {
  const src: string;
  export default src;
}

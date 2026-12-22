import { treaty } from "@elysiajs/eden";
// `import type` is erased at build time: no back-end code ends up in the bundle.
import type { App } from "@portfolio/api";

export const api = treaty<App>(window.location.origin);

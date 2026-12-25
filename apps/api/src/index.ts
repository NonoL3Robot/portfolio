import { createServer } from "./server";

const port = Number(process.env.PORT ?? 3000);

// WEB_DIST is set in the Docker image; in development Vite serves the front.
const server = await createServer(process.env.WEB_DIST);

server.listen(port);

console.log(`Server listening on http://localhost:${port}`);

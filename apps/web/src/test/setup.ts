import { afterEach } from "bun:test";
import { cleanup } from "@testing-library/react";

// RTL only auto-cleans when `afterEach` is a global, which it is not in bun:test.
afterEach(() => {
  cleanup();
});

import { GlobalRegistrator } from "@happy-dom/global-registrator";

// element.ts chooses its HTMLElement base at module evaluation, before beforeAll.
if (typeof document === "undefined") GlobalRegistrator.register();

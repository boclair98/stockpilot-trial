import { preview } from "./serve.mjs";
await preview(Number(process.env.PORT || 8080), true, "0.0.0.0");

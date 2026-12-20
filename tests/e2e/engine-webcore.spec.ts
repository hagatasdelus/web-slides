import { test } from "./fixtures.ts";

import { defineCoreFlow } from "./engine-flow.ts";

test.use({ browserName: "webkit" });

defineCoreFlow();

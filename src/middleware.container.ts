import {
  tokenService,
  sessionService,
} from "./infrastructure/services/infrastructure.services.index.js";

import {
  tokenManagementApplicationService,
  userApplicationService,
} from "./container.js";

import tokenExtractorMiddleware from "./middlewares/token.extractor.middleware.js";
import accessCheckerMiddleware from "./middlewares/access.checker.middleware.js";
import config from "./infrastructure/config/env.index.js";

const extractorMiddleware = tokenExtractorMiddleware(tokenService);

const AccessCheckerMiddleware = accessCheckerMiddleware(
  userApplicationService,
  tokenManagementApplicationService,
  sessionService,
  config.REFRESH_TOKEN_EXPIRE_TIME,
);

export { extractorMiddleware, AccessCheckerMiddleware };

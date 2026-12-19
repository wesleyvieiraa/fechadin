import { Redis } from "ioredis";

import { env } from "./env";

/** Conexão Redis compartilhada; `maxRetriesPerRequest: null` é exigido pelo BullMQ. */
export const redis = new Redis(env.REDIS_URL, { maxRetriesPerRequest: null, lazyConnect: true });

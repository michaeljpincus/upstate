var __defProp = Object.defineProperty;
var __name = (target, value) => __defProp(target, "name", { value, configurable: true });

// src/index.js
var NUMBER_OF_COUNTIES = 62;
var OUTSIDE_NY = 62;
var src_default = {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (request.method === "OPTIONS") {
      return answerPreflight();
    }
    if (url.pathname === "/results" && request.method === "GET") {
      return handleResults(env);
    }
    if (url.pathname === "/vote" && request.method === "POST") {
      return handleVote(request, env);
    }
    return sendJson({ error: "Not found" }, 404);
  }
};
async function handleResults(env) {
  try {
    const tallies = await loadAllTallies(env);
    return sendJson({ tallies }, 200);
  } catch (error) {
    return sendJson({ error: "The database is busy. Please try again later." }, 503);
  }
}
__name(handleResults, "handleResults");
async function handleVote(request, env) {
  let vote;
  try {
    vote = await request.json();
  } catch (error) {
    return sendJson({ error: "The vote must be sent as JSON." }, 400);
  }
  const problem = findProblemWithVote(vote);
  if (problem !== null) {
    return sendJson({ error: problem }, 400);
  }
  let sql = "UPDATE tallies SET voters = voters + 1";
  for (let i = 0; i < vote.counties.length; i++) {
    const countyId = vote.counties[i];
    sql = sql + ", c" + countyId + " = c" + countyId + " + 1";
  }
  sql = sql + " WHERE origin = ?";
  try {
    await env.DB.prepare(sql).bind(vote.origin).run();
    const tallies = await loadAllTallies(env);
    return sendJson({ tallies }, 200);
  } catch (error) {
    return sendJson({ error: "The database is busy. Please try again later." }, 503);
  }
}
__name(handleVote, "handleVote");
function findProblemWithVote(vote) {
  if (typeof vote !== "object" || vote === null) {
    return "The vote must be an object.";
  }
  if (!isWholeNumberBetween(vote.origin, 0, OUTSIDE_NY)) {
    return "origin must be a whole number from 0 to 62.";
  }
  if (!Array.isArray(vote.counties)) {
    return "counties must be a list.";
  }
  if (vote.counties.length === 0) {
    return "Pick at least one county.";
  }
  if (vote.counties.length > NUMBER_OF_COUNTIES) {
    return "Too many counties.";
  }
  const alreadySeen = [];
  for (let i = 0; i < NUMBER_OF_COUNTIES; i++) {
    alreadySeen.push(false);
  }
  for (let i = 0; i < vote.counties.length; i++) {
    const countyId = vote.counties[i];
    if (!isWholeNumberBetween(countyId, 0, NUMBER_OF_COUNTIES - 1)) {
      return "Every county must be a whole number from 0 to 61.";
    }
    if (alreadySeen[countyId]) {
      return "The same county was listed twice.";
    }
    alreadySeen[countyId] = true;
  }
  return null;
}
__name(findProblemWithVote, "findProblemWithVote");
function isWholeNumberBetween(value, min, max) {
  if (!Number.isInteger(value)) {
    return false;
  }
  if (value < min || value > max) {
    return false;
  }
  return true;
}
__name(isWholeNumberBetween, "isWholeNumberBetween");
async function loadAllTallies(env) {
  const result = await env.DB.prepare("SELECT * FROM tallies ORDER BY origin").all();
  const rows = result.results;
  const tallies = [];
  for (let r = 0; r < rows.length; r++) {
    const row = rows[r];
    const counts = [];
    for (let i = 0; i < NUMBER_OF_COUNTIES; i++) {
      counts.push(row["c" + i]);
    }
    tallies.push({ origin: row.origin, voters: row.voters, counts });
  }
  return tallies;
}
__name(loadAllTallies, "loadAllTallies");
function sendJson(data, status) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json",
      "Access-Control-Allow-Origin": "*"
    }
  });
}
__name(sendJson, "sendJson");
function answerPreflight() {
  return new Response(null, {
    status: 204,
    // 204 = "OK, nothing else to say"
    headers: {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type",
      "Access-Control-Max-Age": "86400"
      // browsers may remember this answer for a day
    }
  });
}
__name(answerPreflight, "answerPreflight");

// ../../../../.npm/_npx/32026684e21afda6/node_modules/wrangler/templates/middleware/middleware-ensure-req-body-drained.ts
var drainBody = /* @__PURE__ */ __name(async (request, env, _ctx, middlewareCtx) => {
  try {
    return await middlewareCtx.next(request, env);
  } finally {
    try {
      if (request.body !== null && !request.bodyUsed) {
        const reader = request.body.getReader();
        while (!(await reader.read()).done) {
        }
      }
    } catch (e) {
      console.error("Failed to drain the unused request body.", e);
    }
  }
}, "drainBody");
var middleware_ensure_req_body_drained_default = drainBody;

// ../../../../.npm/_npx/32026684e21afda6/node_modules/wrangler/templates/middleware/middleware-miniflare3-json-error.ts
function reduceError(e) {
  return {
    name: e?.name,
    message: e?.message ?? String(e),
    stack: e?.stack,
    cause: e?.cause === void 0 ? void 0 : reduceError(e.cause)
  };
}
__name(reduceError, "reduceError");
var jsonError = /* @__PURE__ */ __name(async (request, env, _ctx, middlewareCtx) => {
  try {
    return await middlewareCtx.next(request, env);
  } catch (e) {
    const error = reduceError(e);
    const body = JSON.stringify(error);
    const headers = {
      "Content-Type": "application/json",
      "MF-Experimental-Error-Stack": "true"
    };
    const encoded = encodeURIComponent(body);
    if (encoded.length <= 8192) {
      headers["MF-Experimental-Error-Stack-Payload"] = encoded;
    }
    return new Response(body, { status: 500, headers });
  }
}, "jsonError");
var middleware_miniflare3_json_error_default = jsonError;

// .wrangler/tmp/bundle-AgyfYm/middleware-insertion-facade.js
var __INTERNAL_WRANGLER_MIDDLEWARE__ = [
  middleware_ensure_req_body_drained_default,
  middleware_miniflare3_json_error_default
];
var middleware_insertion_facade_default = src_default;

// ../../../../.npm/_npx/32026684e21afda6/node_modules/wrangler/templates/middleware/common.ts
var __facade_middleware__ = [];
function __facade_register__(...args) {
  __facade_middleware__.push(...args.flat());
}
__name(__facade_register__, "__facade_register__");
function __facade_invokeChain__(request, env, ctx, dispatch, middlewareChain) {
  const [head, ...tail] = middlewareChain;
  const middlewareCtx = {
    dispatch,
    next(newRequest, newEnv) {
      return __facade_invokeChain__(newRequest, newEnv, ctx, dispatch, tail);
    }
  };
  return head(request, env, ctx, middlewareCtx);
}
__name(__facade_invokeChain__, "__facade_invokeChain__");
function __facade_invoke__(request, env, ctx, dispatch, finalMiddleware) {
  return __facade_invokeChain__(request, env, ctx, dispatch, [
    ...__facade_middleware__,
    finalMiddleware
  ]);
}
__name(__facade_invoke__, "__facade_invoke__");

// .wrangler/tmp/bundle-AgyfYm/middleware-loader.entry.ts
var __Facade_ScheduledController__ = class ___Facade_ScheduledController__ {
  constructor(scheduledTime, cron, noRetry) {
    this.scheduledTime = scheduledTime;
    this.cron = cron;
    this.#noRetry = noRetry;
  }
  scheduledTime;
  cron;
  static {
    __name(this, "__Facade_ScheduledController__");
  }
  #noRetry;
  noRetry() {
    if (!(this instanceof ___Facade_ScheduledController__)) {
      throw new TypeError("Illegal invocation");
    }
    this.#noRetry();
  }
};
function wrapExportedHandler(worker) {
  if (__INTERNAL_WRANGLER_MIDDLEWARE__ === void 0 || __INTERNAL_WRANGLER_MIDDLEWARE__.length === 0) {
    return worker;
  }
  for (const middleware of __INTERNAL_WRANGLER_MIDDLEWARE__) {
    __facade_register__(middleware);
  }
  const fetchDispatcher = /* @__PURE__ */ __name(function(request, env, ctx) {
    if (worker.fetch === void 0) {
      throw new Error("Handler does not export a fetch() function.");
    }
    return worker.fetch(request, env, ctx);
  }, "fetchDispatcher");
  return {
    ...worker,
    fetch(request, env, ctx) {
      const dispatcher = /* @__PURE__ */ __name(function(type, init) {
        if (type === "scheduled" && worker.scheduled !== void 0) {
          const controller = new __Facade_ScheduledController__(
            Date.now(),
            init.cron ?? "",
            () => {
            }
          );
          return worker.scheduled(controller, env, ctx);
        }
      }, "dispatcher");
      return __facade_invoke__(request, env, ctx, dispatcher, fetchDispatcher);
    }
  };
}
__name(wrapExportedHandler, "wrapExportedHandler");
function wrapWorkerEntrypoint(klass) {
  if (__INTERNAL_WRANGLER_MIDDLEWARE__ === void 0 || __INTERNAL_WRANGLER_MIDDLEWARE__.length === 0) {
    return klass;
  }
  for (const middleware of __INTERNAL_WRANGLER_MIDDLEWARE__) {
    __facade_register__(middleware);
  }
  return class extends klass {
    #fetchDispatcher = /* @__PURE__ */ __name((request, env, ctx) => {
      this.env = env;
      this.ctx = ctx;
      if (super.fetch === void 0) {
        throw new Error("Entrypoint class does not define a fetch() function.");
      }
      return super.fetch(request);
    }, "#fetchDispatcher");
    #dispatcher = /* @__PURE__ */ __name((type, init) => {
      if (type === "scheduled" && super.scheduled !== void 0) {
        const controller = new __Facade_ScheduledController__(
          Date.now(),
          init.cron ?? "",
          () => {
          }
        );
        return super.scheduled(controller);
      }
    }, "#dispatcher");
    fetch(request) {
      return __facade_invoke__(
        request,
        this.env,
        this.ctx,
        this.#dispatcher,
        this.#fetchDispatcher
      );
    }
  };
}
__name(wrapWorkerEntrypoint, "wrapWorkerEntrypoint");
var WRAPPED_ENTRY;
if (typeof middleware_insertion_facade_default === "object") {
  WRAPPED_ENTRY = wrapExportedHandler(middleware_insertion_facade_default);
} else if (typeof middleware_insertion_facade_default === "function") {
  WRAPPED_ENTRY = wrapWorkerEntrypoint(middleware_insertion_facade_default);
}
var middleware_loader_entry_default = WRAPPED_ENTRY;
export {
  __INTERNAL_WRANGLER_MIDDLEWARE__,
  middleware_loader_entry_default as default
};
//# sourceMappingURL=index.js.map

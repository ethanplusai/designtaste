import { accountPrefix, digest, nonce, open, redis, seal, fail } from "./accounts.js";

const lifetime = 90 * 86400;
const accessKey = (id) => accountPrefix + "mcp:access:" + id;

// One active credential per account. The stored digest is not a credential.
// Authenticated encryption rejects invented tokens before any KV request.
export async function manageAccess(id, action) {
  const key = accessKey(id);
  if (action === "disconnect") {
    await redis("DEL", key);
    return { active: false };
  }
  if (action === "status") return { active: !!(await redis("EXISTS", key)) };
  if (action !== "connect") fail(400, "Unknown MCP action.");
  const expires = Date.now() + lifetime * 1000;
  const raw = seal("mcp-access-v1", { id, expires, random: nonce() });
  const token = "dtm_" + Buffer.from(raw, "base64").toString("base64url");
  if ((await redis("SET", key, digest(token), "EX", lifetime, "NX")) !== "OK")
    fail(409, "Disconnect your current MCP token before creating another.");
  return { active: true, token, expires };
}
export function identity(req) {
  const token = /^Bearer (dtm_[\w-]{100,300})$/i.exec(
    req.headers?.authorization || "",
  )?.[1];
  if (!token || !process.env.DT_ACCOUNT_KEY) return null;
  try {
    const { id, expires } = open(
      "mcp-access-v1",
      Buffer.from(token.slice(4), "base64url").toString("base64"),
    );
    if (expires > Date.now() && /^[1-9]\d{0,15}$/.test(id))
      return { id, hash: digest(token) };
  } catch {}
  return null;
}

// Counters belong to the account, not the credential. Count batch members
// separately, and don't let failed authentication consume anyone's quota.
const charge = `
if redis.call("GET",KEYS[1]) ~= ARGV[1] then return -1 end
local cost=tonumber(ARGV[2])
if tonumber(redis.call("GET",KEYS[3]) or "0")+cost>1000 then return tonumber(ARGV[4]) end
if tonumber(redis.call("GET",KEYS[2]) or "0")+cost>60 then return tonumber(ARGV[3]) end
for i=2,3 do
 redis.call("INCRBY",KEYS[i],cost)
 redis.call("EXPIRE",KEYS[i],tonumber(ARGV[i+1])+1)
end
return 0`;
export async function authorize({ id, hash }, cost) {
  const now = Math.floor(Date.now() / 1000);
  const countKey = (period) =>
    accountPrefix + "mcp:quota:" + id + ":" + period + ":" + Math.floor(now / period);
  const result = await redis(
    "EVAL",
    charge,
    3,
    accessKey(id),
    countKey(60),
    countKey(86400),
    hash,
    cost,
    60 - (now % 60),
    86400 - (now % 86400),
  );
  if (!Number.isInteger(result)) throw Error();
  return result;
}

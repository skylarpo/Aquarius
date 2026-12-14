import { createHmac } from "node:crypto";
const env = process.env,
  url = env.UPSTASH_REDIS_REST_URL || env.KV_REST_API_URL,
  token = env.UPSTASH_REDIS_REST_TOKEN || env.KV_REST_API_TOKEN;
async function redis(...args) {
  const res = await fetch(url, {
    method: "POST",
    headers: {
      Authorization: "Bearer " + token,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(args),
  });
  const { result, error } = await res.json();
  if (!res.ok || error) throw Error();
  return result;
}
const script = `
local day=redis.call('hget',KEYS[1],'date')
if not day then
 day=ARGV[1]
 redis.call('hset',KEYS[1],'date',day)
 redis.call('expire',KEYS[1],172800)
 redis.call('zadd','aq:dates',ARGV[2],day)
 for _,k in ipairs({'all',day}) do
 redis.call('hincrby','aq:'..k,'visits',1)
 if redis.call('sadd','aq:users:'..k,ARGV[3])==1 then redis.call('hincrby','aq:'..k,'users',1) end
 end
 redis.call('expire','aq:users:'..day,259200)
end
local diff=tonumber(ARGV[4])-tonumber(redis.call('hget',KEYS[1],'seconds') or 0)
if diff>0 then
 redis.call('hset',KEYS[1],'seconds',ARGV[4])
 for _,k in ipairs({'all',day}) do redis.call('hincrby','aq:'..k,'seconds',diff) end
end
return 1`;
export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (!url || !token) return res.status(503).json({ configured: false });
  try {
    if (req.method === "POST") {
      if (req.headers["sec-fetch-site"] === "cross-site")
        return res.status(403).end();
      let { visitor, session, seconds } = req.body || {};
      if (
        ![visitor, session].every(
          (x) => typeof x === "string" && /^[a-f0-9-]{36}$/i.test(x),
        ) ||
        !Number.isInteger(seconds) ||
        seconds < 0 ||
        seconds > 172800
      )
        return res.status(400).end();
      const date = new Date(Date.now() + 28800000).toISOString().slice(0, 10);
      await redis(
        "EVAL",
        script,
        1,
        "aq:s:" + session,
        date,
        date.replaceAll("-", ""),
        createHmac("sha256", token).update(visitor).digest("hex"),
        seconds,
      );
      return res.status(204).end();
    }
    if (req.method !== "GET") return res.status(405).end();
    const rows = await redis(
      "EVAL",
      `
local dates=redis.call('zrevrange','aq:dates',0,29)
table.insert(dates,1,'all')
local out={}
for _,day in ipairs(dates) do
local a=redis.call('hmget','aq:'..day,'visits','users','seconds')
table.insert(out,{day,a[1] or '0',a[2] or '0',a[3] or '0'})
end
return out`,
      0,
    );
    let [total, ...days] = rows.map(([d, v, u, t]) => [
      d,
      +v,
      +u,
      Math.round(t / (+v || 1)),
    ]);
    return res.json({ total: total.slice(1), days });
  } catch {
    return res.status(502).json({ error: "storage unavailable" });
  }
}

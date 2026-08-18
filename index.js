export const name = "balance";
export const inject = ["commands"];

const DEFAULT_API_KEY_ENV = "DEEPSEEK_API_KEY";
const PUBLIC_BASE_URL = "https://api.deepseek.com";

async function resolveApiKey(ctx) {
  const credentials = ctx.get("credentials");
  if (credentials !== void 0) {
    const hit = await credentials.resolve(DEFAULT_API_KEY_ENV);
    if (hit !== void 0) return hit.value;
  }
  return undefined;
}

async function fetchBalance(apiKey) {
  const response = await fetch(`${PUBLIC_BASE_URL}/user/balance`, {
    headers: { Authorization: `Bearer ${apiKey}` },
  });
  if (!response.ok) {
    throw new Error(`余额接口请求失败（HTTP ${response.status}）`);
  }
  return response.json();
}

function formatBalance(data) {
  const infos = data.balance_infos ?? [];
  if (infos.length === 0) return "（无余额信息）";
  return infos
    .map((info) => {
      const granted = info.granted_balance ?? "0";
      const topped = info.topped_up_balance ?? "0";
      return `${info.currency} ${info.total_balance}（赠送 ${granted} / 充值 ${topped}）`;
    })
    .join("  ·  ");
}

/**
 * 查询余额，返回 { balance, error } 纯文本结果。
 * 不写会话日志、不依赖投影——余额是账户级、与单个会话无关，
 * 且会话日志里的 out-of-repo 事件（如 balance/change）会破坏会话恢复，
 * 因此这里只做一次性查询，由调用方决定如何展示。
 */
async function queryBalance(ctx) {
  const apiKey = await resolveApiKey(ctx);
  if (apiKey === undefined) {
    return { balance: null, error: "未找到 DEEPSEEK_API_KEY，请先在设置 → 模型 中配置 API Key。" };
  }
  try {
    const data = await fetchBalance(apiKey);
    if (data.is_available !== true) {
      return { balance: null, error: "当前账户余额不可用（is_available 为 false）。" };
    }
    return { balance: formatBalance(data), error: null };
  } catch (error) {
    return {
      balance: null,
      error: `查询余额失败：${error instanceof Error ? error.message : String(error)}`,
    };
  }
}

export function apply(ctx) {
  ctx.commands.register({
    name: "balance",
    description: "查询当前 DeepSeek API Key 对应账号的账户余额",
    handler: async () => {
      const { balance, error } = await queryBalance(ctx);
      if (error !== null) return { kind: "error", text: error };
      return { kind: "success", text: balance };
    },
  });
}

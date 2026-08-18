import z from "zod";

export const name = "balance";
export const inject = ["commands"];

const DEFAULT_API_KEY_ENV = "DEEPSEEK_API_KEY";
const PUBLIC_BASE_URL = "https://api.deepseek.com";

// 投影 schema：{ balance: string|null, error: string|null } | null（null 表示尚未查询）
const balanceProjectionSchema = z
  .object({
    balance: z.string().nullable(),
    error: z.string().nullable(),
  })
  .strict()
  .nullable();

/** 折叠 balance/change 事件 → 最新余额/错误状态。 */
function applyBalanceProjection(state, event) {
  if (event.type !== "balance/change") return state;
  return {
    balance: typeof event.data.balance === "string" ? event.data.balance : null,
    error: typeof event.data.error === "string" ? event.data.error : null,
  };
}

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

export function apply(ctx) {
  // 注册 balance 投影（sessionProjections 为可选服务，存在时才注册）
  ctx.inject(["sessionProjections"], (projectionCtx) => {
    projectionCtx.sessionProjections.register({
      key: "balance",
      schema: balanceProjectionSchema,
      init: () => null,
      apply: applyBalanceProjection,
      view: (state) => state,
      stateVersion: 1,
    });
  });

  ctx.commands.register({
    name: "balance",
    description: "查询当前 DeepSeek API Key 对应账号的账户余额",
    handler: async (invocation) => {
      const session = invocation.agent?.session;
      const push = (data) => {
        if (session !== undefined) session.append("balance/change", data);
      };

      const apiKey = await resolveApiKey(ctx);
      if (apiKey === undefined) {
        push({ balance: null, error: "未找到 DEEPSEEK_API_KEY，请先在设置 → 模型 中配置 API Key。" });
        return { kind: "success" };
      }
      try {
        const data = await fetchBalance(apiKey);
        if (data.is_available !== true) {
          push({ balance: null, error: "当前账户余额不可用（is_available 为 false）。" });
          return { kind: "success" };
        }
        push({ balance: formatBalance(data), error: null });
        return { kind: "success" };
      } catch (error) {
        push({
          balance: null,
          error: `查询余额失败：${error instanceof Error ? error.message : String(error)}`,
        });
        return { kind: "success" };
      }
    },
  });
}

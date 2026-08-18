window.__ModuleLoader__.load({
  id: "dsh-balance-view",
  factory: (require) => {
    var module = { exports: {} };
    var exports = module.exports;
    Object.defineProperty(exports, Symbol.toStringTag, { value: "Module" });
    let react = require("react");
    let jsx = require("react/jsx-runtime");

    // 轮询间隔（毫秒）：面板可见期间的兜底刷新，避免长时间无对话时余额过期。
    // 会话后的即时刷新已覆盖「对话中实时」，此处仅作低频兜底。
    const POLL_INTERVAL_MS = 300_000;

    // 内联样式（复用 dsh 的 design-token 变量，跟随主题）
    const css = ".dsh-balance-dock{box-sizing:border-box;width:100%;max-width:calc(var(--dsh-composer-card-max-width, 800px) - 2 * var(--dsh-composer-dock-inset, 8px));margin:0 auto;padding:0 var(--dsh-composer-dock-inset, 8px);flex:none}.dsh-balance-bar{border:1px solid var(--dsw-alias-border-l1);background:var(--dsw-specific-tip);border-radius:12px;align-items:center;gap:10px;height:36px;margin:0 auto;padding:4px 5px 4px 12px;display:flex}.dsh-balance-label{color:var(--dsw-alias-label-tertiary);flex:none;font-size:12px;font-weight:500}.dsh-balance-text{min-width:0;color:var(--dsw-alias-label-primary);text-overflow:ellipsis;white-space:nowrap;flex:1;font-size:13px;overflow:hidden}.dsh-balance-error{min-width:0;color:var(--dsw-alias-state-error-primary);text-overflow:ellipsis;white-space:nowrap;flex:1;font-size:12px;overflow:hidden}.dsh-balance-actions{flex:none;display:inline-flex;align-items:center;gap:2px}.dsh-balance-btn{width:28px;height:28px;color:var(--dsw-alias-label-tertiary);cursor:pointer;background:0 0;border:none;border-radius:999px;justify-content:center;align-items:center;padding:0;display:inline-flex;font-size:16px;line-height:1;flex:none}.dsh-balance-btn:hover{background:var(--dsw-alias-interactive-bg-hover);color:var(--dsw-alias-label-secondary)}.dsh-balance-btn:disabled{cursor:default;opacity:.5}.dsh-balance-btn:disabled:hover{background:0 0;color:var(--dsw-alias-label-tertiary)}.dsh-balance-spin{display:inline-block;animation:dsh-balance-spin 1s linear infinite}@keyframes dsh-balance-spin{to{transform:rotate(360deg)}}";
    const tagId = "dsh-balance-view/balance.css";
    if (typeof document !== "undefined" && document.querySelector("style[data-plugin-css=" + JSON.stringify(tagId) + "]") === null) {
      const tag = document.createElement("style");
      tag.dataset.plugin = "dsh-balance-view";
      tag.dataset.pluginCss = tagId;
      tag.textContent = css;
      document.head.appendChild(tag);
    }

    /** 刷新图标：loading 时旋转。 */
    function RefreshIcon({ spinning }) {
      return jsx.jsx("svg", {
        className: spinning ? "dsh-balance-spin" : undefined,
        viewBox: "0 0 16 16",
        width: "15",
        height: "15",
        "aria-hidden": true,
        children: jsx.jsx("path", {
          fill: "currentColor",
          d: "M8 2.5a5.5 5.5 0 1 0 5.334 4.17.75.75 0 1 0-1.45.378A4 4 0 1 1 8 4V5.5a.25.25 0 0 0 .4.2l2.5-2a.25.25 0 0 0 0-.4l-2.5-2A.25.25 0 0 0 8 1.5z"
        })
      });
    }

    function BalanceBar({ text, error, loading, onRefresh, onClose }) {
      const value = error != null ? error : text;
      return jsx.jsx("div", { className: "dsh-balance-dock", children:
        jsx.jsx("div", { className: "dsh-balance-bar", children: [
          jsx.jsx("span", { className: "dsh-balance-label", children: "账户余额" }),
          jsx.jsx("span", { className: error != null ? "dsh-balance-error" : "dsh-balance-text", children: value }),
          jsx.jsx("span", { className: "dsh-balance-actions", children: [
            jsx.jsx("button", {
              className: "dsh-balance-btn",
              type: "button",
              "aria-label": "刷新余额",
              title: "刷新余额",
              disabled: loading === true || onRefresh === undefined,
              onClick: onRefresh,
              children: jsx.jsx(RefreshIcon, { spinning: loading === true })
            }),
            jsx.jsx("button", {
              className: "dsh-balance-btn",
              type: "button",
              "aria-label": "关闭",
              title: "关闭",
              onClick: onClose,
              children: "×"
            })
          ]})
        ]})
      });
    }

    /**
     * Dock 适配器：余额由组件本地 state 持有，不再依赖会话日志投影。
     * 四种触发：面板挂载时查一次；手动点 ⟳；会话 running true→false（回合结束）时；
     * 面板可见期间每 POLL_INTERVAL_MS 兜底轮询。
     * loading 仅在手动刷新时显示（避免自动刷新频繁闪烁）。
     */
    function BalanceDock({ useSession, onRefresh }) {
      const running = useSession((s) => s.running);
      const [text, setText] = react.useState(null);
      const [error, setError] = react.useState(null);
      const [refreshing, setRefreshing] = react.useState(false);
      const [dismissed, setDismissed] = react.useState(false);
      const prevRunningRef = react.useRef(running);

      const refresh = react.useCallback(async (manual) => {
        if (onRefresh === undefined) return;
        if (manual) setRefreshing(true);
        try {
          const result = await onRefresh();
          if (result === undefined) return;
          if (result.error != null) {
            setError(result.error);
            setText(null);
          } else {
            setText(result.text);
            setError(null);
          }
        } finally {
          if (manual) setRefreshing(false);
        }
      }, [onRefresh]);

      // 会话回合结束（running true→false 下降沿）时自动刷新；面板关闭则不刷新。
      react.useEffect(() => {
        const prev = prevRunningRef.current;
        prevRunningRef.current = running;
        if (prev === true && running === false && !dismissed) {
          void refresh(false);
        }
      }, [running, refresh, dismissed]);

      // 面板可见期间：挂载即查一次，然后低频兜底轮询。
      react.useEffect(() => {
        if (dismissed || onRefresh === undefined) return;
        void refresh(false);
        const timer = setInterval(() => refresh(false), POLL_INTERVAL_MS);
        return () => clearInterval(timer);
      }, [dismissed, onRefresh, refresh]);

      if (dismissed || (text == null && error == null)) return null;
      return jsx.jsx(BalanceBar, {
        text,
        error,
        loading: refreshing,
        onRefresh: () => refresh(true),
        onClose: () => setDismissed(true)
      });
    }

    const inject = ["slots"];

    function apply(ctx) {
      ctx.slots.inject("conversation.input.dock", () => ctx.slots.register({
        name: "conversation.input.dock",
        id: "balance",
        order: 30,
        // 通过 inject factory 提供 onRefresh：调用 host 的 /balance 命令并提取返回文本。
        // remote.commands 为可选服务：缺席时 onRefresh 为 undefined，面板不渲染刷新入口。
        inject: (sessionId) => {
          const commands = ctx.get("remote.commands");
          if (commands === void 0 || sessionId === void 0) return {};
          return {
            onRefresh: async () => {
              try {
                const res = await commands.execute(sessionId, "/balance");
                if (res !== undefined && res.ok === true && res.value !== undefined && res.value.result !== undefined) {
                  const r = res.value.result;
                  if (r.kind === "error") return { text: null, error: r.text };
                  return { text: r.text ?? null, error: null };
                }
                if (res !== undefined && res.ok === false && res.error !== undefined) {
                  return { text: null, error: `查询余额失败：${res.error.message ?? res.error.code ?? "未知错误"}` };
                }
                return { text: null, error: "查询余额失败：命令未返回有效结果。" };
              } catch (e) {
                return { text: null, error: `查询余额失败：${e instanceof Error ? e.message : String(e)}` };
              }
            }
          };
        }
      }, BalanceDock));
    }

    exports.BalanceBar = BalanceBar;
    exports.BalanceDock = BalanceDock;
    exports.apply = apply;
    exports.inject = inject;
    return module.exports;
  }
});

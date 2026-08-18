window.__ModuleLoader__.load({
  id: "dsh-balance-panel",
  factory: (require) => {
    var module = { exports: {} };
    var exports = module.exports;
    Object.defineProperty(exports, Symbol.toStringTag, { value: "Module" });
    let react = require("react");
    let jsx = require("react/jsx-runtime");

    // 内联样式（复用 dsh 的 design-token 变量，跟随主题）
    const css = ".dsh-balance-dock{box-sizing:border-box;width:100%;max-width:calc(var(--dsh-composer-card-max-width, 800px) - 2 * var(--dsh-composer-dock-inset, 8px));margin:0 auto;padding:0 var(--dsh-composer-dock-inset, 8px);flex:none}.dsh-balance-bar{border:1px solid var(--dsw-alias-border-l1);background:var(--dsw-specific-tip);border-radius:12px;align-items:center;gap:10px;height:36px;margin:0 auto;padding:4px 5px 4px 12px;display:flex}.dsh-balance-label{color:var(--dsw-alias-label-tertiary);flex:none;font-size:12px;font-weight:500}.dsh-balance-text{min-width:0;color:var(--dsw-alias-label-primary);text-overflow:ellipsis;white-space:nowrap;flex:1;font-size:13px;overflow:hidden}.dsh-balance-error{min-width:0;color:var(--dsw-alias-state-error-primary);text-overflow:ellipsis;white-space:nowrap;flex:1;font-size:12px;overflow:hidden}.dsh-balance-close{width:28px;height:28px;color:var(--dsw-alias-label-tertiary);cursor:pointer;background:0 0;border:none;border-radius:999px;justify-content:center;align-items:center;padding:0;display:inline-flex;font-size:16px;line-height:1;flex:none}.dsh-balance-close:hover{background:var(--dsw-alias-interactive-bg-hover);color:var(--dsw-alias-label-secondary)}";
    const tagId = "dsh-balance-panel/balance.css";
    if (typeof document !== "undefined" && document.querySelector("style[data-plugin-css=" + JSON.stringify(tagId) + "]") === null) {
      const tag = document.createElement("style");
      tag.dataset.plugin = "dsh-balance-panel";
      tag.dataset.pluginCss = tagId;
      tag.textContent = css;
      document.head.appendChild(tag);
    }

    function BalanceBar({ balance, error, onClose }) {
      const text = error != null ? error : balance;
      return jsx.jsx("div", { className: "dsh-balance-dock", children:
        jsx.jsx("div", { className: "dsh-balance-bar", children: [
          jsx.jsx("span", { className: "dsh-balance-label", children: "账户余额" }),
          jsx.jsx("span", { className: error != null ? "dsh-balance-error" : "dsh-balance-text", children: text }),
          jsx.jsx("button", { className: "dsh-balance-close", type: "button", "aria-label": "关闭", onClick: onClose, children: "×" })
        ]})
      });
    }

    /** Dock 适配器：读 balance 投影；null 或已本地关闭则不渲染。 */
    function BalanceDock({ useProjection }) {
      const projection = useProjection("balance");
      const [dismissed, setDismissed] = react.useState(false);
      react.useEffect(() => { setDismissed(false); }, [projection]);
      if (dismissed || projection == null) return null;
      return jsx.jsx(BalanceBar, {
        balance: projection.balance,
        error: projection.error,
        onClose: () => setDismissed(true)
      });
    }

    const inject = ["slots"];

    function apply(ctx) {
      ctx.slots.inject("conversation.input.dock", () => ctx.slots.register({
        name: "conversation.input.dock",
        id: "balance",
        order: 30
      }, BalanceDock));
    }

    exports.BalanceBar = BalanceBar;
    exports.BalanceDock = BalanceDock;
    exports.apply = apply;
    exports.inject = inject;
    return module.exports;
  }
});

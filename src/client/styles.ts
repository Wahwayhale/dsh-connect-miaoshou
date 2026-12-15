/** 卡片内局部样式，随设置页挂载和卸载。颜色取自当前 DSH 主题。 */
export const MIAOSHOU_CARD_CSS = `
.msq-card {
  --msq-muted: var(--dsw-alias-label-secondary);
  --msq-line: var(--dsw-alias-border-l1);
  --msq-accent: var(--dsw-alias-brand-primary);
  --msq-hover: var(--dsw-alias-bg-layer-2);
  display: flex; flex-direction: column; min-width: 0; gap: 18px;
  color: var(--dsw-alias-label-primary); font-size: 13px; line-height: 1.55;
  font-variant-numeric: tabular-nums; overflow-wrap: anywhere;
}
.msq-title { font-weight: 600; font-size: 16px; }
.msq-section { display: flex; flex-direction: column; gap: 10px; min-width: 0; }
.msq-section + .msq-section { padding-top: 16px; border-top: 1px solid var(--msq-line); }
.msq-section-title, .msq-row-head, .msq-row-foot {
  display: flex; align-items: baseline; justify-content: space-between; flex-wrap: wrap; gap: 4px 10px;
}
.msq-section-title { font-size: 14px; font-weight: 600; }
.msq-count, .msq-badge {
  color: var(--msq-muted); background: var(--msq-hover); border-radius: 6px;
  padding: 1px 7px; font-size: 11px; font-weight: 500;
}
.msq-count { font-size: 12px; }
.msq-note, .msq-figure-sub, .msq-meta, .msq-model-desc { color: var(--msq-muted); font-size: 12px; }
.msq-note a { color: var(--msq-accent); text-decoration: underline; }
.msq-figure { font-size: 26px; font-weight: 600; line-height: 1.25; }
.msq-row { display: flex; flex-direction: column; gap: 6px; }
.msq-label { font-weight: 500; }
.msq-state, .msq-actions { display: flex; gap: 8px; align-items: center; }
.msq-actions { flex-wrap: wrap; }
.msq-dot { width: 8px; height: 8px; border-radius: 50%; flex: none; background: var(--dsw-alias-state-success-primary); }
.msq-dot.msq-warn { background: var(--dsw-alias-state-warn-primary); }
.msq-dot.msq-bad { background: var(--dsw-alias-state-error-primary); }
.msq-btn, .msq-input {
  border: 1px solid var(--dsw-alias-border-l2); color: inherit; background: var(--dsw-alias-bg-layer-1);
  border-radius: 8px; padding: 6px 11px; font: inherit; box-sizing: border-box;
}
.msq-btn { cursor: pointer; font-size: 12px; font-weight: 500; min-height: 30px; }
.msq-btn:hover:not(:disabled), .msq-model:hover { background: var(--msq-hover); }
.msq-btn.msq-primary { color: var(--msq-accent); border-color: var(--msq-accent); }
.msq-btn.msq-primary:hover:not(:disabled), .msq-btn.msq-dirty {
  background: color-mix(in srgb, var(--msq-accent) 10%, var(--dsw-alias-bg-layer-1));
}
.msq-card :focus-visible { outline: 2px solid var(--msq-accent); outline-offset: 2px; }
.msq-card :disabled { opacity: .5; cursor: not-allowed; }
.msq-input { width: 100%; min-width: 0; }
.msq-dirty-flag, .msq-saved, .msq-error { font-size: 12px; }
.msq-dirty-flag { color: var(--msq-muted); }
.msq-saved, .msq-badge.msq-rate-free { color: var(--dsw-alias-state-success-primary); }
.msq-error { color: var(--dsw-alias-state-error-primary); }
.msq-models { max-height: min(380px, 48vh); overflow: auto; overscroll-behavior: contain; }
.msq-models:not(:empty) { border: 1px solid var(--msq-line); border-radius: 10px; }
.msq-model { display: flex; align-items: flex-start; gap: 10px; padding: 9px 12px; cursor: pointer; }
.msq-model + .msq-model { border-top: 1px solid var(--msq-line); }
.msq-model input[type=checkbox] { margin: 3px 0 0; flex: none; accent-color: var(--msq-accent); }
.msq-model-main { display: flex; flex-direction: column; gap: 2px; min-width: 0; }
.msq-model-name { display: flex; align-items: center; gap: 4px 6px; flex-wrap: wrap; }
.msq-model-name > span:first-child { font-weight: 500; min-width: 0; }
.msq-badge.msq-rate { color: var(--msq-accent); }
.msq-model-desc:empty { display: none; }
`

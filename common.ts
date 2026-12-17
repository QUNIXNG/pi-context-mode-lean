// Pi 1.10.0。只改声明，保留原始执行函数、校验、权限和动态注册。
import type { ToolDefinition } from '@earendil-works/pi-coding-agent';

// 桌面端重开会话后计划关闭、目标暂停。只追踪本次启动后追加的状态。
export function viaCode(tool: ToolDefinition) {
  const { name } = tool;
  return { ...tool, prepareLoadout(loadout) {
    const base = tool.prepareLoadout?.(loadout);
    if (!loadout.declared.some(t => t.name === 'codemode') || !loadout.callable.some(t => t.name === name)) return base;
    return { ...base, hiddenDeclarations: [...(base?.hiddenDeclarations ?? []), name] };
  }} satisfies ToolDefinition;
}

// context-mode 2.2.21。原工具名贯穿权限、日志、技能及错误修正，保留原始调用链。
import upstream from './node_modules/context-mode/pi/index.js';
import slice from './node_modules/bash-slice/bash-slice.ts';
import { viaCode } from './common.ts';
import { createBashToolDefinition, createPowerShellToolDefinition, SettingsManager, type ExtensionAPI } from '@earendil-works/pi-coding-agent';

const defaultSeconds = 300;

function prepareShell(input: unknown) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) throw new Error('Expected shell arguments.');
  const args = { ...input } as Record<string, unknown>;
  if (Object.hasOwn(args, 'cmd')) {
    if (Object.hasOwn(args, 'command') && args.command !== args.cmd) {
      throw new Error('Conflicting command and cmd. Supply only command.');
    }
    args.command = args.cmd;
    delete args.cmd;
  }
  if (args.timeout === undefined) args.timeout = defaultSeconds;
  // 类型转换和非法值检查仍由 Pi 的原生 schema 与执行器负责。
  return args as { command: string; timeout?: number };
}

export default function contextLean(pi: ExtensionAPI) {
  // 绑定后才有合并后的设置。只包装内置实现，保留原有启用状态和权限检查。
  pi.on('session_start', (_event, ctx) => {
    const settings = SettingsManager.inMemory(pi.getSettings());
    for (const { name, sourceInfo } of pi.getAllTools()) {
      if (sourceInfo.source !== 'builtin' || (name !== 'bash' && name !== 'powershell')) continue;
      const tool = name === 'bash' ? createBashToolDefinition(ctx.cwd, {
        shellPath: settings.getShellPath(), commandPrefix: settings.getShellCommandPrefix(),
      }) : createPowerShellToolDefinition(ctx.cwd);
      const { properties } = tool.parameters;
      pi.registerTool({ ...tool, defaultActive: false, prepareArguments: prepareShell,
        parameters: { ...tool.parameters, properties: { ...properties,
          timeout: { ...properties.timeout, description: `Timeout in seconds (default ${defaultSeconds})` },
        } },
      });
    }
  });
  // 统一接管顺序：先交给索引，未替换时才切片。保留 /slice 及原版自检。
  type ResultHook = (event: any, ctx: any) => any;
  let fallback: ResultHook | undefined;
  slice({ ...pi, on(event, handler) {
    if (event !== 'tool_result') return pi.on(event, handler);
    const hook: ResultHook = (e, ctx) => handler(e, ctx);
    fallback = hook;
    return () => { if (fallback === hook) fallback = undefined; };
  }});
  const anchored = new Set(['read','grep','replace','replace_match','insert','copy','move','undo_last_change']);
  upstream({ ...pi, on(event, handler: ResultHook) {
    if (event !== 'tool_result') return pi.on(event, handler);
    return pi.on('tool_result', async (e, ctx) => {
      if (e.isError || anchored.has(e.toolName) || e.content.some(b => b.type !== 'text')) return;
      const shell = e.toolName === 'bash' || e.toolName === 'powershell';
      if (!shell) return handler(e, ctx);
      const info = e.structuredContent as {output?: string; exit_code?: number; full_output_path?: string} | undefined;
      if (info?.exit_code || e.content.length !== 1) return;
      let patch;
      try { patch = await handler(e, ctx); }
      catch (error) {
        const cut = await fallback?.(e, ctx);
        if (cut) return cut;
        throw error;
      }
      const block = patch?.content?.[0];
      if (block?.type !== 'text') return fallback?.(e, ctx);
      const path = (e.details as { fullOutputPath?: string } | undefined)?.fullOutputPath ?? info?.full_output_path;
      const text = path && !block.text.includes(path) ? block.text + String.fromCharCode(10) + '[Full output: ' + path + ']' : block.text;
      patch.content = [{ ...block, text }];
      if (typeof info?.output === 'string') patch.structuredContent = { ...info, output: text };
      return patch;
    });
  }, registerTool(tool) {
    switch (tool.name) {
      case 'ctx_execute':
        return pi.registerTool({ ...tool, description: 'Run code in context-mode; print only answers, filter large output by intent. Batch: tools.ctx_batch via Codemode.' });
      case 'ctx_search':
        return pi.registerTool({ ...tool, description: 'Search indexed output with queries (default session). Index path/content/url with tools.ctx_index via Codemode. More: ctx_resume, ctx_stats, ctx_doctor, ctx_upgrade, ctx_purge.' });
      default:
        // 隐藏的工具仍带完整参数说明，供 api(name) 调用。无 Codemode 时直接暴露。
        return pi.registerTool(viaCode(tool));
    }
  }});
}
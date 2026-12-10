import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

// 面板只作为「门面拿不到时」的兜底，整体替身掉，不加载真实面板
vi.mock('../ui/panel', () => ({ openPanel: vi.fn() }));

type AnyObj = Record<string, any>;

/** 造一个最小酒馆世界：只实现 addCommandObject 与 SlashCommand.fromProps 的行为 */
function makeWorld(existing: AnyObj = {}) {
  const commands: AnyObj = { ...existing };
  const addCommandObject = vi.fn((cmd: any) => {
    commands[cmd.name] = cmd;
    for (const alias of cmd.aliases || []) commands[alias] = cmd;
  });
  const fromProps = vi.fn((props: any) => ({ ...props, aliases: props.aliases || [] }));
  const ctx = { SlashCommandParser: { commands, addCommandObject }, SlashCommand: { fromProps } };
  return { ctx, commands, addCommandObject, fromProps };
}

async function loadWith(world: { ctx: any }) {
  vi.stubGlobal('SillyTavern', { getContext: () => world.ctx });
  vi.resetModules();
  return await import('./slash-commands');
}

beforeEach(() => { delete (globalThis as any).ApiUsageStat; });
afterEach(() => { vi.unstubAllGlobals(); delete (globalThis as any).ApiUsageStat; });

describe('斜杠命令 /aus', () => {
  it('注册主名 aus，并把 use / usage 作为别名一并注册', async () => {
    const world = makeWorld();
    const mod = await loadWith(world);
    expect(mod.installSlashCommands()).toBe(true);
    expect(world.commands.aus).toBeTruthy();
    expect(world.commands.use).toBe(world.commands.aus);
    expect(world.commands.usage).toBe(world.commands.aus);
    expect(world.fromProps.mock.calls[0][0].name).toBe('aus');
    expect(world.fromProps.mock.calls[0][0].aliases).toEqual(['use', 'usage']);
    expect(world.addCommandObject).toHaveBeenCalledTimes(1);
  });

  it('帮助文案写明 /aus、/echo 用法', async () => {
    const world = makeWorld();
    const mod = await loadWith(world);
    mod.installSlashCommands();
    const help = world.fromProps.mock.calls[0][0].helpString;
    expect(help).toContain('/aus');
    expect(help).toContain('/echo');
    expect(help).toContain('/use');
  });

  it('别名被别的扩展占用时跳过该别名，绝不覆盖', async () => {
    const others = { name: 'use' };
    const world = makeWorld({ use: others });
    const mod = await loadWith(world);
    expect(mod.installSlashCommands()).toBe(true);
    expect(world.commands.use).toBe(others);
    expect(world.commands.aus.aliases).toEqual(['usage']);
    expect(world.fromProps.mock.calls[0][0].helpString).not.toContain('/use<');
  });

  it('主名被占时整体放弃注册', async () => {
    const others = { name: 'aus' };
    const world = makeWorld({ aus: others });
    const mod = await loadWith(world);
    expect(mod.installSlashCommands()).toBe(false);
    expect(world.addCommandObject).not.toHaveBeenCalled();
    expect(world.commands.aus).toBe(others);
  });

  it('回调通过入口门面打开面板并返回提示', async () => {
    const world = makeWorld();
    const mod = await loadWith(world);
    const openPanel = vi.fn();
    (globalThis as any).ApiUsageStat = { openPanel };
    mod.installSlashCommands();
    const text = await world.commands.aus.callback({}, '');
    expect(openPanel).toHaveBeenCalledTimes(1);
    expect(text).toContain('已打开');
    const panel: any = await import('../ui/panel');
    expect(panel.openPanel).not.toHaveBeenCalled();
  });

  it('门面缺失时回落到面板模块', async () => {
    const world = makeWorld();
    const mod = await loadWith(world);
    const panel: any = await import('../ui/panel');
    mod.installSlashCommands();
    const text = await world.commands.aus.callback({}, '');
    expect(panel.openPanel).toHaveBeenCalledTimes(1);
    expect(text).toContain('已打开');
  });

  it('门面抛错时同样回落到面板模块', async () => {
    const world = makeWorld();
    const mod = await loadWith(world);
    const panel: any = await import('../ui/panel');
    (globalThis as any).ApiUsageStat = { openPanel: () => { throw new Error('boom'); } };
    mod.installSlashCommands();
    const text = await world.commands.aus.callback({}, '');
    expect(panel.openPanel).toHaveBeenCalledTimes(1);
    expect(text).toContain('已打开');
  });

  it('两条路子都失败时给出「没打开」提示，不抛错', async () => {
    const world = makeWorld();
    const mod = await loadWith(world);
    const panel: any = await import('../ui/panel');
    panel.openPanel.mockImplementationOnce(() => { throw new Error('boom'); });
    mod.installSlashCommands();
    const text = await world.commands.aus.callback({}, '');
    expect(text).toContain('没打开');
  });

  it('重复安装只注册一次', async () => {
    const world = makeWorld();
    const mod = await loadWith(world);
    expect(mod.installSlashCommands()).toBe(true);
    expect(mod.installSlashCommands()).toBe(true);
    expect(world.addCommandObject).toHaveBeenCalledTimes(1);
  });

  it('酒馆版本没有命令注册接口时静默返回 false', async () => {
    vi.stubGlobal('SillyTavern', { getContext: () => ({ SlashCommandParser: {}, SlashCommand: {} }) });
    vi.resetModules();
    const mod = await import('./slash-commands');
    expect(mod.installSlashCommands()).toBe(false);
  });

  it('酒馆上下文还没起来时静默返回 false', async () => {
    vi.stubGlobal('SillyTavern', undefined);
    vi.resetModules();
    const mod = await import('./slash-commands');
    expect(mod.installSlashCommands()).toBe(false);
  });

  it('卸载只摘掉自己注册的那一条与自己的别名', async () => {
    const others = { name: 'use' };
    const world = makeWorld({ use: others });
    const mod = await loadWith(world);
    mod.installSlashCommands();
    mod.uninstallSlashCommands();
    expect(world.commands.aus).toBeUndefined();
    expect(world.commands.usage).toBeUndefined();
    expect(world.commands.use).toBe(others);
  });

  it('同名键已被别人顶替时不误删别人的命令', async () => {
    const world = makeWorld();
    const mod = await loadWith(world);
    mod.installSlashCommands();
    const replaced = { name: 'aus' };
    world.commands.aus = replaced;
    mod.uninstallSlashCommands();
    expect(world.commands.aus).toBe(replaced);
  });

  it('卸载后可以重新安装', async () => {
    const world = makeWorld();
    const mod = await loadWith(world);
    mod.installSlashCommands();
    mod.uninstallSlashCommands();
    expect(mod.installSlashCommands()).toBe(true);
    expect(world.addCommandObject).toHaveBeenCalledTimes(2);
    expect(world.commands.aus).toBeTruthy();
  });
});

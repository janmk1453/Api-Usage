/**
 * 斜杠命令：/aus（别名 /use、/usage）打开「API 用量统计」面板。
 *
 * 只做「打开面板」一件事：
 * - 面板是全屏覆盖层，命令的价值是省掉翻魔法棒菜单这一步（窄屏尤其明显）；
 * - 取数、口径与钱包规则仍归 data 层与面板，命令不新增任何数据通路；
 * - 与「让模型自己查用量」（函数工具）是两回事，各自独立，都不影响采集。
 *
 * 兼容性：addCommandObject 与 SlashCommand.fromProps 不是所有酒馆版本都有，
 * 一律能力检测，缺一样就静默不注册（面板、采集、统计完全不受影响）。
 */
import { log } from '../utils/logger';

const COMMAND_NAME = 'aus';
/**
 * use 是很常见的动词，可能已被别的扩展占用：注册前逐个别名检查，
 * 被占的别名直接跳过——绝不覆盖别人的命令（酒馆的重复注册是静默覆盖）。
 */
const PREFERRED_ALIASES = ['use', 'usage'];

let installed = false;
let registered: any = null;

function hasOwn(obj: any, key: string): boolean {
  return !!obj && Object.prototype.hasOwnProperty.call(obj, key);
}

function readContext(): any {
  try {
    const st: any = (globalThis as any).SillyTavern;
    if (typeof st?.getContext === 'function') return st.getContext();
  } catch {}
  return null;
}

/** 打开面板：优先走入口挂的门面，拿不到再直接取面板模块（两者都失败才返回 false） */
async function openStatPanel(): Promise<boolean> {
  const api: any = (globalThis as any).ApiUsageStat;
  if (typeof api?.openPanel === 'function') {
    try { api.openPanel(); return true; } catch {}
  }
  try {
    const mod: any = await import('../ui/panel');
    if (typeof mod?.openPanel === 'function') { mod.openPanel(); return true; }
  } catch {}
  return false;
}

/**
 * 注册斜杠命令（幂等）。返回当前是否已注册成功；
 * 酒馆版本不支持或主名被占时返回 false，且不抛错、不改别人的命令。
 */
export function installSlashCommands(): boolean {
  if (installed) return true;
  const ctx = readContext();
  const parser: any = ctx?.SlashCommandParser;
  const SlashCommand: any = ctx?.SlashCommand;
  if (typeof parser?.addCommandObject !== 'function' || typeof SlashCommand?.fromProps !== 'function') return false;
  const commands: any = parser.commands || {};
  // 主名被占就整体放弃：宁可没有 /aus，也不能把别人的同名命令顶掉
  if (hasOwn(commands, COMMAND_NAME)) return false;
  const aliases = PREFERRED_ALIASES.filter(name => !hasOwn(commands, name));
  try {
    const command = SlashCommand.fromProps({
      name: COMMAND_NAME,
      aliases,
      callback: async () => (await openStatPanel())
        ? '已打开 API 用量统计面板'
        : '没打开：酒馆上下文还没就绪，稍后再试 /aus',
      returns: '打开结果提示（配合 /echo 才会显示）',
      helpString: '<div>打开「API 用量统计」面板，和自己点魔法棒菜单里的入口一样。</div>'
        + '<div>直接敲 <code>/aus</code> 即可' + (aliases.length ? '；也支持 ' + aliases.map(a => '<code>/' + a + '</code>').join('、') : '') + '。</div>'
        + '<div>想看到提示文字，写成 <code>/aus | /echo</code>。</div>',
    });
    parser.addCommandObject(command);
    registered = command;
    installed = true;
    log.debug('斜杠命令已注册 /' + COMMAND_NAME, aliases);
    return true;
  } catch (err) {
    log.debug('斜杠命令注册失败', err);
    return false;
  }
}

/** 卸载时只摘掉自己注册的那一条（含自己的别名），不动别人的命令 */
export function uninstallSlashCommands(): void {
  const command = registered;
  installed = false;
  registered = null;
  if (!command) return;
  try {
    const commands: any = readContext()?.SlashCommandParser?.commands;
    if (!commands) return;
    const name = String(command.name || '');
    if (name && commands[name] === command) delete commands[name];
    const aliases: any[] = Array.isArray(command.aliases) ? command.aliases : [];
    for (const alias of aliases) {
      if (commands[alias] === command) delete commands[alias];
    }
  } catch {}
}

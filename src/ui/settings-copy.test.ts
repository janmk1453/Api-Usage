/**
 * 设置页说明文案的回归契约：用户可见的文字保持精简，且不再出现被替换的旧说法。
 */
import { describe, it, expect } from 'vitest';
import settingsSrc from './settings.ts?raw';
import storageSrc from './storage-usage-card.ts?raw';

/** 去掉模板中的 HTML 标签与排版空白，只留下用户读到的文字。 */
function visibleText(src: string): string {
  return src.replace(/<[^>]*>/g, '').replace(/\s+/g, ' ');
}

const settingsText = visibleText(settingsSrc);
const storageText = visibleText(storageSrc);

describe('设置页说明文案', () => {
  it('移动端兼容 UI、对话展示与模型展示使用精简后的说明', () => {
    expect(settingsText).toContain('开启后使用类似APP的底栏模式，再次点按底栏按钮可以返回上一页，关闭后使用旧版的左侧汉堡菜单，桌面端不受本开关控制');
    expect(settingsText).toContain('管理概览列表与「对话」下拉胶囊中的对话展示；只影响显示隐藏，不影响数据统计');
    expect(settingsText).toContain('管理「模型汇总」表与「模型」下拉胶囊中的模型展示；只影响显示隐藏，不影响数据统计');
    expect(settingsText).not.toContain('便于单手操作');
    expect(settingsText).not.toContain('逆向展示');
    expect(settingsText).not.toContain('不影响数据统计与预测');
  });

  it('价格同步与显示币种说明只保留关键口径', () => {
    expect(settingsText).toContain('价格同步没有总开关：在钱包页点「同步价格」，或按下方设置的间隔自动同步。');
    expect(settingsText).toContain('同步时会用已识别的模型名在 models.dev 的厂商目录中匹配，同名取官方直营价。');
    expect(settingsText).toContain('显示币种由钱包决定：未忽略的钱包全为美元时，全站按 $ 显示（按下方汇率换算）；否则按 ¥ CNY 显示。');
    expect(settingsText).not.toContain('千问 / 混元 / 豆包');
    expect(settingsText).not.toContain('DeepSeek 峰价按谷价');
  });

  it('存储占用说明与当前 200 条设置副本、5 条详情原文一致', () => {
    expect(storageText).toContain('历史记录保存在浏览器 IndexedDB，酒馆设置中仅保留最近 200 条副本；占用体积为估算值，可能与实际略有差异。');
    expect(storageText).toContain('最近 5 条的完整请求体、打码后的请求头和响应原文另存于浏览器 IndexedDB（「详情原文」），不进导入导出与云同步，没有单独清理入口，卸载扩展时一并删除。');
    expect(storageText).toContain('旧版迁移备份是升级前快照，确认数据无误后可点「清理」，不影响历史、设置与钱包。');
    expect(storageText).not.toContain('最近 2000 条');
  });
});

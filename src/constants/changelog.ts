/**
 * 关于页「更新日志」的唯一数据源 —— 手动维护，不写进 settings、不参与导出。
 *
 * 维护规则（模型也遵守）：
 * 1. 数组按时间倒序，最新版本在最前；关于页只展示最近 CHANGELOG_ENTRY_LIMIT 条。
 * 2. 每彻底完成一项用户可感知的「新增 / 改进 / 修复」，就在当前版本条目对应的
 *    sections 下追加一条 items 文案；同一版本只放在一个条目里，不要重复建条目。
 * 3. 版本号推进（manifest.json#version 变化）后才在数组头部新建 `ChangelogEntry`，
 *    条目 version 与新的 manifest.json#version 保持一致（可带 r 前缀）；条目的 buildNo
 *    必须写成当次发布的 manifest.json#build_no。只递增构建号重发时，同样在头部新建一条
 *    同版本号、新 buildNo 的条目（更新弹窗只认 buildNo 等于当前构建的这一条）。
 * 4. date 是该条日志最后一次修改的日期（YYYY-MM-DD，北京时间）：只要改动了该条的
 *    sections，就把 date 同步改为当天；不随构建、发布或其他条目的修改而变化。
 * 5. 文案风格照 r3.1.7 的样子：口语、极简、一句话说完一件事，动词或名词短语开头，
 *    不加句号、不堆形容词、不自夸效果（「明显改善」「更清爽」「更跟手」一律删掉），
 *    不写文件名 / 色值 / 控件 id / commit hash，细节留给 docs.html。
 * 6. 合并同类项：同一主题的若干处改动写成一条（如深浅色模式的多处调色只写一条），
 *    一个版本每个分类通常 1～3 条、整版合计不超过 8 条 —— 宁少不多，别把提交清单搬进来。
 * 7. 只有「新增」feature、「改进」improve、「修复」fix 三种分类；没有内容就整段省略。
 */

export type ChangelogSectionKind = 'feature' | 'improve' | 'fix';

export interface ChangelogSection {
  kind: ChangelogSectionKind;
  /** 该分类下的条目文案，按重要性从高到低排列 */
  items: string[];
}

export interface ChangelogEntry {
  /** 版本号，例如 'r3.1.7'（与 manifest.json#version 对应，可带 r 前缀） */
  version: string;
  /**
   * 该条目对应的构建号（= manifest.json#build_no）。
   *
   * 更新弹窗只弹「buildNo 等于当前构建号」的那一条：某一次发布改了哪些文案，就由
   * 这一条决定，同一版本号重发修复版也各有自己的条目。没有 buildNo 的历史条目只出现
   * 在关于页，不会被自动弹出。
   */
  buildNo?: number;
  /** 该条日志最后一次修改的日期，YYYY-MM-DD（北京时间）；改这条日志的 sections 时同步更新 */
  date: string;
  sections: ChangelogSection[];
}

/** 关于页展示的版本条数上限 */
export const CHANGELOG_ENTRY_LIMIT = 5;

/** 更新日志（最新在前） */
export const CHANGELOG: ChangelogEntry[] = [
  {
    version: 'r3.2.8',
    buildNo: 12,
    date: '2026-12-31',
    sections: [
      {
        kind: 'feature',
        items: [
          '2026酒馆年度报告',
        ],
      },
      {
        kind: 'fix',
        items: [
          '趋势预测在全部为估算时无法显示',
          '提升与其他扩展的兼容性',
          '其他已知问题',
        ],
      },
    ],
  },
  {
    version: 'r3.2.7',
    buildNo: 11,
    date: '2026-12-26',
    sections: [
      {
        kind: 'fix',
        items: [
          '修复了一些已知问题',
        ],
      },
    ],
  },
  {
    version: 'r3.2.7',
    buildNo: 10,
    date: '2026-12-23',
    sections: [
      {
        kind: 'improve',
        items: [
          '改进了一些误报问题',
          '兼容 XHR',
          '兼容 ST 1.20.1',
          '将开源许可由 MIT 更改为 MITNC-1',
          '更新使用文档',
        ],
      },
      {
        kind: 'fix',
        items: [
          '对话顶部的定价展示同步',
          '其他已知问题',
        ],
      },
    ],
  },
  {
    version: 'r3.2.6',
    buildNo: 9,
    date: '2026-12-16',
    sections: [
      {
        kind: 'fix',
        items: [
          '修复错误的筛选限制，现在选择“全部”时，图表最多只展示最近1000条',
        ],
      },
    ],
  },
  {
    version: 'r3.2.6',
    buildNo: 8,
    date: '2026-12-11',
    sections: [
      {
        kind: 'feature',
        items: [
          '重构数据库逻辑，大幅优化历史记录数量巨大时的整体性能，当前测试目标为10万条内无严重卡顿',
          '重构上古时期写的稀烂的请求对比功能',
        ],
      },
      {
        kind: 'improve',
        items: [
          '极其极其大幅改进页面性能',
          '改进UI细节和功能体验',
        ],
      },
      {
        kind: 'fix',
        items: [
          '与TT酒馆的竞态导致漏采记录被丢弃',
          '其他已知问题',
        ],
      },
    ],
  },
  {
    version: 'r3.2.5',
    buildNo: 7,
    date: '2026-12-06',
    sections: [
      {
        kind: 'feature',
        items: [
          '自动匹配价格现在支持更多厂商，优化了匹配逻辑',
          '图表支持全屏/横屏查看',
          'TT酒馆中的WebDAV现在不再需要CORS代理',
          '现在可以在对话框通过/use命令打开扩展面板',
        ],
      },
      {
        kind: 'improve',
        items: [
          '钱包体验',
          '改进UI细节和功能体验',
        ],
      },
      {
        kind: 'fix',
        items: [
          '修复了一些已知问题',
        ],
      },
    ],
  },
  {
    version: 'r3.2.4',
    buildNo: 6,
    date: '2026-11-24',
    sections: [
      {
        kind: 'feature',
        items: [
          '消息顶部展示对话数据与费用：',
          'TT酒馆：在 酒馆-用户设置 中，提供额外的消息费用选择框，基于TT原有逻辑，在消息顶部额外展示对话费用',
          'ST酒馆：TT在ST的基础上在 酒馆-用户设置 中增加了 首字延迟、生成速度、缓存命中率 的勾选显示，对此我们迁移了相关能力并额外提供了 消息费用 展示能力',
          '记录现在支持定位区分不同扩展/脚本的请求',
          '统计与历史页现在可以通过请求类型进行筛选了',
          '新增公告能力',
          '支持管理模型显示',
          '支持数字单位缩写',
        ],
      },
      {
        kind: 'improve',
        items: [
          '趋势预测只统计对话类请求',
          '改进测试与发布流程，加强版本管理',
          '改进一些UI效果，统一组件样式',
          '移动端底栏逻辑',
          '现在页面文字不再会被选中',
          '第N次重做钱包UI效果，怎么做都不好看（',
        ],
      },
      {
        kind: 'fix',
        items: [
          '误将TT酒馆API报错输出的详细说明统计为输出',
          '同一供应商被扩展请求被拆成两个钱包',
          '清除筛选按钮无效',
          '数据储存逻辑部分描述错误',
          '修复了一些已知问题',
        ],
      },
    ],
  },

  {
    version: 'r3.2.3',
    buildNo: 4,
    date: '2026-11-22',
    sections: [
      {
        kind: 'fix',
        items: [
          'ST酒馆中自更新失效，极端条件下历史数据错位',
        ],
      },
    ],
  },
  {
    version: 'r3.2.3fix',
    buildNo: 2,
    date: '2026-11-20',
    sections: [
      {
        kind: 'fix',
        items: [
          '多请求并发导致的竞态问题与大量复杂错误',
          '同一次请求被重复记成多条',
          '改善修复错误报告',
          '重新加载宿主后取不到用量',
        ],
      },
      {
        kind: 'improve',
        items: [
          '非流式与假流式不再错误展示首字延迟',
          '改进速率估算准确性',
          '采集安装流程',
        ],
      },
    ],
  },
  {
    version: 'r3.2.3',
    buildNo: 1,
    date: '2026-11-18',
    sections: [
      {
        kind: 'feature',
        items: [
          '新增支持：Vertex AI API、Interactions API（TT*）、Gemini 原生 API、Gemini OpenAI 兼容 API、Anthropic API（TT）、Responses API（TT），*标注TT的格式为仅TauriTavern支持',
          '上游没有返回用量时，支持本地估算数据，且计入历史',
          '手动中断对话时，可以正确识别并估算用量，且计入历史',
          '历史记录列表现在可以显示更多信息',
          '更新说明弹窗',
          '速率估算',
        ],
      },
      {
        kind: 'improve',
        items: [
          '改进了国内网络环境下的检查更新',
          '提高对网络中断，请求超时，用户手动中断等情况的兼容性',
          '改进错误提示，降低误报率',
          '手动中断的对话不再算作截断',
        ],
      },
      {
        kind: 'fix',
        items: [
          '检查更新在 TauriTavern 上显示扩展目录不存在',
          '速率异常提示误报',
          '本地估算的输入用量异常偏低',
          '同一轮重复入账时耗时丢失',
          '修复部分模型前缀导致误判',
          '修复潜在的 TT酒馆 中 Gemini 原生、Claude、Responses 格式的请求报错问题',
          '修复扩展误报「连续两轮没有取到用量」',
          '修复宿主重新加载后取不到用量',
          '其他已知问题',
        ],
      },
    ],
  },
  {
    version: 'r3.2.2fix',
    date: '2026-11-18',
    sections: [
      {
        kind: 'fix',
        items: [
          '检查更新在 TauriTavern 上误报扩展目录不存在',
          '速率异常提示误报',
          '本地估算的输入用量偏低',
          '同一轮重复入账时耗时丢失',
        ],
      },
      {
        kind: 'improve',
        items: [
          '网络中断与请求超时不再算作扩展报错',
        ],
      },
    ],
  },
  {
    version: 'r3.2.2',
    date: '2026-11-16',
    sections: [
      {
        kind: 'feature',
        items: [
          '上游没有返回用量时，支持本地估算数据，且计入历史',
          '手动中断对话时，可以正确识别并估算用量，且计入历史',
          '历史记录列表现在可以显示更多信息',
        ],
      },
      {
        kind: 'improve',
        items: [
          '国内网络环境下的检查更新',
          '提高对网络中断，请求超时，用户中断等情况的兼容性',
          '改进错误提示，降低误报率',
        ],
      },
      {
        kind: 'fix',
        items: [
          '修复部分模型前缀导致误判',
          '修复手机端部分UI问题',
        ],
      },
    ],
  },
  {
    version: 'r3.2.1',
    date: '2026-11-15',
    sections: [
      {
        kind: 'feature',
        items: [
          '新增 请求日志，在设置中查看最近一轮请求的完整数据',
          '新增 问题反馈 能力，支持上传日志，自动提示，日志输出，问题报告',
          '实验性功能 在 历史记录 页中增加其他请求选项，用于验证记录 数据库/记忆/填表/提取 等非常规对话请求的能力，为未来实现全局统计做铺垫',
        ],
      },
      {
        kind: 'improve',
        items: [
          '改进图表tooltip效果',
          '历史记录失败时给出具体原因',
          '改进价格同步逻辑',
        ],
      },
      {
        kind: 'fix',
        items: [
          '修复价格同步后历史费用没有自动重算',
          '修复了一些已知问题',
        ],
      },
    ],
  },
  {
    version: 'r3.2.0',
    date: '2026-11-08',
    sections: [
      {
        kind: 'feature',
        items: [
          '新增「管理对话」，管理首页表格和下拉胶囊中的对话是否显示',
          '安卓设备现在使用系统返回手势时会返回酒馆',
          '兼容TauriTavern 2.4.0',
          '更新2027年法定节假日数据',
        ],
      },
      {
        kind: 'improve',
        items: [
          '优化启动速度',
          '更新了使用说明页的内容',
          '改进了价格匹配',
          '改进了很多视觉效果和UI细节',
          '优化扩展卸载时的数据清理',
        ],
      },
      {
        kind: 'fix',
        items: [
          '修复了一些已知问题',
        ],
      },
    ],
  },
  {
    version: 'r3.1.9fix',
    date: '2026-11-04',
    sections: [
      {
        kind: 'fix',
        items: [
          '移动端部分情况下底部导航栏被浏览器工具栏遮挡',
        ],
      },
    ],
  },
  {
    version: 'r3.1.9',
    date: '2026-11-02',
    sections: [
      {
        kind: 'feature',
        items: [
          '移动端重构导航栏逻辑，默认启用更适合移动端的底部导航栏UI，可在设置中的“移动端兼容UI”开关切回旧版',
          '温馨提示：多次点击底栏按钮可以返回上级页面',
        ],
      },
      {
        kind: 'improve',
        items: [
          '视觉效果和UI细节，完善动画效果',
          '增加统计数字实时变动的能力和动画',
        ],
      },
      {
        kind: 'fix',
        items: [
          '解决了一个gemini的兼容问题',
          '侧边导航栏在极限情况下错位',
          '修复了很多已知问题',
        ],
      },
    ],
  },
  {
    version: 'r3.1.8',
    date: '2026-10-29',
    sections: [
      {
        kind: 'feature',
        items: [
          '关于页新增更新日志',
          '新增一些动画和模糊效果',
          '新增重置筛选',
        ],
      },
      {
        kind: 'improve',
        items: [
          '移除了一些旧有设置',
          '优化深浅色模式显示效果，提高可读性',
          '图表/历史记录的输入输出和部分 UI 配色与样式对齐 DeepSeek 官网',
          '部分选项的选择现在会在刷新网页后留存',
          '调整移动端 UI',
        ],
      },
      {
        kind: 'fix',
        items: [
          '鼠标滚轮无法在图表上滚动',
          '调整细节',
          '模型占比图在大量模型时挤成一团',
        ],
      },
    ],
  },
  {
    version: 'r3.1.7',
    date: '2026-10-23',
    sections: [
      {
        kind: 'feature',
        items: [
          '重做钱包价格自动识别填充，现在可以通过选择价格来源并点击更新实现自动识别填充价格',
          '余额自动校准支持多家供应商：DeepSeek、Moonshot/Kimi、硅基流动、OpenRouter、阶跃星辰、Novita；套餐额度支持智谱 GLM、MiniMax',
          '钱包卡新增自动识别厂商官方图标',
          '钱包页新增工具栏',
          '所有统计图表底部新增视窗滑块：拖中间平移、拖两端缩放',
        ],
      },
      {
        kind: 'improve',
        items: [
          '改进钱包和统计页的部分 UI',
          '优化滚动条视觉效果',
          '在 tooltip 中显示时间和更多信息',
          '部分图表现在支持排序',
          '设置 - 储存 中现在支持清理缓存',
          '改进了很多 UI 效果，验证性的加入了少量过渡动画',
        ],
      },
      {
        kind: 'fix',
        items: [
          '修复移动端钱包页文字与按钮错位',
          '修复潜在的图表不可用问题',
          '修复无法统计思维链耗时',
        ],
      },
    ],
  },
];

/** 取最近若干个版本（默认 CHANGELOG_ENTRY_LIMIT 条） */
export function getRecentChangelog(limit: number = CHANGELOG_ENTRY_LIMIT): ChangelogEntry[] {
  const n = Number.isFinite(limit) ? Math.max(0, Math.floor(limit)) : CHANGELOG_ENTRY_LIMIT;
  return CHANGELOG.slice(0, n);
}

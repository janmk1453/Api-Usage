import { state } from '../store/index';
import { repository } from '../data/repository';
import { calcCost } from './pricing';

/**
 * 调试模式：生成一批模拟记录。
 *
 * v2 存储下 `state.history` 只是最近 200 条的旧版降级镜像，直接往里 unshift 会被镜像裁剪，
 * 也会被随后的整库重算覆盖——「点了生成却看不到数据」就是这么来的。
 * 所以这里只负责造数据，落库、统计投影与聚合一律交给 repository.addEntriesBatch。
 */
export async function generateDebugBatch(): Promise<number> {
  const startStr = (state.settings as any).debugDateStart;
  const endStr = (state.settings as any).debugDateEnd;
  if (!startStr || !endStr) { alert('请设置起始与结束日期'); return 0; }
  const startDate = new Date(startStr + 'T00:00:00');
  const endDate = new Date(endStr + 'T00:00:00');
  if (isNaN(startDate.getTime()) || isNaN(endDate.getTime()) || endDate < startDate) { alert('日期范围无效'); return 0; }
  const count = Math.max(1, Number((state.settings as any).debugBatchCount) || 30);
  const model = (state.settings as any).debugModel || 'deepseek-flash';
  const hit = Number((state.settings as any).debugHit) || 10000;
  const miss = Number((state.settings as any).debugMiss) || 5000;
  const output = Number((state.settings as any).debugOutput) || 2000;
  const totalDays = Math.round((endDate.getTime() - startDate.getTime()) / 86400000) + 1;
  const perDay = Math.ceil(count / totalDays);
  const list: any[] = [];
  for (let d = 0; d < totalDays && list.length < count; d++) {
    const curDate = new Date(startDate); curDate.setDate(startDate.getDate() + d);
    for (let i = 0; i < perDay && list.length < count; i++) {
      const rv = (base: number) => Math.round(base * (0.3 + Math.random() * 1.4));
      const h = rv(hit), m = rv(miss), o = rv(output);
      const total = h + m + o;
      const ts = new Date(curDate); ts.setHours(Math.floor(Math.random()*24), Math.floor(Math.random()*60), Math.floor(Math.random()*60), 0);
      const dur = Math.floor(Math.random()*5000)+500;
      const ttft = Math.floor(Math.random()*1000)+100;
      const c = calcCost({ timestamp: ts.getTime(), model, prompt_cache_hit_tokens: h, prompt_cache_miss_tokens: m, completion_tokens: o }, state.settings as any) as any;
      const isTrunc = Math.random() < 0.08;
      const fr = isTrunc ? 'length' : 'stop';
      list.push({ timestamp: ts.getTime(), model, prompt_tokens: h+m, cache_hit_tokens: h, cache_miss_tokens: m, completion_tokens: o, total_tokens: total, input_cost: c.input, output_cost: c.output, cost: c.total, cache_hit_rate: (h+m)>0?h/(h+m)*100:0, priceType: c.priceType, raw_usage: {prompt_cache_hit_tokens:h,prompt_cache_miss_tokens:m,completion_tokens:o,total_tokens:total, __finish_reason: fr}, messages: [], duration: dur, ttft, thinkTime: 300, thinkTokens: Math.floor(o*0.2), tokenRate: Math.round(o / Math.max(1, dur - ttft) * 1000), fullRequest: null, fullResponse: null, finishReason: fr, isTruncated: isTrunc, _debug: true });
    }
  }
  try {
    const written = await repository.addEntriesBatch(list);
    try { (globalThis as any).ApiUsageStat?.refreshUI?.(); } catch {}
    alert('已生成 ' + written + ' 条模拟数据');
    return written;
  } catch (error) {
    alert('生成模拟数据失败：' + (error instanceof Error ? error.message : String(error)));
    return 0;
  }
}

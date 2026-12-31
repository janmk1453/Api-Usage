/**
 * 探针精确用量回填 —— 把探针抓到的上游 usage 写进历史（走 repository.addEntry）。
 *
 * 适用场景：采集链因 fetch 被宿主 / 扩展重绑分叉等原因没看见请求，探针却拿到了完整响应
 * 与 usage（含缓存命中）。只在新版探针、完整 usage、2xx、非过短请求时生效，旧记录不补账。
 * 探针模块自身不直接依赖 repository（保持旁路隔离），由入口在启动时注入本处理器。
 */
import { repository } from '../data/repository';
import type { RequestOrigin } from '../types/save';
import { isBackfillableTap, tapBackfillRequestId } from './request-tap/backfill';
import type { TapRecord, TapUsage } from './request-tap/types';

/** 探针侧发起方 → 历史侧请求来源（展示与预测过滤同口径，认不出返回 null 不硬编） */
export function tapOriginOf(rec: TapRecord): RequestOrigin | null {
  const label = String(rec.actorLabel || '').trim();
  if (rec.actorKind === 'tavern') return { kind: 'tavern', id: 'tavern', label: '酒馆主界面' };
  if (rec.actorKind === 'plugin') {
    const id = String(rec.stackTop || rec.actorId || label || '').trim();
    if (!id && !label) return null;
    return { kind: 'extension', id: id || label, label };
  }
  if (rec.actorKind === 'script') {
    const id = String(rec.actorId || rec.stackTop || '').trim();
    if (!id && !label) return null;
    return { kind: 'script', id: id || 'iframe', label: label || 'iframe 脚本' };
  }
  return null;
}

/**
 * 按探针的精确用量补记一条历史。
 * - 起点 = 当前时刻 − 探针实测耗时，让时长贴合真实生成耗时；
 * - requestId 固定为 tap-backfill:<tapId>，addEntry 的轮次指纹与账本 id 都据此幂等；
 * - 探针没存请求体中的接入信息，connection 留 null（按模型内置价计费，不冒认钱包）。
 * 返回 addEntry 的结果（条目或 null=已存在），供对账层决定是否标记 settled。
 */
export function backfillTapRecord(rec: TapRecord, now = Date.now()): unknown {
  if (!isBackfillableTap(rec)) return null;
  const usage = rec.usage as TapUsage;
  const prompt = Math.max(0, Number(usage.prompt) || 0);
  const completion = Math.max(0, Number(usage.completion) || 0);
  const total = Math.max(0, Number(usage.total) || 0) || prompt + completion;
  const hit = Math.min(prompt, Math.max(0, Number(usage.hit) || 0));
  const miss = Math.max(0, prompt - hit);
  const duration = Math.max(1, Number(rec.durationMs) || 1);
  return repository.addEntry(
    {
      prompt_tokens: prompt,
      completion_tokens: completion,
      total_tokens: total,
      prompt_cache_hit_tokens: hit,
      prompt_cache_miss_tokens: miss,
    },
    String(rec.model || ''),
    [],
    now - duration,
    undefined,
    undefined,
    0,
    0,
    null,
    null,
    tapBackfillRequestId(rec.id),
    rec.stream === true,
    { usageSource: 'upstream', requestOrigin: tapOriginOf(rec) },
  );
}

/** 把回填处理器注入探针对账模块（幂等；由入口在安装探针时调用） */
export async function installTapBackfill(): Promise<void> {
  try {
    const mod = await import('./request-tap');
    mod.setTapBackfillHandler((rec) => backfillTapRecord(rec));
  } catch {}
}

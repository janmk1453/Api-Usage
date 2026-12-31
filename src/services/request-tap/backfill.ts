/**
 * 探针精确用量回填 —— 判定规则（纯逻辑，无副作用）
 *
 * 3.2.6 真机反馈里，探针明明拿到了完整 usage（含缓存命中），但采集链漏记后
 * 这些请求只停留在 orphan 只报警不回填。这里只回答「这条探针能不能安全回填」，
 * 入库动作由 services/tap-backfill.ts 走 repository.addEntry 完成。
 */
import { MIN_TAP_DURATION_MS, TAP_SCHEMA_VERSION, type TapRecord } from './types';

/** 回填记录使用的 requestId 前缀：既作幂等键，也用来在账本里认出「这条已经回填过」 */
export const TAP_BACKFILL_REQUEST_PREFIX = 'tap-backfill:';

export function tapBackfillRequestId(tapId: string): string {
  return TAP_BACKFILL_REQUEST_PREFIX + String(tapId || '');
}

/**
 * 只有同时满足以下条件才回填：
 * - 当前规则（v >= TAP_SCHEMA_VERSION）写入的 pending 探针：旧版本遗留记录由统一重判处理，不自动补账；
 * - 命中 chat 端点、HTTP 2xx、无传输错误、时长达到可信门槛；
 * - 响应带完整且非全 0 的用量，模型名非空。
 */
export function isBackfillableTap(rec: TapRecord | any): boolean {
  if (!rec || rec.state !== 'pending') return false;
  if (String(rec.endpoint || '') !== 'chat') return false;
  const v = Number(rec.v);
  if (!Number.isFinite(v) || v < TAP_SCHEMA_VERSION) return false;
  if (String(rec.error || '')) return false;
  const status = Number(rec.status);
  if (!(status >= 200 && status < 300)) return false;
  const durationMs = Number(rec.durationMs) || 0;
  if (durationMs < MIN_TAP_DURATION_MS) return false;
  if (rec.usageMissing === true) return false;
  if (!String(rec.model || '').trim()) return false;
  const usage = rec.usage;
  if (!usage || typeof usage !== 'object') return false;
  const prompt = Number(usage.prompt) || 0;
  const completion = Number(usage.completion) || 0;
  const total = Number(usage.total) || 0;
  if (prompt < 0 || completion < 0 || total < 0) return false;
  return prompt > 0 || completion > 0 || total > 0;
}

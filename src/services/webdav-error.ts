/**
 * WebDAV 失败的文案归一 —— 单独成文件，避免为测一段纯文案去拉整个 store / repository 依赖。
 *
 * 走 TauriTavern ≥2.5.0 的内置 `/proxy` 之后，宿主的失败是以**正常 HTTP 响应**回来的
 * （不是网络异常），所以只能按状态码 + 正文识别，其中两种是这次新引入的：
 * - 用户在宿主授权弹窗点「取消」→ `CommandError::Cancelled`，该变体不在宿主 KINDS 表里 → **500 + 纯文本**；
 * - 目标地址不合法 → 400 + 「Bad request: invalid proxy target / must use http or https」。
 */
export function describeWebdavFailure(res: any): string {
  const status = Number(res?.status) || 0;
  const text = String(res?.errorText || '');
  if (status === 500 && /cancel|refus/i.test(text)) {
    return '已取消宿主授权：请重新同步，并在 TauriTavern 的授权弹窗里选择「信任并连接」';
  }
  if (status === 400 && /proxy target|must use http or https|must not include credentials/i.test(text)) {
    return '代理目标地址不合法：' + (text || '宿主拒绝了该地址');
  }
  if (status === 401) return '鉴权失败（HTTP 401），请检查用户名与应用密码';
  if (status === 403) return '拒绝访问（HTTP 403），请检查 WebDAV 权限';
  if (status === 404) return '路径不存在（HTTP 404），请检查 WebDAV 地址与远程子路径';
  return '读取云端失败 HTTP ' + status + (text ? '：' + text : '');
}

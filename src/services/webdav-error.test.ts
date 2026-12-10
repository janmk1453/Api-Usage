import { describe, expect, it } from 'vitest';
import { describeWebdavFailure } from './webdav-error';

describe('describeWebdavFailure', () => {
  it('宿主授权被取消（500 + Cancelled 文案）给出重新授权指引', () => {
    expect(describeWebdavFailure({ status: 500, errorText: 'Endpoint authorization cancelled by user' }))
      .toBe('已取消宿主授权：请重新同步，并在 TauriTavern 的授权弹窗里选择「信任并连接」');
  });

  it('宿主拒绝目标地址（400）原样带出原因', () => {
    expect(describeWebdavFailure({ status: 400, errorText: 'Bad request: invalid proxy target: x' }))
      .toContain('代理目标地址不合法');
    expect(describeWebdavFailure({ status: 400, errorText: 'Validation error: CORS proxy target must use http or https' }))
      .toContain('代理目标地址不合法');
  });

  it('WebDAV 自身的鉴权失败仍按 401 提示（宿主不把 401 改成 400）', () => {
    expect(describeWebdavFailure({ status: 401, errorText: '' }))
      .toBe('鉴权失败（HTTP 401），请检查用户名与应用密码');
  });

  it('其它状态码带上正文，便于用户自查', () => {
    expect(describeWebdavFailure({ status: 507, errorText: 'insufficient storage' }))
      .toBe('读取云端失败 HTTP 507：insufficient storage');
    expect(describeWebdavFailure({ status: 0 })).toBe('读取云端失败 HTTP 0');
  });
});

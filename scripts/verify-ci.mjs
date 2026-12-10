import { readFileSync, readdirSync, statSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { dirname, extname, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const errors = [];

function readJson(file) {
  try {
    return JSON.parse(readFileSync(resolve(root, file), 'utf8'));
  } catch (error) {
    errors.push(`${file} 无法读取或解析：${error instanceof Error ? error.message : String(error)}`);
    return {};
  }
}

function checkVersion(label, actual, expected) {
  if (actual !== expected) errors.push(`${label} 版本不一致：期望 ${expected}，实际 ${actual ?? '缺失'}`);
}

function checkAsset(label, value) {
  if (typeof value !== 'string' || !value.trim()) {
    errors.push(`${label} 未配置有效文件路径`);
    return null;
  }
  const fullPath = resolve(root, value);
  if (fullPath !== root && !fullPath.startsWith(root + sep)) {
    errors.push(`${label} 路径越出仓库：${value}`);
    return null;
  }
  try {
    if (!statSync(fullPath).isFile()) {
      errors.push(`${label} 不是文件：${value}`);
      return null;
    }
  } catch {
    errors.push(`${label} 文件不存在：${value}`);
    return null;
  }
  return value;
}

function stripCommentsForImportScan(source) {
  source = String(source).replace(/\/\*[\s\S]*?\*\//g, '');
  let result = '';
  let state = 'code';
  let quote = '';
  for (let i = 0; i < source.length; i++) {
    const char = source[i];
    const next = source[i + 1];
    if (state === 'line') {
      if (char === '\n') { state = 'code'; result += char; }
      continue;
    }
    if (state === 'block') {
      if (char === '*' && next === '/') { state = 'code'; i++; }
      continue;
    }
    if (state === 'string') {
      result += char;
      if (char === '\\') { result += next || ''; i++; continue; }
      if (char === quote) state = 'code';
      continue;
    }
    if (char === '/' && next === '/') { state = 'line'; i++; continue; }
    if (char === '/' && next === '*') { state = 'block'; i++; continue; }
    if (char === '"' || char === "'" || char === '`') {
      state = 'string';
      quote = char;
    }
    result += char;
  }
  return result;
}

/**
 * 产物是否真的进了 git。
 * 引用链只检查磁盘：本地构建后忘了 git add 的新分包照样能通过，
 * 但用户拉下来就是 404（Failed to fetch dynamically imported module → 扩展加载失败）。
 * 没有 git 可用时（预览包解压目录）直接跳过，不制造假失败。
 */
function checkDistTracked(distJsFiles) {
  let tracked = [];
  try {
    tracked = execFileSync('git', ['ls-files', 'dist'], { cwd: root, encoding: 'utf8' })
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean);
  } catch {
    return;
  }
  const trackedSet = new Set(tracked);
  const untracked = distJsFiles.filter((file) => !trackedSet.has(file));
  if (untracked.length) {
    errors.push('dist 产物未提交（用户端会 404）：' + untracked.join('、'));
  }
  const stillTracked = tracked.filter((file) => file.endsWith('.js') && !distJsFiles.includes(file));
  if (stillTracked.length) {
    errors.push('git 里还留着已删除的 dist 产物，请连同删除一起提交：' + stillTracked.join('、'));
  }
}

function collectRelativeImports(source) {
  const executableSource = stripCommentsForImportScan(source);
  const patterns = [
    /\bfrom\s+["'](\.\/[^"']+)["']/g,
    /\bimport\s*\(\s*["'](\.\/[^"']+)["']\s*\)/g,
    /\bimport\s+["'](\.\/[^"']+)["']/g,
  ];
  const result = new Set();
  for (const pattern of patterns) {
    for (const match of executableSource.matchAll(pattern)) result.add(match[1]);
  }
  return result;
}

const manifest = readJson('manifest.json');
const pkg = readJson('package.json');
const lock = readJson('package-lock.json');
const expectedVersion = manifest.version;

if (!expectedVersion) errors.push('manifest.json 缺少 version');
checkVersion('package.json', pkg.version, expectedVersion);
checkVersion('package-lock.json#version', lock.version, expectedVersion);
checkVersion('package-lock.json#packages[""]', lock.packages?.['']?.version, expectedVersion);

// 构建号：必须是正整数，且更新日志里要有同 buildNo 的条目（更新弹窗按它匹配）
const buildNo = manifest.build_no;
if (buildNo == null) {
  errors.push('manifest.json 缺少 build_no（构建号，从 1 起的正整数）');
} else if (!/^[1-9]\d*$/.test(String(buildNo))) {
  errors.push(`manifest.json#build_no 必须是正整数，当前为 ${JSON.stringify(buildNo)}`);
} else {
  let changelogSource = '';
  try { changelogSource = readFileSync(resolve(root, 'src/constants/changelog.ts'), 'utf8'); } catch (error) {
    errors.push(`src/constants/changelog.ts 无法读取：${error instanceof Error ? error.message : String(error)}`);
  }
  if (!new RegExp('buildNo:\\s*' + buildNo + '\\b').test(changelogSource)) {
    errors.push(`src/constants/changelog.ts 缺少 buildNo: ${buildNo} 的更新日志条目（更新弹窗按构建号匹配，缺失则不会弹）`);
  }
}

const entry = checkAsset('manifest.json#js', manifest.js);
checkAsset('manifest.json#css', manifest.css);

if (entry) {
  const reachable = new Set();
  const pending = [entry];

  while (pending.length) {
    const file = pending.pop();
    if (!file || reachable.has(file)) continue;
    reachable.add(file);

    const fullPath = resolve(root, file);
    let source = '';
    try {
      source = readFileSync(fullPath, 'utf8');
    } catch (error) {
      errors.push(`产物无法读取：${file}（${error instanceof Error ? error.message : String(error)}）`);
      continue;
    }

    for (const specifier of collectRelativeImports(source)) {
      const target = resolve(dirname(fullPath), specifier);
      if (target !== root && !target.startsWith(root + sep)) {
        errors.push(`${file} 引用了仓库外文件：${specifier}`);
        continue;
      }
      const relativeTarget = relative(root, target).split(sep).join('/');
      try {
        if (!statSync(target).isFile()) {
          errors.push(`${file} 引用的文件不是普通文件：${specifier}`);
          continue;
        }
      } catch {
        errors.push(`${file} 引用的文件不存在：${specifier}`);
        continue;
      }
      if (extname(target) === '.js') pending.push(relativeTarget);
    }
  }

  const distDirectory = resolve(root, 'dist');
  let distJsFiles = [];
  try {
    distJsFiles = readdirSync(distDirectory, { withFileTypes: true })
      .filter((item) => item.isFile() && item.name.endsWith('.js'))
      .map((item) => `dist/${item.name}`)
      .sort();
  } catch (error) {
    errors.push(`产物目录 dist/ 不存在或无法读取：${error instanceof Error ? error.message : String(error)}`);
  }
  const orphanFiles = distJsFiles.filter((file) => !reachable.has(file));
  if (orphanFiles.length) errors.push(`发现未被入口引用的 dist 产物：${orphanFiles.join('、')}`);
  checkDistTracked(distJsFiles);
}

if (errors.length) {
  console.error('CI 完整性校验失败：');
  for (const error of errors) console.error(`- ${error}`);
  process.exit(1);
}

console.log(`CI 完整性校验通过：版本 ${expectedVersion}，入口与全部分包引用完整。`);

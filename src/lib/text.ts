// 文章日期按 UTC 显示:frontmatter 里写的是哪天就是哪天,不随构建机器的时区变
export const fmtDate = (d: Date) => d.toISOString().slice(0, 10);
export function readInfo(body = '') {
  const chars = body.replace(/\s/g, '').length;
  return { chars, min: Math.max(1, Math.ceil(chars / 450)) };
}

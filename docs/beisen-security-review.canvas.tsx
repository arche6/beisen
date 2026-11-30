import { Code, H1, H2, Link, Pill, Row, Stack, Text, useHostTheme } from "cursor/canvas";

const findings = [
  {
    id: "account-storage",
    severity: "中等",
    title: "同一浏览器切换北森账号时，调休记录会串用",
    impact: "调休记录只按日期保存。同一浏览器配置切换账号或租户后，后登录的账号会看到前一个账号的调休历史，重合日期的加班余额也会被扣减。",
    fix: "按可信的租户标识、员工标识和日期分区存储。无法确认当前账号时暂停读写，旧记录由用户确认归属后再迁移。",
    evidence: ["contentScript.js:20", "contentScript.js:41", "attendanceRules.js:119", "panel.js:407"],
    reference: { label: "Chrome 扩展本地存储", href: "https://developer.chrome.com/docs/extensions/reference/api/storage#storage_areas" },
  },
  {
    id: "page-data",
    severity: "中等",
    title: "网页脚本能读取考勤明细和本地调休历史",
    impact: "扩展把匹配的 iframe 数据按标签页转给顶层页，再写进开放的 Shadow DOM。顶层网页执行的脚本能读取打卡时间、班次和本地调休历史，即使面板标签未打开。脚本也能修改表单，影响用户点击保存时写入的值。",
    fix: "将明细和保存表单放到扩展自有页面。把转发限制在已验证的考勤 iframe 和活跃门户页面，离开考勤路由或切换会话时清除旧明细。",
    evidence: ["background.js:1", "contentScript.js:57", "panel.js:340", "panel.js:599", "panel.js:661"],
    reference: { label: "Chrome 内容脚本与网页共享 DOM", href: "https://developer.chrome.com/docs/extensions/develop/concepts/content-scripts#communication-with-the-embedding-page" },
  },
  {
    id: "record-messages",
    severity: "中等",
    title: "网页脚本能影响扩展的考勤统计",
    impact: "消息检查只能确认发送者所在窗口及来源。匹配页面中的脚本可以送入虚假记录，改变加班、迟到和调休上限。页面提供的时间戳还可能让后续真实结果被持续忽略，直到文档重新加载。",
    fix: "按考勤页、活动文档和帧限制消息范围，校验日期、打卡时间和记录数量，限制时间戳的有效窗口。若统计需要作为正式依据，使用可验证的官方数据源。",
    evidence: ["contentScript.js:67", "contentScript.js:85", "contentScript.js:89", "background.js:7"],
    reference: { label: "Chrome 扩展消息安全", href: "https://developer.chrome.com/docs/extensions/develop/concepts/messaging#security-considerations" },
  },
  {
    id: "injection-scope",
    severity: "低",
    title: "扩展允许 HTTP，考勤采集范围偏宽",
    impact: "扩展的注入规则允许 HTTP 和 HTTPS，接口识别也接受两者。若生产环境存在可访问的 HTTP 页面或接口，明文内容会进入处理范围。云域名全部路径及通用列表匹配也增加了误收其他业务数据的机会。",
    fix: "将注入和响应检查都限定为 HTTPS，按已确认的域名、页面路径及考勤接口收窄采集范围。",
    evidence: ["manifest.json:13", "manifest.json:22", "injected.js:153", "injected.js:166"],
    reference: { label: "Chrome 扩展 URL 匹配规则", href: "https://developer.chrome.com/docs/extensions/develop/concepts/match-patterns" },
  },
] as const;

export default function BeisenSecurityReview() {
  const theme = useHostTheme();
  const mediumCount = findings.filter((finding) => finding.severity === "中等").length;
  const lowCount = findings.length - mediumCount;

  return (
    <main lang="zh-CN" style={{
      background: theme.bg.editor,
      color: theme.text.primary,
      fontFamily: theme.typography?.fontFamily ?? "system-ui, sans-serif",
      minHeight: "100vh",
      boxSizing: "border-box",
      padding: "clamp(16px, 4vw, 40px)",
    }}>
      <div style={{ maxWidth: 850, margin: "0 auto" }}>
        <Stack gap={26}>
          <header>
            <Stack gap={10}>
              <Text size="small" tone="secondary">北森考勤助手 1.5.0 · 2026 年 11 月 30 日</Text>
              <H1>安全检查</H1>
              <Text style={{ lineHeight: 1.65 }}>
                优先隔离不同北森账号的调休记录，并将考勤明细和保存表单移到扩展自有页面。
              </Text>
              <Row gap={8} wrap>
                <Pill tone="warning">{mediumCount} 项中等风险</Pill>
                <Pill tone="neutral">{lowCount} 项低风险</Pill>
              </Row>
            </Stack>
          </header>

          <section aria-label="风险与修复">
            {findings.map((finding) => (
              <article key={finding.id} aria-labelledby={finding.id} style={{
                padding: "17px 0 19px",
                borderTop: "1px solid " + theme.stroke.secondary,
              }}>
                <Stack gap={9}>
                  <Row gap={9} wrap>
                    <Pill tone={finding.severity === "中等" ? "warning" : "neutral"}>{finding.severity}</Pill>
                    <H2 style={{ fontSize: 16, margin: 0 }}>
                      <span id={finding.id}>{finding.title}</span>
                    </H2>
                  </Row>
                  <Text tone="secondary" style={{ lineHeight: 1.65 }}>{finding.impact}</Text>
                  <details>
                    <summary style={{ cursor: "pointer", color: theme.text.link, fontSize: 13 }}>
                      修复与代码依据
                    </summary>
                    <div style={{ marginTop: 10 }}>
                      <Stack gap={8}>
                        <Text style={{ lineHeight: 1.65 }}>{finding.fix}</Text>
                        <Row gap={7} wrap>
                          {finding.evidence.map((location) => <Code key={location}>{location}</Code>)}
                        </Row>
                        <Link href={finding.reference.href}>{finding.reference.label}</Link>
                      </Stack>
                    </div>
                  </details>
                </Stack>
              </article>
            ))}
          </section>

          <section aria-label="检查范围" style={{
            background: theme.fill.tertiary,
            borderRadius: theme.radius.lg,
            padding: 16,
          }}>
            <Stack gap={7}>
              <H2 style={{ fontSize: 16, margin: 0 }}>检查范围</H2>
              <Text tone="secondary" style={{ lineHeight: 1.65 }}>
                静态检查了扩展清单和六个脚本，并验证了脚本语法与图标引用。清单只声明 storage 权限。源码中未发现主动外传数据的路径或常见硬编码密钥。
              </Text>
              <Text tone="secondary" style={{ lineHeight: 1.65 }}>
                生产环境的 HTTPS 和 iframe 嵌入策略，以及实际账号切换流程，仍需在授权环境验证。
              </Text>
            </Stack>
          </section>
        </Stack>
      </div>
    </main>
  );
}

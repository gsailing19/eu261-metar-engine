<div align="center">

<a href="https://cavoko.com">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/gsailing19/eu261-metar-engine/main/assets/hero-dark.png" />
    <source media="(prefers-color-scheme: light)" srcset="https://raw.githubusercontent.com/gsailing19/eu261-metar-engine/main/assets/hero-light.png" />
    <img alt="Cavoko eu261-metar-engine — 零大模型、确定性 EU261 / UK261 / EU 2026/2202 与免费 METAR 航电气象核验引擎" src="https://raw.githubusercontent.com/gsailing19/eu261-metar-engine/main/assets/hero-light.png" width="100%" />
  </picture>
</a>

<p>
  <a href="../README.md">English</a> ·
  <a href="./README.de.md">Deutsch</a> ·
  <a href="./README.es.md">Español</a> ·
  <a href="./README.pl.md">Polski</a> ·
  <strong>简体中文</strong>
</p>

<p>
  <a href="https://www.npmjs.com/package/eu261-metar-engine"><img src="https://img.shields.io/npm/v/eu261-metar-engine?color=1d4ed8&label=npm" alt="npm 版本" /></a>
  <a href="https://registry.modelcontextprotocol.io/v0/servers?search=eu261-metar-engine"><img src="https://img.shields.io/badge/MCP%20Registry-io.github.gsailing19%2Feu261--metar--engine-0b1324" alt="Official MCP Registry" /></a>
  <a href="https://github.com/gsailing19/eu261-metar-engine/actions/workflows/ci.yml"><img src="https://github.com/gsailing19/eu261-metar-engine/actions/workflows/ci.yml/badge.svg" alt="CI" /></a>
  <a href="../LICENSE"><img src="https://img.shields.io/badge/license-MIT-047857" alt="MIT 开源协议" /></a>
  <a href="https://cavoko.com"><img src="https://img.shields.io/badge/生产站-cavoko.com-059669" alt="Cavoko 在线站" /></a>
</p>

</div>

---

## 为什么做这个引擎？（给开发者、AI Agent 与出海独立站作者）

在欧洲航线延误/取消维权场景中，存在两个长期痛点：

1. **航司模板化“甩锅天气”**：大量乘客收到“极端天气 / 不可抗力（Extraordinary Circumstances）”自动拒赔邮件，但起降机场当天的官方民航气象报文（`METAR`）明明记录着万里晴空（`CAVOK`）与微风。
2. **纯 LLM 严重幻觉**：直接让大模型算航班赔偿，经常出现大圆距离估算偏差、混淆 **EC 261/2004** 与 **UK261** 管辖权，或错误地把即将生效的 **Regulation (EU) 2026/2202**「9 个月统一时效」倒推到历史旧航班。

**`eu261-metar-engine`** 是 **[航鉴（Cavoko）](https://cavoko.com)** 开源的 MIT 核心引擎：采用 **100% 确定性 TypeScript 规则代码**、**零大模型 API 成本（$0/月）**、**零 PII 隐私存储**、**$0/月公共民航气象档案（NOAA + IEM ASOS）**，同时以 **npm 包** 与 **Official MCP Registry 官方 MCP Server（`eu261-mcp`）** 双形态交付，为 AI Agent 提供可复现、零幻觉的法律与气象事实底座。

### 确定性规则引擎 vs. 纯 LLM Prompt

| 对比维度 | `eu261-metar-engine`（Zero-LLM） | 纯 LLM 对话估算 |
|---|---|---|
| **距离与赔付档位** | 内置 **1,988** 个 OurAirports CC0 机场，WGS-84 Vincenty 精确大圆距离（`ECJ C-559/16 Bossen`） | 估算航距或误用实际飞行航路里程 |
| **2027 欧盟新规分水岭** | 严格按 **`2027-10-23`** 非追溯切分：旧航班保留各国 1–6 年追诉期，新航班切换 **EU 2026/2202** | 极易编造“所有航班一律 9 个月过期”或记错 3 小时门槛 |
| **天气借口交叉核验** | 自动拉取并解码原始 ICAO METAR（40 小时内走 **NOAA**，超过 40 小时走 **IEM ASOS** 多年归档） | 无法查验历史机场实况气象，只能泛泛而谈 |
| **运行成本与隐私边界** | **$0/月** 推理费 + **$0/月** 气象源 · **零 PII**（不收集姓名、PNR、邮箱） | 按 Token 计费，且存在敏感行程信息外泄风险 |
| **Agent 集成友好度** | 一条 `npx` 接入官方 MCP stdio，返回结构化 JSON 与直达可视化报告链接 | 输出结构不稳定，难以直接驱动下游自动化工作流 |

---

## 数据与法理判定架构（MCP + 极简 Web 双轨联动）

<p align="center">
  <img src="https://raw.githubusercontent.com/gsailing19/eu261-metar-engine/main/assets/architecture.png" alt="eu261-metar-engine 数据与法理判定架构图" width="100%" />
</p>

同一套纯 TypeScript 引擎同时驱动两条零固定成本的生产链路：

- **Track A · 官方 MCP Server（`eu261-mcp`）**：已上架 npm 与 Official MCP Registry（`io.github.gsailing19/eu261-metar-engine`），可直接挂入 **Claude Desktop、Cursor、Codex CLI、Google Antigravity、Grok Build**。每次调用 `evaluate_flight_compensation` 还会同步返回带参 `interactiveReportUrl`，一键跳转可视化核验页。
- **Track B · Cavoko 极简独立站（[cavoko.com](https://cavoko.com)）**：部署在 Cloudflare Workers（Hono SSR）的 4 语种（EN/DE/ES/PL）零注册工作台，支持浏览器纯本地 Quick-Fill 与 Apple Wallet `.pkpass` 登机牌解析（PII 不离设备）、Edge KV METAR 缓存、EUROCONTROL 每日延误指数，以及面向 Agent 的 `/api/check` JSON、`Accept: text/markdown` 与 `llms.txt`。

---

## 30 秒 TypeScript 快速上手

```bash
npm install eu261-metar-engine
```

```ts
import {
  evaluateCompensation,
  auditRouteMetar,
  generateDiyClaimLetter,
} from "eu261-metar-engine";

// 1. 确定性法理判定（以 Ryanair 伦敦斯坦斯特德 -> 马德里，到达延误 215 分钟为例）
const verdict = evaluateCompensation({
  departureCode: "STN",
  arrivalCode: "MAD",
  operatingCarrierIata: "FR",
  flightDate: "2026-07-15",
  disruptionType: "delay",
  arrivalDelayMinutes: 215,
});
// => { eligible: true, regime: "UK_261", alternativeRegime: "EC_261_2004",
//      currency: "GBP", amount: 220, distanceKm: 1299, limitationPeriodYears: 6 }

// 2. 自动拉取起降双机场官方 METAR 气象黑匣子（≤40h 走 NOAA，>40h 走 IEM ASOS，内置 1.1s 礼貌限流）
const metarAudit = await auditRouteMetar("STN", "MAD", "2026-07-15", {
  scheduledHourUtc: 12,
});
// => { combinedRiskLevel: "LOW_WEATHER_RISK", weatherExcuseCredibility: "HIGHLY_QUESTIONABLE", ... }

// 3. 生成零 PII 多语种 DIY 索赔函（支持 "en" | "de" | "es" | "pl"）
const letter = generateDiyClaimLetter({
  locale: "en",
  verdict,
  flightNumber: "FR5992",
  metarAudit,
  airlineCitedWeather: true,
});

console.log(letter.subject);
console.log(letter.body);
```

也可直接调用一站式聚合方法 `verifyFlightDisruption(input, options)`，一次性拿到 `verdict`、`metarAudit` 与 `diyLetter`。

---

## 官方 MCP Server 接入配置（零 Key 开箱即用）

Official MCP Registry 标识：`io.github.gsailing19/eu261-metar-engine`

### Claude Desktop / Cursor / Google Antigravity（JSON）

```json
{
  "mcpServers": {
    "eu261-mcp": {
      "command": "npx",
      "args": ["-y", "eu261-metar-engine"]
    }
  }
}
```

### Codex CLI（`~/.codex/config.toml`）与 Grok Build（`~/.grok/config.toml`）

```toml
[mcp_servers.eu261]
command = "npx"
args = ["-y", "eu261-metar-engine"]
```

### 暴露的 4 个确定性 MCP 工具

| 工具名 | 功能说明 | 核心返回 |
|---|---|---|
| `evaluate_flight_compensation` | 计算 EC 261 / UK261 / EU 2026/2202 赔偿资格与金额，可选附带双机场 METAR 核验 | 金额/币种、WGS-84 航距、追诉期、判例引用、直达 `cavoko.com` 的预填报告链接 |
| `audit_airport_weather_metar` | 查询并解码任意 IATA/ICAO 机场指定 UTC 日期的 NOAA/IEM 官方 METAR 报文 | 风险分级、最大风速/阵风、最低能见度/云底高、原始 ICAO 报文 |
| `generate_diy_claim_letter` | 生成 `en / de / es / pl` 四语种零 PII 自助索赔信 | 主题、正文（含法条/判例/METAR 证据）、航司官方入口与 ADR 调解机构 |
| `lookup_airport_or_airline` | 离线毫秒级检索 1,988 座商业机场与 58 家主流航司档案 | IATA/ICAO、经纬度、法域标签（`EU_EEA_CH`/`UK`/`NON_EU`）、官方索赔页与 ADR |

---

## 法规矩阵、欧盟法院判例与高频国家追诉期

### 法规分水岭（`2027-10-23`，严格非追溯）

| 法规体系 | 适用航班 | 赔付标准（≥ 3h 延误 / 符合条件取消） | 追诉期 | 航司回复时限 |
|---|---|---|---|---|
| **Regulation (EC) No 261/2004** | `flightDate < 2027-10-23`（欧盟/EEA/瑞士出发，或欧盟航司飞入） | **€250**（≤ 1,500 km）· **€400**（欧盟内 > 1,500 km 或 1,500–3,500 km）· **€600**（> 3,500 km；3–4h 减半为 €300） | 按各国国内法 **1–6 年**（引擎内置 30 国规则） | 各国 NEB / ADR |
| **Regulation (EU) 2026/2202** | `flightDate >= 2027-10-23` *（2026-09-16 通过，2026-10-02 刊登官方公报，不溯及既往）* | 保住 **3 小时红线**：**€250 / €400 / €600** | 欧盟统一 **9 个月** | 航司强制 **30 天**内回复 |
| **UK261**（`SI 2019/278`） | 英国出发（任意航司）或英/欧航司飞抵英国 | **£220 / £350 / £520**（> 3,500 km 且 3–4h 减半为 £260） | 英格兰/威尔士/北爱 **6 年** · 苏格兰 **5 年** | AviationADR / CEDR |

### 高频国家追诉期与 ADR 速查（旧航班 `< 2027-10-23`）

| 国家 | 追诉期 | 关键法条 / 免费官方调解机构（ADR） |
|---|---|---|
| **波兰 (`PL`)** | **1 年**（极短，需优先提醒） | 波兰最高法院决议 `III CZP 111/16` · Rzecznik Praw Pasażerów ULC |
| **德国 (`DE`)** | **3 年**（自航班当年末起算） | `§ 195, § 199 BGB` · Schlichtungsstelle Reise & Verkehr（SÖP） |
| **西班牙 (`ES`)** | **5 年** | `Art. 1964 Código Civil` · AESA（裁决对航司具有强制约束力） |
| **英国 (`GB`)** | **6 年**（苏格兰 5 年） | UK261 · AviationADR / CEDR |

### 内置 4 大欧盟法院（CJEU）判例
- **`C-559/16 Bossen`**：赔付航距按起终点**大圆距离**计算，而非实际飞行里程。
- **`C-402/07 Sturgeon`**：到达延误 ≥ 3 小时视同取消享有定额现金赔付。
- **`C-452/13 Henning`**：到达时间以**至少一扇客舱门打开**为准，而非机轮触地时刻。
- **`C-549/07 Wallentin-Hermann`**：航司对“不可抗力”负完全举证责任，常规天气或机械故障不能自动免责。

---

## 在线体验与本地验证

- 生产站极简核验台（EN / DE / ES / PL）：https://cavoko.com
- EC 261/2004 与 EU 2026/2202 法规过渡对照：https://cavoko.com/eu-2026-2202
- Top-10 欧洲高频拒赔航司实操指南：https://cavoko.com/airlines
- DIY 自助索赔 vs. 代理机构抽成对比：https://cavoko.com/compare

```bash
npm install
npm run typecheck
npm run build
npm test
```

## 隐私边界与免责声明

本引擎及 `eu261-mcp` 严格坚持 **Zero-PII**，不要求注册、不收集也不存储乘客姓名、订单号（PNR）或邮箱。本工具基于公开法规与官方 NOAA/IEM 气象档案提供自动化信息核验，**不构成正式法律意见或律师代理服务**。

MIT License © Cavoko Contributors

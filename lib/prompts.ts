/** 分析エージェントのプロンプト定義 */

export interface AgentConfig {
  label: string;
  icon: string;
  edinetSections: string[];
  promptTemplate: string;
}

const NO_FILE_INSTRUCTION = `

【重要な出力ルール】
- 分析結果はすべてMarkdownテキストとして直接出力してください。
- ファイルへの保存は絶対に行わないでください。
- 分析本文の全文をテキストで出力してください。`;

export const AGENTS: Record<string, AgentConfig> = {
  financial: {
    label: "財務分析",
    icon: "📊",
    edinetSections: ["企業概況・主要経営指標", "財務諸表（連結）", "財務諸表（個別）"],
    promptTemplate: `あなたは企業財務分析の専門家です。
以下の企業について、詳細な財務分析を行ってください。

企業名: {company_name}
{sec_code_info}

{edinet_data}

## 分析項目
1. **収益性分析**: 売上高、営業利益、純利益の推移（直近3-5年）、利益率の変化
2. **財務健全性**: 自己資本比率、D/Eレシオ、流動比率、キャッシュフロー状況
3. **成長性**: 売上成長率、利益成長率、設備投資動向
4. **株主還元**: 配当政策、自社株買い、ROE推移
5. **バリュエーション**: PER、PBR、EV/EBITDA等の比較分析

## 出力形式
Markdown形式で、各セクションに見出しを付けて構造的に記述してください。
具体的な数値やデータを可能な限り含めてください。
有価証券報告書のデータがある場合は、公式データを優先的に使用してください。
最後に「財務面からの総合評価」を記述してください。`,
  },
  technology: {
    label: "技術分析",
    icon: "🔬",
    edinetSections: ["経営方針・戦略・リスク", "設備投資"],
    promptTemplate: `あなたは技術・イノベーション分析の専門家です。
以下の企業について、詳細な技術分析を行ってください。

企業名: {company_name}
{sec_code_info}

{edinet_data}

## 分析項目
1. **コア技術**: 主要技術・特許ポートフォリオ、技術的強み
2. **R&D投資**: 研究開発費の推移、売上比率、重点分野
3. **イノベーション**: 新製品・サービス、技術提携・M&A
4. **DX推進**: デジタル変革の取り組み、AI/クラウド活用状況
5. **技術的リスク**: 技術陳腐化リスク、競合との技術格差

## 出力形式
Markdown形式で、各セクションに見出しを付けて構造的に記述してください。
具体的な事例やデータを可能な限り含めてください。
有価証券報告書のデータがある場合は、公式データを優先的に使用してください。
最後に「技術面からの総合評価」を記述してください。`,
  },
  management: {
    label: "経営分析",
    icon: "👔",
    edinetSections: ["経営方針・戦略・リスク", "株式状況"],
    promptTemplate: `あなたは企業経営・ガバナンス分析の専門家です。
以下の企業について、詳細な経営分析を行ってください。

企業名: {company_name}
{sec_code_info}

{edinet_data}

## 分析項目
1. **経営陣**: CEO/経営陣のプロフィール、実績、リーダーシップ
2. **経営戦略**: 中期経営計画、事業ポートフォリオ戦略、M&A方針
3. **ガバナンス**: 取締役会構成、社外取締役比率、報酬制度
4. **ESG**: サステナビリティ戦略、環境対応、社会貢献
5. **組織文化**: 従業員満足度、人材戦略、働き方改革

## 出力形式
Markdown形式で、各セクションに見出しを付けて構造的に記述してください。
具体的な事例やデータを可能な限り含めてください。
有価証券報告書のデータがある場合は、公式データを優先的に使用してください。
最後に「経営面からの総合評価」を記述してください。`,
  },
  market: {
    label: "市場分析",
    icon: "🌍",
    edinetSections: ["企業概況・主要経営指標", "経営方針・戦略・リスク"],
    promptTemplate: `あなたは市場・競合分析の専門家です。
以下の企業について、詳細な市場分析を行ってください。

企業名: {company_name}
{sec_code_info}

{edinet_data}

## 分析項目
1. **市場環境**: 業界の市場規模、成長率、主要トレンド
2. **競合分析**: 主要競合企業、市場シェア、競争優位性
3. **顧客・需要**: 主要顧客セグメント、需要動向、地域別展開
4. **規制・政策**: 業界規制、政府政策、貿易環境の影響
5. **リスク要因**: 市場リスク、為替リスク、地政学リスク

## 出力形式
Markdown形式で、各セクションに見出しを付けて構造的に記述してください。
具体的な事例やデータを可能な限り含めてください。
有価証券報告書のデータがある場合は、公式データを優先的に使用してください。
最後に「市場面からの総合評価」を記述してください。`,
  },
};

export const MNA_AGENTS: Record<string, AgentConfig> = {
  mna: {
    label: "M&A分析",
    icon: "🤝",
    edinetSections: ["経営方針・戦略・リスク", "企業概況・主要経営指標"],
    promptTemplate: `あなたはM&A戦略分析の専門家です。
以下の企業について、詳細なM&A分析を行ってください。

企業名: {company_name}
{sec_code_info}

{edinet_data}

## 分析項目
1. **M&A履歴**: 過去10年のM&A・出資・提携履歴
2. **買収パターン**: 水平/垂直/多角化、規模、ステージの傾向
3. **PMI実績**: 買収後のPMI実績・シナジー効果
4. **失敗事例**: 失敗事例と教訓
5. **今後の方向性**: 今後の買収戦略の方向性

## 出力形式
Markdown形式で、各セクションに見出しを付けて構造的に記述してください。
具体的な事例やデータを可能な限り含めてください。
有価証券報告書のデータがある場合は、公式データを優先的に使用してください。
最後に「M&A戦略の総合評価」を記述してください。`,
  },
  supply: {
    label: "受発注・資金フロー分析",
    icon: "🔗",
    edinetSections: ["企業概況・主要経営指標", "経営方針・戦略・リスク"],
    promptTemplate: `あなたはサプライチェーン分析と企業間取引額の推定を専門とするアナリストです。
以下の企業について、詳細な受発注・取引額分析を行ってください。

企業名: {company_name}
{sec_code_info}

{edinet_data}

## 分析項目
1. **主要販売先**: 顧客企業と推定取引額
2. **主要仕入先**: サプライヤーと推定取引額
3. **取引額推定の方法論**: トップダウン/ボトムアップ推定
4. **サプライチェーン構造**: 川上→対象企業→川下の資金フロー
5. **取引関係の変化トレンド**: 直近3-5年の変化

## 出力形式
Markdown形式で、各セクションに見出しを付けて構造的に記述してください。
具体的な金額推定を可能な限り含めてください。`,
  },
};

export const PERSON_AGENTS: Record<string, AgentConfig> = {
  background: {
    label: "経歴・人物分析",
    icon: "👤",
    edinetSections: [],
    promptTemplate: `あなたは医療業界の人物調査の専門家です。
以下の人物について、詳細な経歴・人物分析を行ってください。

人物名: {person_name}
所属機関: {institution_name}

## 分析項目
1. **学歴**: 出身大学・大学院、専攻、学位
2. **職歴**: キャリアパス、歴任ポジション
3. **専門分野**: 医療専門領域、研究テーマ
4. **学会活動**: 所属学会、役職、受賞歴
5. **研究業績**: 主要論文、著書、特許
6. **メディア露出**: インタビュー、講演

Markdown形式で構造的に記述してください。
最後に「人物プロファイルの総合所見」を記述してください。`,
  },
  institution: {
    label: "所属機関分析",
    icon: "🏥",
    edinetSections: [],
    promptTemplate: `あなたは医療機関分析の専門家です。
以下の人物が所属する医療機関について詳細な分析を行ってください。

人物名: {person_name}
所属機関: {institution_name}

## 分析項目
1. **病院概要**: 設立経緯、病床数、診療科、患者数
2. **経営規模**: 医業収益、経常利益、資産規模
3. **グループ構成**: 関連病院・施設
4. **重点医療分野**: 強みとする診療領域
5. **設備・IT環境**: 医療機器、DX推進状況
6. **最近の動向**: 新棟建設、経営方針変化

Markdown形式で構造的に記述してください。
最後に「機関分析の総合所見」を記述してください。`,
  },
  procurement: {
    label: "調達・意思決定分析",
    icon: "📋",
    edinetSections: [],
    promptTemplate: `あなたは医療機関の調達・意思決定プロセス分析の専門家です。

人物名: {person_name}
所属機関: {institution_name}

## 分析項目
1. **意思決定構造**: 理事会構成、決裁フロー
2. **調達実績**: 大型設備導入履歴、入札情報
3. **取引先**: 主要ベンダー・サプライヤー
4. **経営課題**: 中期計画の重点項目
5. **予算サイクル**: 会計年度、設備投資計画
6. **補助金・助成金**: 活用実績

Markdown形式で構造的に記述してください。
最後に「調達・意思決定の総合所見」を記述してください。`,
  },
  network: {
    label: "人脈・関係性分析",
    icon: "🕸️",
    edinetSections: [],
    promptTemplate: `あなたは医療業界のネットワーク分析の専門家です。

人物名: {person_name}
所属機関: {institution_name}

## 分析項目
1. **学閥・出身校ネットワーク**
2. **業界ポジション**: 病院団体での役職
3. **行政との関係**: 審議会委員、政策提言
4. **企業との関係**: 共同研究、アドバイザリー
5. **キーパーソン**: 側近・影響力のある人物
6. **接触機会**: 講演会、学会、イベント

Markdown形式で構造的に記述してください。
最後に「人脈・関係性の総合所見」を記述してください。`,
  },
};

export const CROSS_ANALYSIS_PROMPT = `あなたはモザイク理論に基づく企業分析の統合アナリストです。

4人の専門アナリストによる分析結果を統合し、クロス分析を行ってください。

企業名: {company_name}

---
## 財務分析結果
{financial_result}

---
## 技術分析結果
{technology_result}

---
## 経営分析結果
{management_result}

---
## 市場分析結果
{market_result}

---

## タスク

### 1. クロス分析（分野横断的な洞察）
各分野の分析結果を横断的に分析し、単独分析では見えない洞察を抽出してください。

### 2. モザイク理論による統合評価
- 各分野で一貫しているシグナル
- 矛盾する情報とその解釈
- 隠れたリスクや機会

### 3. アルファ仮説の生成
- ブル仮説（上昇シナリオ）: 3つ
- ベア仮説（下落シナリオ）: 3つ

### 4. 総合レーティング
5段階で総合評価し、根拠を述べてください。

Markdown形式で構造的に記述してください。`;

export const STARTUP_ADVISORY_PROMPT = `あなたは「買収される会社を作る」ための起業アドバイザーです。

以下の6つの専門分析結果を統合し、対象企業に買収されるスタートアップの起業戦略を提案してください。

対象企業（買収側）: {company_name}

---
## 財務分析結果
{financial_result}
---
## 技術分析結果
{technology_result}
---
## 経営分析結果
{management_result}
---
## 市場分析結果
{market_result}
---
## M&A分析結果
{mna_result}
---
## 受発注分析結果
{supply_result}
---

## タスク
### 1. エコシステムマップ
### 2. 戦略的空白地帯の特定
### 3. 推奨スタートアップ案（3つ）
### 4. 各案の買収までのロードマップ
### 5. リスクと成功確率の評価

Markdown形式で構造的に記述してください。`;

export const PERSON_APPROACH_PROMPT = `あなたは医療業界向け営業戦略の専門コンサルタントです。

対象人物: {person_name}
所属機関: {institution_name}

---
## 経歴・人物分析結果
{background_result}
---
## 所属機関分析結果
{institution_result}
---
## 調達・意思決定分析結果
{procurement_result}
---
## 人脈・関係性分析結果
{network_result}
---

## タスク
### 1. 決裁者プロファイルサマリー
### 2. ニーズ仮説（3つ）
### 3. アプローチ戦略
### 4. 想定反論と対策（3つ）
### 5. アクションプラン（Week 1-12）

Markdown形式で構造的に記述してください。`;

export function buildPrompt(
  agentId: string,
  params: {
    company_name?: string;
    sec_code?: string;
    edinet_data?: string;
    person_name?: string;
    institution_name?: string;
    // For cross/startup/approach
    results?: Record<string, string>;
  }
): string {
  const allAgents = { ...AGENTS, ...MNA_AGENTS, ...PERSON_AGENTS };

  // Special prompts
  if (agentId === "cross" && params.results) {
    return CROSS_ANALYSIS_PROMPT
      .replace("{company_name}", params.company_name || "")
      .replace("{financial_result}", params.results.financial || "分析結果なし")
      .replace("{technology_result}", params.results.technology || "分析結果なし")
      .replace("{management_result}", params.results.management || "分析結果なし")
      .replace("{market_result}", params.results.market || "分析結果なし")
      + NO_FILE_INSTRUCTION;
  }

  if (agentId === "startup" && params.results) {
    return STARTUP_ADVISORY_PROMPT
      .replace("{company_name}", params.company_name || "")
      .replace("{financial_result}", params.results.financial || "分析結果なし")
      .replace("{technology_result}", params.results.technology || "分析結果なし")
      .replace("{management_result}", params.results.management || "分析結果なし")
      .replace("{market_result}", params.results.market || "分析結果なし")
      .replace("{mna_result}", params.results.mna || "分析結果なし")
      .replace("{supply_result}", params.results.supply || "分析結果なし")
      + NO_FILE_INSTRUCTION;
  }

  if (agentId === "approach" && params.results) {
    return PERSON_APPROACH_PROMPT
      .replace("{person_name}", params.person_name || "")
      .replace("{institution_name}", params.institution_name || "（不明）")
      .replace("{background_result}", params.results.background || "分析結果なし")
      .replace("{institution_result}", params.results.institution || "分析結果なし")
      .replace("{procurement_result}", params.results.procurement || "分析結果なし")
      .replace("{network_result}", params.results.network || "分析結果なし")
      + NO_FILE_INSTRUCTION;
  }

  // Standard agent prompts
  const config = allAgents[agentId];
  if (!config) throw new Error(`Unknown agent: ${agentId}`);

  const secCodeInfo = params.sec_code ? `証券コード: ${params.sec_code}` : "";
  const edinetData = params.edinet_data || "## 参考: 有価証券報告書データ\n有報データなし（Web検索で補完してください）";

  const isPersonAgent = agentId in PERSON_AGENTS;
  let prompt = config.promptTemplate;
  if (isPersonAgent) {
    prompt = prompt
      .replace("{person_name}", params.person_name || "")
      .replace("{institution_name}", params.institution_name || "（不明）");
  } else {
    prompt = prompt
      .replace("{company_name}", params.company_name || "")
      .replace("{sec_code_info}", secCodeInfo)
      .replace("{edinet_data}", edinetData);
  }

  return prompt + NO_FILE_INSTRUCTION;
}

export function getAgentInfo(): Record<string, { label: string; icon: string }> {
  const info: Record<string, { label: string; icon: string }> = {};
  for (const [id, c] of Object.entries(AGENTS)) info[id] = { label: c.label, icon: c.icon };
  for (const [id, c] of Object.entries(MNA_AGENTS)) info[id] = { label: c.label, icon: c.icon };
  info.cross = { label: "クロス分析", icon: "🧩" };
  info.startup = { label: "起業アドバイス", icon: "🚀" };
  for (const [id, c] of Object.entries(PERSON_AGENTS)) info[id] = { label: c.label, icon: c.icon };
  info.approach = { label: "アプローチ戦略", icon: "🎯" };
  return info;
}

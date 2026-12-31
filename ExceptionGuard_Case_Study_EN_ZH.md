# A clean vulnerability report is not an approval: three states to preserve in npm security reviews

**VITAJU · ExceptionGuard | Technical case study · Synthetic examples only**

A small engineering team is reviewing an npm dependency scan before a software release. The report has two rows that can be put into a consistent internal format. Does successfully representing those rows mean the underlying findings are verified, understood, or safe to deploy?

No. Normalization can make information easier to review, but it does not prove that the original evidence is reliable or complete.

## 1. Separate three evidence states

| Fixed example | Illustrative result | What the reviewer should do |
|---|---|---|
| Normalized | `UNVERIFIED` (`NORMALIZED_LOCAL_ONLY`) | Confirm the original evidence and scan scope. |
| Ambiguous | `UNKNOWN` (`INCOMPLETE_OR_AMBIGUOUS_REPORT`) | Keep unresolved evidence visible for manual review. |
| Rejected | `REJECT` (`REPORT_LIMIT_EXAMPLE`) | Treat the report as unprocessed; investigate through the approved workflow. |

The normalized and ambiguous examples each have two fictional findings. The latter has one unknown row. The rejected example represents an over-limit report; it did not actually receive or process one, so no finding counts are shown.

## 2. An illustrative machine-readable outcome

```json
{
  "case": "ambiguous",
  "mode": "SYNTHETIC_SAMPLE_ONLY",
  "status": "UNKNOWN",
  "code": "INCOMPLETE_OR_AMBIGUOUS_REPORT",
  "synthetic": true,
  "canAuthorizeDeployment": false,
  "summary": {
    "rawFindingCount": 2,
    "normalizedRows": 2,
    "unknownRows": 1
  }
}
```

This is a selected-field representation of a public fixed example, not a real scan result. Every sample denies deployment authorization. A successful retrieval of an example has no bearing on the safety of a real application.

## 3. Review checklist for small engineering teams

- Record the identity, time and scope of genuine evidence using your organization's existing workflow.
- Preserve uncertainty rather than hiding unresolved or unverified rows.
- Keep decisions about policy violations, vulnerability exceptions and deployments with the responsible human reviewer; an example status is not approval.
- Never paste scan reports, customer identifiers, package/path details, credentials, source code or incidents into a public issue.

The checklist is guidance for a review process, not features claimed for the preview.

## 4. Try it yourself

Open the supplied **ExceptionGuard_Interactive_Preview.html** in a modern browser. Select each fictional case to compare the evidence state and fixed response; switch between English and Traditional Chinese. It uses neither a backend nor network calls. The public GitHub repository also describes a separate fixed Node.js experiment. Neither preview processes real findings or offers a live API.

**Feedback question:** Which state is hardest to represent in your current review workflow, and what information would make the distinction clearer? Share only invented, non-identifying examples in [GitHub Issues](https://github.com/VITAJU-Nick/exceptionguard-preview/issues).

---

# 漏洞報告整理完成，不代表部署核准：npm 資安審查的三種狀態

**VITAJU · ExceptionGuard｜技術應用案例・合成範例**

想像一個中小型開發團隊，在發布軟體前，需要人工審查 npm 套件漏洞報告。把兩筆資料轉成一致格式後，真的能代表其風險已查證、審查完成或可以部署嗎？

不行。資料正規化能讓審查更清楚，但不等同證據完整或可靠。

## 三個固定示範狀態

| 情境 | 示意狀態 | 審查建議 |
|---|---|---|
| 已正規化 | UNVERIFIED（未驗證） | 另行確認原始證據及掃描範圍。 |
| 證據不明 | UNKNOWN（未知） | 保留未釐清項目，交由人員審查。 |
| 輸入拒絕 | REJECT（拒絕） | 視為未處理，依既有審查流程分析。 |

第一、第二種都有兩筆虛構發現；第二種其中一筆證據不明。第三種是超限拒絕的固定示例，沒有真正接收報告，不能推斷漏洞筆數。三種示例均回傳 `canAuthorizeDeployment: false`，不提供部署核准。

## 實際流程提醒

1. 在既有審查流程記錄真實證據的來源、時間及範圍。
2. 把未知與未驗證狀態明確保留，不以資料格式整理結果取代安全判斷。
3. 例外核准、風險接受、部署決策仍由授權人員處理，並非此展示功能。
4. 公開回饋請使用虛構資料，勿提供客戶、套件路徑、金鑰、真實漏洞報告或資安事件內容。

## 如何試用

以瀏覽器打開隨附的 **ExceptionGuard_Interactive_Preview.html**，切換三個固定案例並查看示意結果，支援中英文切換。不需註冊、不上傳資料、不呼叫後端。

目前為私人實作的公開概念展示，**並非真實掃描、例外管理、部署核准、商用 API 或合規認證服務。**

如果你是開發者或 IT 管理者，哪一種狀態最難在工作流程中釐清？歡迎透過 [GitHub Issues](https://github.com/VITAJU-Nick/exceptionguard-preview/issues) 提供非識別性虛構例子。

## Sources / 參考

- [ExceptionGuard public repository and fixed-example README](https://github.com/VITAJU-Nick/exceptionguard-preview)
- [Public FAQ and boundaries](https://github.com/VITAJU-Nick/exceptionguard-preview/blob/main/FAQ.md)
- [VITAJU Guard Series](https://github.com/VITAJU-Nick)

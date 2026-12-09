const fs = require("node:fs");

const ENGINE_VERSION = "myeongri-engine-v1";
const MODEL_PRICES = Object.freeze({
  "gpt-4.1-mini": { input: 0.40, cache: 0.10, output: 1.60 },
  "gpt-5-mini": { input: 0.25, cache: 0.025, output: 2 },
  "gpt-5.2": { input: 1.75, cache: 0.175, output: 14 },
  "gpt-5.4-mini": { input: 0.75, cache: 0.075, output: 4.50 },
});

function estimateCostUSD(model, usage) {
  const family = Object.keys(MODEL_PRICES).find(id => model === id || model.startsWith(id + "-2"));
  if (!family || !usage) return null;
  const { input, cache, output } = MODEL_PRICES[family];
  const count = Number(usage.prompt_tokens || 0);
  const cached = Math.min(count, Number(usage.prompt_tokens_details?.cached_tokens || 0));
  return ((count - cached) * input + cached * cache + Number(usage.completion_tokens || 0) * output) / 1_000_000;
}

function createReportEngine({ client, env = process.env, onMetric } = {}) {
  const metricsPath = env.SAJUWAR_ENGINE_METRICS_PATH;
  const selected = {
    free: env.SAJUWAR_FREE_MODEL || "gpt-4.1-mini",
    entry: env.SAJUWAR_ENTRY_MODEL || "gpt-4.1-mini",
    master: env.SAJUWAR_MASTER_MODEL || "gpt-4.1-mini",
  };
  const effort = { free: "low", entry: "low", master: "medium" };

  function record(event) {
    if (onMetric) onMetric(event);
    if (!metricsPath) return;
    try {
      fs.appendFileSync(metricsPath, JSON.stringify(event) + "\n", { encoding: "utf8", mode: 0o600 });
    } catch {
      console.error("SAJUWAR engine metrics write failed");
    }
  }

  async function complete({ tier, purpose, messages, maxTokens, timeoutMs, requestId, responseFormat }) {
    if (!client) throw Object.assign(new Error("Model unavailable"), { code: "MODEL_UNAVAILABLE" });
    const model = selected[tier];
    if (!model) throw new Error("Unknown report tier");
    const isReasoning = /^gpt-5(?:[.-]|$)/.test(model);
    const config = isReasoning
      ? { max_completion_tokens: Math.ceil(maxTokens * 1.5), reasoning_effort: effort[tier] }
      : { max_tokens: maxTokens, temperature: 0.4 };
    const started = Date.now();
    let usage;
    let ok = false;
    try {
      const completion = await client.chat.completions.create({ model, messages, ...config, ...(responseFormat ? { response_format: responseFormat } : {}) }, { timeout: timeoutMs, maxRetries: 0 });
      usage = completion.usage;
      const response = completion.choices?.[0];
      ok = Boolean(response?.message?.content) && response.finish_reason !== "length";
      return { text: String(response?.message?.content || "").trim(), truncated: response?.finish_reason === "length" };
    } finally {
      record({
        tier, model, elapsedMs: Date.now() - started, requestId, purpose, ok,
        inputTokens: usage?.prompt_tokens ?? null,
        cachedInputTokens: usage?.prompt_tokens_details?.cached_tokens ?? null,
        outputTokens: usage?.completion_tokens ?? null,
        reasoningTokens: usage?.completion_tokens_details?.reasoning_tokens ?? null,
        estimatedCostUSD: estimateCostUSD(model, usage),
      });
    }
  }

  async function generateVerified(request, { normalize = value => value, validate, attempts = 3 } = {}) {
    let feedback = [];
    let issues = [];
    for (let attempt = 0; attempt < attempts; attempt += 1) {
      const messages = [...request.messages];
      if (feedback.length) {
        messages.push({
          role: "user",
          content: "이전 결과의 검증에서 다음 항목을 수정해야 합니다. 제공된 근거만 사용해 앞선 결과 전체를 다시 작성하세요.\n" + feedback.join("\n"),
        });
      }
      let output;
      try {
        output = await complete({ ...request, messages });
      } catch (error) {
        const status = Number(error.status || 0);
        if (status === 400 || status === 401 || status === 403 || status === 404 || error.code === "MODEL_UNAVAILABLE" || attempt === attempts - 1) throw error;
        feedback = ["이전 생성 요청이 완료되지 않았습니다."];
        continue;
      }
      if (output.truncated || !output.text) {
        feedback = ["응답이 중단되었습니다. 정해진 구성과 필수 근거를 유지하면서 분량을 조절하세요."];
        continue;
      }
      const normalized = normalize(output.text);
      const review = validate(normalized);
      if (review.ok) return normalized;
      issues = review.issues.map(issue => issue.code).filter(Boolean);
      feedback = review.issues.map(issue => issue.message).filter(Boolean).slice(0, 8);
    }
    throw Object.assign(new Error("Report did not pass verification"), { code: "REPORT_VERIFICATION_FAILED", issues });
  }

  return { complete, generateVerified };
}

function reportNeedsRegeneration(report) {
  return report?.engine_version !== ENGINE_VERSION;
}

module.exports = { ENGINE_VERSION, createReportEngine, estimateCostUSD, reportNeedsRegeneration };

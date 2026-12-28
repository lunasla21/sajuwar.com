const os = require('node:os');
const path = require('node:path');

const privateNames = [
  'sajuwar_pro_library_v2_private.json',
  'sajuwar-pro-knowledge.json',
  'pro-knowledge.json',
];
const privateQuoteLength = 50;

function matchesFileOrSibling(file, prefix) {
  return file === prefix || file.startsWith(`${prefix}.`);
}

function createProKnowledgePathGuard(
  publicRoot,
  knowledgePath = process.env.SAJUWAR_PRO_KNOWLEDGE_PATH || path.join(os.tmpdir(), 'sajuwar-pro-knowledge.json'),
) {
  const relative = path.relative(publicRoot, path.resolve(knowledgePath));
  const insideRoot = relative && relative !== '..' && !relative.startsWith(`..${path.sep}`) && !path.isAbsolute(relative);
  const configuredPath = insideRoot ? `/${relative.split(path.sep).join('/')}`.toLowerCase() : '';

  // The caller passes the decoded, normalized static request pathname.
  return (requestPath) => {
    const normalized = requestPath.toLowerCase();
    return (configuredPath !== '' && matchesFileOrSibling(normalized, configuredPath)) ||
      privateNames.some((name) => matchesFileOrSibling(path.posix.basename(normalized), name)) ||
      /^sajuwar_master_books_[a-z0-9_-]+_private_test\.json(?:\.|$)/.test(path.posix.basename(normalized));
  };
}

function normalizeQuote(text) {
  return text.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
}

function protectPrivateKnowledgeReply(reply, privateTexts) {
  const normalizedReply = normalizeQuote(reply);
  if (normalizedReply.length < privateQuoteLength || !privateTexts.length) return reply;

  const windows = new Set();
  for (let index = 0; index <= normalizedReply.length - privateQuoteLength; index++) {
    windows.add(normalizedReply.slice(index, index + privateQuoteLength));
  }

  for (const text of privateTexts) {
    if (typeof text !== 'string') continue;
    const normalizedSource = normalizeQuote(text);
    for (let index = 0; index <= normalizedSource.length - privateQuoteLength; index++) {
      if (windows.has(normalizedSource.slice(index, index + privateQuoteLength))) {
        return '비공개 자료 보호를 위해 답변 표시를 보류했습니다. 해석 근거를 요약해 달라고 질문해 주세요.';
      }
    }
  }
  return reply;
}

module.exports = { createProKnowledgePathGuard, protectPrivateKnowledgeReply };

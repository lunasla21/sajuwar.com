// Only browser entry points and their assets belong to the static HTTP surface.
const PUBLIC_FILES = new Set([
  '/admin-bank.html', '/birth-profiles.html', '/fail.html', '/index.html',
  '/lecture.html', '/login.html', '/mypage.html', '/payment-result.html',
  '/payment.html', '/report-design.html', '/report-view.html', '/reports.html',
  '/signup.html', '/strategy-room.html', '/success.html', '/war-preview.html',
  '/analytics-client.js', '/battlefield-report.js', '/birth-profile-picker.js',
  '/birth-profiles-client.js', '/checkout-client.js', '/login-client.js',
  '/payment-result.js', '/policy.js', '/report-design.js', '/site-config.js',
  '/site-core.js', '/site-insights.js', '/battlefield-report.css',
  '/birth-profiles.css', '/commerce.css', '/login.css', '/policy.css',
]);

const PUBLIC_INDEX = /^\/(?:payment|privacy|refund|support|terms)(?:\/(?:index\.html)?)?$/;
const PUBLIC_ASSET = /^\/assets\/(?:[a-z0-9_-]+\/)*[a-z0-9_-]+\.(?:css|gif|ico|jpe?g|png|svg|webp|woff2?)$/i;

function publicStatic(express, root) {
  const serve = express.static(root, { dotfiles: 'deny' });
  return (req, res, next) => {
    let pathname;
    try {
      pathname = decodeURIComponent(req.path);
    } catch {
      return res.status(400).end();
    }
    if (PUBLIC_FILES.has(pathname) || PUBLIC_INDEX.test(pathname) || PUBLIC_ASSET.test(pathname)) {
      return serve(req, res, next);
    }
    return next();
  };
}

// A positive allowlist avoids returning prompt text, customer data, source paths,
// provider errors or unsanitized model output even from authenticated diagnostics.
const DIAGNOSTIC_NUMBERS = [
  'attempts', 'validation_attempts', 'provider_calls', 'retrieved_count',
  'used_dataset_count', 'chapter_count', 'input_tokens', 'cached_input_tokens',
  'output_tokens', 'latency_ms', 'duration_ms',
];
const DIAGNOSTIC_FLAGS = ['validated', 'fallback'];

function pruneDiagnostic(payload = {}) {
  const metadata = {};
  for (const key of DIAGNOSTIC_NUMBERS) {
    if (Number.isSafeInteger(payload[key]) && payload[key] >= 0) metadata[key] = payload[key];
  }
  for (const key of DIAGNOSTIC_FLAGS) {
    if (typeof payload[key] === 'boolean') metadata[key] = payload[key];
  }
  return metadata;
}

module.exports = { publicStatic, pruneDiagnostic };

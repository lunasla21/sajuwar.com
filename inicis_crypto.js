// KG INICIS signing primitives. No network calls or live activation in this module.
const crypto = require('node:crypto');
const sha256 = value => crypto.createHash('sha256').update(value,'utf8').digest('hex');
const sha512 = (value, encoding='hex') => crypto.createHash('sha512').update(value,'utf8').digest(encoding);
function validateOrder(oid, amount) {
  if (!/^[A-Za-z0-9_-]{1,40}$/.test(oid) || !Number.isSafeInteger(amount) || amount < 1 || amount > 99999999) throw new Error('Invalid order');
}
function pcSignature({oid,amount,timestamp,signKey}) {
  validateOrder(oid,amount);
  if (!signKey || !/^\d{13}$/.test(String(timestamp))) throw new Error('Invalid signing configuration');
  return { signature:sha256('oid='+oid+'&price='+amount+'&timestamp='+timestamp), verification:sha256('oid='+oid+'&price='+amount+'&signKey='+signKey+'&timestamp='+timestamp), mKey:sha256(signKey) };
}
function mobileSignature({oid,amount,timestamp,hashKey}) {
  validateOrder(oid,amount);
  if (!hashKey || !/^\d{13}$/.test(String(timestamp))) throw new Error('Invalid signing configuration');
  return sha512(String(amount)+oid+timestamp+hashKey,'base64');
}
function refundSignature({apiKey,paymethod,timestamp,clientIp,mid,tid}) {
  if (![apiKey,paymethod,timestamp,clientIp,mid,tid].every(v=>typeof v==='string'&&v.length)) throw new Error('Missing refund configuration');
  return sha512(apiKey+'Refund'+paymethod+timestamp+clientIp+mid+tid);
}
function configuration(env=process.env) {
  const mode=env.SAJUWAR_INICIS_MODE==='live'?'live':'test';
  return {mode, configured:Boolean(env.SAJUWAR_INICIS_MID&&env.SAJUWAR_INICIS_SIGN_KEY&&env.SAJUWAR_INICIS_MOBILE_HASH_KEY), refundConfigured:Boolean(env.SAJUWAR_INICIS_API_KEY&&env.SAJUWAR_INICIS_CLIENT_IP), enabled:false};
}
module.exports={pcSignature,mobileSignature,refundSignature,configuration};

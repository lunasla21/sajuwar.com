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
function approvalSignature({authToken,timestamp,signKey}) {
  if(typeof authToken!=='string'||!authToken||authToken.length>4096||!signKey||!/^\d{13}$/.test(String(timestamp))) throw new Error('Invalid authorization');
  return {signature:sha256('authToken='+authToken+'&timestamp='+timestamp),verification:sha256('authToken='+authToken+'&signKey='+signKey+'&timestamp='+timestamp)};
}
function configuration(env=process.env) {
  const mode=env.SAJUWAR_INICIS_MODE==='live'?'live':'test';
  const prefix=mode==='live'?'SAJUWAR_INICIS_':'SAJUWAR_INICIS_TEST_';
  const mid=env[prefix+'MID']||'',signKey=env[prefix+'SIGN_KEY']||'',hashKey=env[prefix+'MOBILE_HASH_KEY']||'',apiKey=env[prefix+'API_KEY']||'',clientIp=env[prefix+'CLIENT_IP']||'';
  const configured=/^[A-Za-z0-9]{10}$/.test(mid)&&!!signKey&&!!hashKey&&(mode==='test'||mid.toLowerCase()!=='inipaytest');
  const refundConfigured=!!apiKey&&require('node:net').isIP(clientIp)===4;
  const enabled=configured&&(mode==='live'?env.SAJUWAR_INICIS_LIVE_ENABLED==='true'&&refundConfigured:env.SAJUWAR_INICIS_TEST_ENABLED==='true');
  return {mode,configured,refundConfigured,enabled,mid,signKey,hashKey,apiKey,clientIp};
}
module.exports={pcSignature,mobileSignature,refundSignature,approvalSignature,configuration};

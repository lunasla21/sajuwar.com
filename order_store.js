const fs = require("fs");
const path = require("path");
const { createHash } = require("node:crypto");
const { lunarToSolar } = require("manseryeok");

const ORDER_STATUS = {
  WAITING: "\uc785\uae08\ub300\uae30",
  CONFIRMED: "\ud655\uc778\uc644\ub8cc",
  CANCELED: "\ucde8\uc18c",
};

const PAYMENT_METHOD = {
  BANK_TRANSFER: "bank_transfer",
};

const PRODUCTS = {
pet_basic:{"id":"pet_basic","name":"우리 강아지 속마음 사주","type":"pet_report","amount":1000,"accessUrl":"/pet-saju.html?product=pet_basic"},
pet_bond:{"id":"pet_bond","name":"우리 강아지 견생 사용설명서","type":"pet_report","amount":4500,"accessUrl":"/pet-saju.html?product=pet_bond"},
pet_master:{"id":"pet_master","name":"견생 마스터북 : 너와 나의 운명","type":"pet_report","amount":9900,"accessUrl":"/pet-saju.html?product=pet_master"},
  premium_report: {
    id: "premium_report",
    name: "1,900원 사주 · 내 사주 전장 열기",
    type: "report",
    amount: 1900,
    accessUrl: "/report-view.html?product=premium_report",
  },
  premium_ai_report: {
    id: "premium_ai_report",
    name: "연간 전선 전략서",
    campaign_year: 2027,
    type: "report",
    amount: 9900,
    accessUrl: "/report-view.html?product=premium_ai_report",
  },
  master_intelligence_report: {
    id: "master_intelligence_report",
    name: "MASTER INTELLIGENCE REPORT",
    type: "report",
    amount: 9900,
    accessUrl: "/report-view.html?product=master_intelligence_report",
  },
  compatibility_report: {
    id: "compatibility_report",
    name: "\uc720\ub8cc \uad81\ud569 \ub9ac\ud3ec\ud2b8",
    type: "report",
    amount: 2900,
    accessUrl: "/index.html#compatibility-paid",
  },
  compatibility_connection: {
    id: "compatibility_connection",
    name: "운명의 연결고리",
    type: "report",
    amount: 1900,
    accessUrl: "/compatibility.html?product=compatibility_connection",
    requiresCompatibilityProfile: true,
  },
  compatibility_master: {
    id: "compatibility_master",
    name: "마스터 궁합북",
    type: "report",
    amount: 19800,
    accessUrl: "/compatibility.html?product=compatibility_master",
    requiresCompatibilityProfile: true,
  },
  compatibility_union: {
    id: "compatibility_union",
    name: "운명 공동체",
    type: "report",
    amount: 49800,
    accessUrl: "/compatibility.html?product=compatibility_union",
    requiresCompatibilityProfile: true,
  },
  saju_lecture: {
    id: "saju_lecture",
    name: "\uc0ac\uc8fc\uc804\uc7c1 \uac15\uc758",
    type: "lecture",
    amount: 99000,
    accessUrl: "/lecture.html",
  },
};

const COMPATIBILITY_PRODUCT_IDS = Object.freeze(Object.values(PRODUCTS)
  .filter(product => product.requiresCompatibilityProfile)
  .map(product => product.id));
const COMPATIBILITY_RELATIONSHIP_TYPES = Object.freeze([
  "연애 궁합", "결혼 궁합", "재회 궁합", "사업 궁합", "가족 궁합", "인간관계 궁합",
]);

function makeError(message, status, extra = {}) {
  const error = new Error(message);
  error.status = status;
  Object.assign(error, extra);
  return error;
}

function normalizeCompatibilityProfile(profile) {
  if (!profile || !Array.isArray(profile.people) || profile.people.length !== 2 ||
      !COMPATIBILITY_RELATIONSHIP_TYPES.includes(profile.relationshipType)) {
    throw makeError("두 사람의 출생정보와 궁합 유형을 확인해주세요.", 400);
  }

  const people = profile.people.map((person, index) => {
    const { name, birth, time, gender, calendarType } = person || {};
    const displayName = typeof name === "string" ? name.trim().normalize() : "";
    const label = index === 0 ? "첫 번째 사람" : "두 번째 사람";
    if (!displayName || displayName.length > 30 || /\p{Cc}/u.test(displayName) ||
        typeof birth !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(birth) ||
        typeof time !== "string" || !/^([01]\d|2[0-3]):[0-5]\d$/.test(time) ||
        !["male", "female", "unspecified"].includes(gender) || !["solar", "lunar"].includes(calendarType)) {
      throw makeError(`${label}의 출생정보를 확인해주세요.`, 400);
    }

    const [year, month, day] = birth.split("-").map(Number);
    const dateError = () => makeError(`${label}의 달력과 생년월일을 확인해주세요.`, 400);
    if (year < 1900 || year > 2099 || month < 1 || month > 12 || day < 1) throw dateError();
    if (calendarType === "lunar") {
      try {
        lunarToSolar(year, month, day, false);
      } catch {
        throw dateError();
      }
    } else if (day > new Date(Date.UTC(year, month, 0)).getUTCDate()) {
      throw dateError();
    }

    return { name: displayName, birth, time, gender, calendarType };
  });

  return { people, relationshipType: profile.relationshipType };
}

function compatibilityProfileKey(profile) {
  const people = profile.people.map(({ name, birth, time, gender, calendarType }) =>
    JSON.stringify([name.toLowerCase(), birth, time, gender, calendarType])).sort();
  return createHash("sha256").update(JSON.stringify([profile.relationshipType, people])).digest("hex");
}

function normalizePetProfile(p={},productId="pet_basic"){const name=String(p.name||"").trim().slice(0,40),birth=String(p.birth||""),time=String(p.time||""),owner=String(p.owner||"");const validDate=s=>/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s+"T00:00:00Z"))&&new Date(s+"T00:00:00Z").toISOString().slice(0,10)===s&&s>="1900-01-01"&&s<=new Date().toLocaleDateString("sv-SE",{timeZone:"Asia/Seoul"});if(!name||!validDate(birth)||(time&&!/^([01]\d|2[0-3]):[0-5]\d$/.test(time))||(owner&&!validDate(owner)))throw makeError("반려견 및 보호자의 출생정보를 확인해주세요.",400);return {name,birth,time:p.unknown===true?"":time,unknown:p.unknown===true,owner,breed:String(p.breed||"").slice(0,50),sex:["수컷","암컷"].includes(p.sex)?p.sex:"모름",bond:String(p.bond||"").slice(0,80),learn:String(p.learn||"").slice(0,80),toilet:String(p.toilet||"").slice(0,80),walk:String(p.walk||"").slice(0,80)};}
function petKey(p){return createHash("sha256").update(JSON.stringify([p.name,p.birth,p.time,p.unknown,p.owner])).digest("hex");}
// New digital report orders have a three-calendar-month access window in Korean time.
// Legacy orders and purchases without a deadline retain their original entitlement.
function reportAccessDeadline(confirmedAt) {
  const instant=Date.parse(confirmedAt);
  if (!Number.isFinite(instant)) throw new Error("Invalid confirmation time");
  const shift=9*60*60*1000;
  const d=new Date(instant+shift);
  const day=d.getUTCDate();
  d.setUTCDate(1);
  d.setUTCMonth(d.getUTCMonth()+3);
  const lastDay=new Date(Date.UTC(d.getUTCFullYear(),d.getUTCMonth()+1,0)).getUTCDate();
  d.setUTCDate(Math.min(day,lastDay));
  return new Date(d.getTime()-shift).toISOString();
}
function accessIsActive(record) {
  return !!record && (!record.access_expires_at || (Number.isFinite(Date.parse(record.access_expires_at)) && Date.parse(record.access_expires_at)>Date.now()));
}
function createOrderStore(baseDir) {
  const dataDir = process.env.SAJUWAR_DATA_DIR || path.join(baseDir, "data");
  const ordersPath = path.join(dataDir, "orders.json");
  const purchasesPath = path.join(dataDir, "purchases.json");

  function ensureJsonFile(filePath) {
    if (!fs.existsSync(dataDir)) fs.mkdirSync(dataDir, { recursive: true });
    if (!fs.existsSync(filePath)) fs.writeFileSync(filePath, "[]", "utf8");
  }

  function readJson(filePath) {
    ensureJsonFile(filePath);
    try {
      const parsed = JSON.parse(fs.readFileSync(filePath, "utf8"));
      return Array.isArray(parsed) ? parsed : [];
    } catch (error) {
      return [];
    }
  }

  function writeJson(filePath, items) {
    ensureJsonFile(filePath);
    fs.writeFileSync(filePath, `${JSON.stringify(items, null, 2)}\n`, "utf8");
  }

  function listOrders() {
    return readJson(ordersPath).sort((a, b) => new Date(b.ordered_at) - new Date(a.ordered_at));
  }

  function listPurchases() {
    return readJson(purchasesPath);
  }

  function writePurchases(purchases) {
    writeJson(purchasesPath, purchases);
  }

  function makeOrderId() {
    const stamp = new Date()
      .toISOString()
      .replace(/[-:TZ.]/g, "")
      .slice(0, 14);
    const random = Math.random().toString(36).slice(2, 7).toUpperCase();
    return `SW${stamp}${random}`;
  }

  function normalizeUser(payload = {}) {
    const email = String(payload.email || "").trim().toLowerCase();
    const phone = String(payload.phone || "").trim();
    return {
      user_id: String(payload.user_id || email || phone || "").trim(),
      name: String(payload.name || "").trim(),
      email,
      phone,
    };
  }

  const multiReport = id => ["premium_report","premium_ai_report","master_intelligence_report"].includes(id);
  function findDuplicateOrder({user_id, product_id, profile, compatibilityProfile}) {
    const key = profile ? reportProfileKey(profile) : "";
    const pairKey = COMPATIBILITY_PRODUCT_IDS.includes(product_id)
      ? compatibilityProfileKey(normalizeCompatibilityProfile(compatibilityProfile))
      : null;
    const purchases = listPurchases();
    return listOrders().find(o => {
      if(o.user_id !== user_id || o.product_id !== product_id || o.status === ORDER_STATUS.CANCELED || (o.status === ORDER_STATUS.CONFIRMED && !accessIsActive(o))) return false;
      if (pairKey) return o.compatibility_profile_key === pairKey;
      if(!multiReport(product_id)) return true;
      const existing = purchases.find(p => p.order_id === o.id);
      const assigned = existing?.report_profile || o.report_profile;
      return assigned ? (!key || reportProfileKey(assigned) === key) : true;
    }) || null;
  }
  function createBankTransferOrder(payload = {}) {
    if (typeof payload.product_id !== "string" || !Object.hasOwn(PRODUCTS, payload.product_id)) throw makeError("Invalid product id", 400);
    const product = PRODUCTS[payload.product_id];

    const user = normalizeUser(payload);
    if (!user.user_id || !user.name || !user.email || !user.phone) {
      throw makeError("Login required", 401);
    }

    const amount = Number(payload.amount || product.amount);
    if (amount !== product.amount) throw makeError("Invalid product amount", 400);

    const profile = multiReport(product.id) ? normalizeReportProfile(payload.report_profile || {}) : null;
    if (profile && (!profile.name || !/^\d{4}-\d{2}-\d{2}$/.test(profile.birth) || !/^\d{2}:\d{2}$/.test(profile.time) || !["male","female"].includes(profile.gender) || !["solar","lunar"].includes(profile.calendarType))) throw makeError("분석 대상의 출생정보를 입력해주세요.",400);
    const compatibilityProfile = product.requiresCompatibilityProfile
      ? normalizeCompatibilityProfile(payload.compatibility_profile)
      : null;
    const petProfile=product.type==="pet_report"?normalizePetProfile(payload.pet_profile,product.id):null;
    const duplicate=petProfile?listOrders().find(x=>x.user_id===user.user_id&&x.product_id===product.id&&x.status!==ORDER_STATUS.CANCELED&&(x.status!==ORDER_STATUS.CONFIRMED||accessIsActive(x))&&x.pet_profile_key===petKey(petProfile)):findDuplicateOrder({user_id:user.user_id,product_id:product.id,profile,compatibilityProfile});
    if (duplicate) {
      throw makeError(
        duplicate.status === ORDER_STATUS.CONFIRMED
          ? "이미 구매한 분석 대상입니다. 내 작전실에서 기존 리포트를 열어주세요."
          : "기존 입금 대기 주문이 있습니다. 내 작전실에서 확인해주세요.",
        409,
        { order: duplicate }
      );
    }

    const order = {
      id: makeOrderId(),
      user_id: user.user_id,
      user_name: user.name,
      email: user.email,
      phone: user.phone,
      product_id: product.id,
      product_name: product.name,
      product_type: product.type,
      ...(product.campaign_year ? {campaign_year:product.campaign_year} : {}),
      ...(["report","pet_report"].includes(product.type) ? {access_period_months:3} : {}),
      amount,
      payment_method: ["toss","inicis"].includes(payload.payment_method) ? payload.payment_method : PAYMENT_METHOD.BANK_TRANSFER,
      payment_mode: payload.payment_mode || null,
      terms_accepted_at: payload.terms_accepted ? new Date().toISOString() : null,
      depositor_name: String(payload.depositor_name || user.name).trim(),
      application: String(payload.application || "").trim(),
      ...(profile ? {report_profile:profile} : {}),
      ...(petProfile?{pet_profile:petProfile,pet_profile_key:petKey(petProfile)}:{}),
      ...(compatibilityProfile ? {
        compatibility_profile: compatibilityProfile,
        compatibility_profile_key: compatibilityProfileKey(compatibilityProfile),
      } : {}),
      status: ORDER_STATUS.WAITING,
      ordered_at: new Date().toISOString(),
      deposit_marked_at: null,
      confirmed_at: null,
      canceled_at: null,
    };

    const orders = readJson(ordersPath);
    orders.push(order);
    writeJson(ordersPath, orders);
    return order;
  }

  function updateOrder(orderId, updater) {
    const orders = readJson(ordersPath);
    const index = orders.findIndex((order) => order.id === orderId);
    if (index === -1) return null;
    orders[index] = updater(orders[index]);
    writeJson(ordersPath, orders);
    return orders[index];
  }

  function findOrder(orderId) {
    return readJson(ordersPath).find((order) => order.id === orderId) || null;
  }

  function markDepositWaiting(orderId, depositorName, userId) {
    const order = findOrder(orderId);
    if (!order) return null;
    if (userId && order.user_id !== userId) throw makeError("Order owner mismatch", 403);
    if(order.payment_method==="inicis") throw makeError("이니시스 카드 주문은 입금 처리할 수 없습니다.",409);
    if (order.status === ORDER_STATUS.CANCELED) throw makeError("Canceled order", 409);
    return updateOrder(orderId, (current) => ({
      ...current,
      depositor_name: String(depositorName || current.depositor_name || "").trim(),
      status: current.status === ORDER_STATUS.CONFIRMED ? ORDER_STATUS.CONFIRMED : ORDER_STATUS.WAITING,
      deposit_marked_at: current.deposit_marked_at || new Date().toISOString(),
    }));
  }

  function activatePurchase(order) {
    if (!order) throw makeError("order not found", 404);
    if (order.status === ORDER_STATUS.CANCELED) throw makeError("Canceled order cannot be confirmed", 409);

    const activatedAt = new Date().toISOString();
    const confirmedOrder = updateOrder(order.id, (current) => ({
      ...current,
      status: ORDER_STATUS.CONFIRMED,
      confirmed_at: current.confirmed_at || activatedAt,
      ...(current.access_period_months===3 ? {access_expires_at:current.access_expires_at || reportAccessDeadline(current.confirmed_at || activatedAt)} : {}),
    }));

    const purchases = readJson(purchasesPath);
    const boundToOrder = order.access_period_months===3 || multiReport(order.product_id) || COMPATIBILITY_PRODUCT_IDS.includes(order.product_id) || PRODUCTS[order.product_id]?.type==='pet_report';
    const existingIndex = purchases.findIndex(
      (purchase) => purchase.user_id === order.user_id && purchase.product_id === order.product_id && (!boundToOrder || purchase.order_id === order.id)
    );
    const purchase = {
      ...(existingIndex >= 0 ? purchases[existingIndex] : {}),
      id: existingIndex >= 0 ? purchases[existingIndex].id : `PUR_${order.id}`,
      user_id: order.user_id,
      product_id: order.product_id,
      product_name: order.product_name,
      product_type: order.product_type,
      order_id: existingIndex >= 0 ? purchases[existingIndex].order_id : order.id,
      activated_at: existingIndex >= 0 ? purchases[existingIndex].activated_at : activatedAt,
      ...(confirmedOrder.access_expires_at ? {access_expires_at:confirmedOrder.access_expires_at} : {}),
      ...(order.pet_profile?{pet_profile:order.pet_profile,pet_profile_key:order.pet_profile_key}:{}),
      ...(existingIndex < 0 && order.report_profile ? {report_profile:order.report_profile,report_profile_key:reportProfileKey(order.report_profile)} : {}),
      ...(existingIndex < 0 && order.compatibility_profile ? {
        compatibility_profile: order.compatibility_profile,
        compatibility_profile_key: order.compatibility_profile_key,
      } : {}),
    };

    if (existingIndex >= 0) purchases[existingIndex] = purchase;
    else purchases.push(purchase);
    writeJson(purchasesPath, purchases);
    return { order: confirmedOrder, purchase, duplicate: existingIndex >= 0 };
  }

  function revokePurchase(orderId) {
    const order = findOrder(orderId);
    if (!order) return null;
    if (order.status === ORDER_STATUS.CANCELED) throw makeError("Canceled order cannot be reverted", 409);

    const purchases = listPurchases();
    const purchase = purchases.find((item) => item.order_id === orderId);
    const nextPurchases = purchases.filter((item) => item.order_id !== orderId);
    writePurchases(nextPurchases);

    const revertedOrder = updateOrder(orderId, (current) => ({
      ...current,
      status: ORDER_STATUS.WAITING,
      confirmed_at: null,
    }));
    return { order: revertedOrder, removed_purchase: purchase || null };
  }

  function markPurchaseAccess({ user_id, product_id, access_type = "view" }) {
    const purchases = listPurchases();
    const index = purchases.findIndex(
      (purchase) => usablePurchase(purchase) && purchase.user_id === user_id && purchase.product_id === product_id
    );
    if (index === -1) return null;
    const now = new Date().toISOString();
    purchases[index] = {
      ...purchases[index],
      access_count: Number(purchases[index].access_count || 0) + 1,
      last_accessed_at: now,
      last_access_type: access_type,
    };
    writePurchases(purchases);
    return purchases[index];
  }

  function normalizeReportProfile(profile = {}) {
    return {
      name: String(profile.name || "").trim(),
      birth: String(profile.birth || "").trim(),
      time: String(profile.time || "").trim(),
      gender: String(profile.gender || "").trim(),
      calendarType: String(profile.calendarType || "solar").trim(),
      timeUnknown: profile.timeUnknown === true,
      birthCountry: String(profile.birthCountry || "KR").trim(),
      birthRegion: String(profile.birthRegion || "서울").trim(),
    };
  }

  function reportProfileKey(profile = {}) {
    const normalized = normalizeReportProfile(profile);
    return [
      normalized.name,
      normalized.birth,
      normalized.time,
      normalized.gender,
      normalized.calendarType,
      normalized.timeUnknown ? "unknown" : "known",
      normalized.birthCountry,
      normalized.birthRegion,
    ].join("|");
  }

  function usablePurchase(purchase) {
    if(!accessIsActive(purchase))return false;
    const order=findOrder(purchase.order_id);
    return order?.payment_method!=="inicis" || (order.status===ORDER_STATUS.CONFIRMED && order.inicis_stage==="approved");
  }
  function getPurchase({ user_id, product_id, order_id, profile }) {
    return listPurchases().find(
      (purchase) => usablePurchase(purchase) && purchase.user_id === user_id && purchase.product_id === product_id && (!order_id || purchase.order_id === order_id) && (!profile || !purchase.report_profile || reportProfileKey(purchase.report_profile) === reportProfileKey(profile))
    ) || null;
  }

  function ensureReportProfileAccess({ user_id, product_id = "premium_report", profile, order_id, correctBirthInfo = false }) {
    const purchases = listPurchases();
    const eligible = p => usablePurchase(p) && p.user_id === user_id && p.product_id === product_id && (!order_id || p.order_id === order_id);
    let index = purchases.findIndex(p => eligible(p) && p.report_profile && reportProfileKey(p.report_profile) === reportProfileKey(profile));
    if(index < 0) index = purchases.findIndex(p => eligible(p) && !p.report_profile);
    if(index < 0 && order_id) index = purchases.findIndex(eligible);
    if (index === -1) throw makeError("Purchase required", 403);

    const normalized = normalizeReportProfile(profile);
    const nextKey = reportProfileKey(normalized);
    const currentProfile = purchases[index].report_profile || null;
    const currentKey = currentProfile ? reportProfileKey(currentProfile) : "";

    if (purchases.some((p,i) => i !== index && usablePurchase(p) && p.user_id === user_id && p.product_id === product_id && p.report_profile && reportProfileKey(p.report_profile) === nextKey)) throw makeError("이 출생정보는 다른 구매 리포트에 이미 등록되어 있습니다.",409);

    if (currentProfile && currentKey !== nextKey && correctBirthInfo && product_id === "master_intelligence_report" && !purchases[index].birth_info_corrected_at && normalized.name === normalizeReportProfile(currentProfile).name && normalized.gender === normalizeReportProfile(currentProfile).gender) {
      purchases[index] = {...purchases[index], report_profile: normalized, report_profile_key: nextKey, birth_info_corrected_at: new Date().toISOString(), report_cache: null, report_expires_at: null};
      writePurchases(purchases);
      return purchases[index];
    }
    if (currentProfile && currentKey !== nextKey) {
      throw makeError("This purchase is already assigned to another birth profile", 403, {
        report_profile: currentProfile,
      });
    }

    if (!currentProfile || currentKey !== nextKey) {
      purchases[index] = {
        ...purchases[index],
        report_profile: normalized,
        report_profile_key: nextKey,
        report_profile_bound_at: new Date().toISOString(),
      };
      writePurchases(purchases);
    }

    return purchases[index];
  }

  function getReportCache({ user_id, product_id = "premium_report", order_id, profile }) {
    const purchase = getPurchase({ user_id, product_id, order_id, profile });
    if (!purchase || !purchase.report_cache) return null;
    const expiresAt = Date.parse(purchase.report_expires_at || "");
    if (!Number.isFinite(expiresAt) || expiresAt <= Date.now()) return null;
    return {
      response: purchase.report_cache,
      profile: purchase.report_profile || null,
      cached_at: purchase.report_cached_at,
      expires_at: purchase.report_expires_at,
    };
  }

  function saveReportCache({
    user_id,
    product_id = "premium_report",
    profile,
    response,
    ttl_ms = 24 * 60 * 60 * 1000,
  }) {
    const purchases = listPurchases();
    const index = purchases.findIndex(p => usablePurchase(p) && p.user_id === user_id && p.product_id === product_id && p.report_profile && reportProfileKey(p.report_profile) === reportProfileKey(profile));
    if (index === -1) throw makeError("Purchase required", 403);
    const now = new Date();
    purchases[index] = {
      ...purchases[index],
      report_profile: normalizeReportProfile(profile),
      report_profile_key: reportProfileKey(profile),
      report_cache: response,
      report_cached_at: now.toISOString(),
      report_expires_at: purchases[index].access_expires_at || new Date(now.getTime() + ttl_ms).toISOString(),
    };
    writePurchases(purchases);
    return getReportCache({ user_id, product_id, profile });
  }

  function cancelOrder(orderId) {
    const order = findOrder(orderId);
    if (!order) return null;
    if (order.status === ORDER_STATUS.CONFIRMED) {
      throw makeError("Confirmed order cannot be canceled", 409);
    }
    return updateOrder(orderId, (current) => ({
      ...current,
      status: ORDER_STATUS.CANCELED,
      canceled_at: current.canceled_at || new Date().toISOString(),
    }));
  }

  function findUserOrders({ email, phone, user_id }) {
    const normalizedEmail = String(email || "").trim().toLowerCase();
    const normalizedPhone = String(phone || "").trim();
    const normalizedUserId = String(user_id || "").trim();
    return listOrders().filter((order) => {
      return (
        (normalizedUserId && order.user_id === normalizedUserId) ||
        (normalizedEmail && order.email === normalizedEmail) ||
        (normalizedPhone && order.phone === normalizedPhone)
      );
    });
  }

  function hasPurchase({ email, phone, user_id, product_id, order_id }) {
    const orders = findUserOrders({ email, phone, user_id });
    const purchases = listPurchases();
    return orders.some((order) => {
      return (
        order.product_id === product_id &&
        (!order_id || order.id === order_id) &&
        order.status === ORDER_STATUS.CONFIRMED &&
        accessIsActive(order) &&
        purchases.some(
          (purchase) =>
            usablePurchase(purchase) && purchase.user_id === order.user_id &&
            purchase.product_id === order.product_id &&
            purchase.order_id === order.id
        )
      );
    });
  }

  return {
    ORDER_STATUS,
    PRODUCTS,
    activatePurchase,
    updateOrder,
    cancelOrder,
    createBankTransferOrder,
    findOrder,
    findDuplicateOrder,
    findUserOrders,
    getReportCache,
    getPurchase,
    hasPurchase,
    ensureReportProfileAccess,
    listOrders,
    listPurchases,
    markPurchaseAccess,
    markDepositWaiting,
    revokePurchase,
    saveReportCache,
  };
}

module.exports = {
  ORDER_STATUS,
  PAYMENT_METHOD,
  PRODUCTS,
  COMPATIBILITY_PRODUCT_IDS,
  COMPATIBILITY_RELATIONSHIP_TYPES,
  normalizeCompatibilityProfile,
  compatibilityProfileKey,
  reportAccessDeadline,
  createOrderStore,
};

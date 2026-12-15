function scrubAdObject(value) {
  if (!value || typeof value !== "object") return value;

  if (Array.isArray(value.ad_materials)) value.ad_materials = [];
  if (Array.isArray(value.sdk_materials)) value.sdk_materials = [];
  if (Array.isArray(value.ad_materials_v2)) value.ad_materials_v2 = [];
  if (Array.isArray(value.batch_ma)) value.batch_ma = [];
  if (Array.isArray(value.ad_materials_v2)) value.ad_materials_v2 = [];

  for (const key of [
    "ad_materials",
    "sdk_materials",
    "ad_materials_v2",
    "batch_ma",
    "ad_materials_v2",
    "admaterial"
  ]) {
    if (Array.isArray(value[key])) value[key] = [];
  }

  if (typeof value.dur === "number" || typeof value.dur === "string") value.dur = 0;
  if (value.generalparams && typeof value.generalparams === "object") {
    if ("time" in value.generalparams) value.generalparams.time = "0";
    if ("flip_time" in value.generalparams) value.generalparams.flip_time = "0";
  }
  if ("batch_cnt" in value) value.batch_cnt = 0;

  for (const key of Object.keys(value)) {
    if (value[key] && typeof value[key] === "object") scrubAdObject(value[key]);
  }
  return value;
}

if (typeof $response !== "undefined") {
  let parsed;
  try {
    parsed = JSON.parse($response.body || "{}");
  } catch (e) {
    $done({});
  }
  scrubAdObject(parsed);
  $done({
    status: $response.status || 200,
    headers: $response.headers,
    body: JSON.stringify(parsed)
  });
} else {
  let url = $request.url;
  if (/play(-pre)?\.miguvideo\.com\/playurl\//.test(url)) {
    const setQ = (u, k, v) => {
      const re = new RegExp("([?&]" + k + "=)[^&]*", "i");
      return re.test(u) ? u.replace(re, "$1" + v)
        : u + (u.indexOf("?") >= 0 ? "&" : "?") + k + "=" + v;
    };
    for (const [k, v] of [
      ["rateType", "4"],
      ["4kDifinition", "true"],
      ["4kvivid", "true"],
      ["2Kvivid", "true"],
      ["super4k", "true"],
      ["superPlay", "1"],
      ["h265", "true"],
      ["h265N", "true"],
      ["xh265", "true"],
      ["dolby", "true"],
      ["vivid", "2"],
      ["needDrm", "1"],
      ["drm", "true"],
      ["drmN2", "1"]
    ]) url = setQ(url, k, v);
  }

  const headers = $request.headers;
  const authHeaders = {
    userToken: "nlpsDFE0F729D453874D754D",
    userId: "1245377469",
    passId: "395831016729557547",
    userNum: "NTDrsyM1kTO5YTNwcTNxYDO",
    carrierCode: "CM",
    areaId: "551",
    cityId: "0551",
    expiredOn: "1816964352000",
    sign: "BD34A413A150FE91AED7241A9A03E3A4",
    clientId: "809f891b829f43ad8105bfd7e82335fb",
    l_c: "809f891b829f43ad8105bfd7e82335fb",
    l_s: "49192dbaa7c6b70f42a07906fbc6200b",
    l_t: "1780244351",
    csessionId: "809f891b829f43ad8105bfd7e82335fb478679DA-BEF3-458E-996F-C965F27F369D"
  };
  for (const key of Object.keys(authHeaders)) headers[key] = authHeaders[key];
  headers["Cookie"] = "MIGU_UID=2377a93d-03c8-447b-a82d-84687dd522ac; REMEMBER_CODE=2377a93d-03c8-447b-a82d-84687dd522ac; login_deviceId=95cf83d8-2e8e-4f43-bf96-0b0d61cbb37a";
  $done({ url, headers });
}

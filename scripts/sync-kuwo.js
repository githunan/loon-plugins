#!/usr/bin/env node
const fs = require('fs');

const TASK_URL = 'https://raw.githubusercontent.com/githunan/loon-plugins/main/plugins/kuwo/scripts/kuwotask.js';
const FALLBACK_QUERY = 'https://integralapi.kuwo.cn/api/v1/online/sign/getExchangeAward?loginUid=${uid}&loginSid=${sid}&platform=ios&source=kwplayer_ip_11.1.0.0_TJ.ipa&version=11.1.0.0&quotaId=161&exchangeType=svip';

function read(file) {
  return fs.readFileSync(file, 'utf8');
}

function looksLikeErrorPage(text) {
  const head = text.slice(0, 300).toLowerCase();
  return head.startsWith('<!doctype html') || head.startsWith('<html');
}

function isTaskScript(text) {
  return text.length > 5000
    && text.includes('酷我音乐')
    && text.includes('async function Convert')
    && text.includes('getExchangeAward')
    && text.includes('integralapi.kuwo.cn')
    && !looksLikeErrorPage(text);
}

function isExchangeSource(text) {
  return text.length > 5000
    && text.includes('酷我音乐')
    && text.includes('async function Convert')
    && /getExchangeAward\?[^`'"]*exchangeType=(?:vip|svip)/.test(text)
    && !looksLikeErrorPage(text);
}

function exchangeQuery(text) {
  const match = text.match(/getExchangeAward\?[^`'"]*exchangeType=(?:vip|svip)[^`'"]*/);
  if (!match) return null;
  return match[0]
    .replace(/\$\{loginUid\}/g, '${uid}')
    .replace(/\$\{loginSid\}/g, '${sid}');
}

function once(text, from, to) {
  const found = text.indexOf(from);
  if (found < 0 || text.indexOf(from, found + from.length) !== -1) return null;
  return text.replace(from, to);
}

function enableExchangeSwitch(text) {
  const steps = [
    [
      'async function runCron() {\n    $.log("🔔 脚本开始运行...");',
      'async function runCron() {\n    $.log("🔔 脚本开始运行...");\n    const cronNow = new Date();\n    if (cronNow.getHours() >= 7 && cronNow.getHours() < BUSINESS_CONSTANTS.LAST_RUN_HOUR && cronNow.getMinutes() === 0) {\n        const delay = Math.floor(Math.random() * 5 * 60 * 1000);\n        $.log(`白天任务错峰: 随机等待 ${(delay / 60000).toFixed(1)} 分钟`);\n        await sleep(delay);\n    }',
    ],
    [
      'let args = { phone: "", ocr: "", notify: "1" };',
      'let args = { phone: "", ocr: "", notify: "1", exchange: "1", luxury: "0" };',
    ],
    [
      'args.notify = input[2] !== undefined ? input[2] : "1";',
      'args.notify = input[2] !== undefined ? input[2] : "1";\n            args.exchange = input[3] !== undefined ? input[3] : "1";\n            args.luxury = input[4] !== undefined ? input[4] : "0";',
    ],
    [
      `            if (input.notify !== undefined) {
                args.notify = (input.notify === true || input.notify === "true" || input.notify === "1" || input.notify === 1) ? "1" : "0";
            }`,
      `            if (input.notify !== undefined) {
                args.notify = (input.notify === true || input.notify === "true" || input.notify === "1" || input.notify === 1) ? "1" : "0";
            }
            if (input.exchange !== undefined) {
                args.exchange = (input.exchange === true || input.exchange === "true" || input.exchange === "1" || input.exchange === 1) ? "1" : "0";
            }
            if (input.luxury !== undefined) {
                args.luxury = (input.luxury === true || input.luxury === "true" || input.luxury === "1" || input.luxury === 1) ? "1" : "0";
            }`,
    ],
    [
      '        args.notify = String(args.notify || "1");\n        return args;',
      '        args.notify = String(args.notify || "1");\n        args.exchange = (args.exchange === true || args.exchange === "true" || args.exchange === "1" || args.exchange === 1) ? "1" : "0";\n        args.luxury = (args.luxury === true || args.luxury === "true" || args.luxury === "1" || args.luxury === 1) ? "1" : "0";\n        return args;',
    ],
    [
      `        if (args.notify) {
            args.notify = (args.notify === "true" || args.notify === "1") ? "1" : "0";
        }`,
      `        if (args.notify) {
            args.notify = (args.notify === "true" || args.notify === "1") ? "1" : "0";
        }
        args.exchange = (args.exchange === "true" || args.exchange === "1") ? "1" : "0";
        args.luxury = (args.luxury === "true" || args.luxury === "1") ? "1" : "0";`,
    ],
    [
      `        if (arr[2] !== undefined) {
            args.notify = (arr[2].trim() === "true" || arr[2].trim() === "1") ? "1" : "0";
        }`,
      `        if (arr[2] !== undefined) {
            args.notify = (arr[2].trim() === "true" || arr[2].trim() === "1") ? "1" : "0";
        }
        if (arr[3] !== undefined) {
            args.exchange = (arr[3].trim() === "true" || arr[3].trim() === "1") ? "1" : "0";
        }
        if (arr[4] !== undefined) {
            args.luxury = (arr[4].trim() === "true" || arr[4].trim() === "1") ? "1" : "0";
        }`,
    ],
    [
      '    MIN_SCORE_FOR_CONVERT: 150000,  // 最低兑换积分阈值',
      '    MIN_SCORE_FOR_CONVERT: 50000,  // 7天超级会员所需积分\n    MIN_SCORE_FOR_LUXURY: 150000,  // 31天豪华VIP所需积分\n    EXCHANGE_JITTER_MS: 180000,     // 定时兑换随机等待上限',
    ],
    [
      '    NOTIFY: ARGS.notify || "1",\n    KEY: "cookie_kuwo_v2"',
      '    NOTIFY: ARGS.notify || "1",\n    EXCHANGE: ARGS.exchange === "1" ? "1" : "0",\n    LUXURY: ARGS.luxury === "1" ? "1" : "0",\n    KEY: "cookie_kuwo_v2"',
    ],
    [
      'console.log(`每次通知: ${ARGS.notify === "1" ? "开启" : "关闭(仅汇总)"}`);',
      'console.log(`每次通知: ${ARGS.notify === "1" ? "开启" : "关闭(仅汇总)"}`);\nconsole.log(`兑换会员: ${ARGS.exchange === "1" ? "开启" : "关闭"}`);\nconsole.log(`会员档位: ${ARGS.luxury === "1" ? "31天豪华VIP" : "7天超级会员"}`);',
    ],
  ];
  let next = text;
  for (const [from, to] of steps) {
    next = once(next, from, to);
    if (!next) return null;
  }
  return next;
}

function applyReliabilityPatches(text) {
  let next = text;
  const dateFrom = 'new Date().toISOString().slice(0, 10)';
  const dateTo = '`${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, "0")}-${String(new Date().getDate()).padStart(2, "0")}`';
  if (!next.includes(dateFrom)) return null;
  next = next.split(dateFrom).join(dateTo);

  const start = next.indexOf('    try {\n        if ($.asset && $.asset.data && $.asset.data.remainScore >= BUSINESS_CONSTANTS.MIN_SCORE_FOR_CONVERT)');
  const removeEnd = '\n    }\n    $.log(`  - 强制执行任务...`);';
  const end = start < 0 ? -1 : next.indexOf(removeEnd, start);
  if (start < 0 || end < 0) return null;
  next = next.slice(0, start) + next.slice(end + '\n    }'.length);

  next = once(
    next,
    '    taskSuccessCount += await surprise(ID);',
    '    taskSuccessCount += await surprise(ID);\n    if (typeof $request === "undefined") {\n        const convertSuccess = await exchangeAfterTasks(ID);\n        if (convertSuccess) taskSuccessCount++;\n    }'
  );
  if (!next) return null;

  const exchangeHelper = `async function exchangeAfterTasks(ID) {
    if (CONFIG.EXCHANGE !== "1") {
        $.log("会员兑换: 已关闭");
        return false;
    }
    const threshold = CONFIG.LUXURY === "1" ? BUSINESS_CONSTANTS.MIN_SCORE_FOR_LUXURY : BUSINESS_CONSTANTS.MIN_SCORE_FOR_CONVERT;
    let convertSuccess = false;
    const now = new Date();
    if (typeof $request === "undefined" && now.getHours() === 0 && now.getMinutes() === 0) {
        const delay = Math.floor(Math.random() * BUSINESS_CONSTANTS.EXCHANGE_JITTER_MS);
        $.log(\`会员兑换: 随机等待 \${(delay / 1000).toFixed(1)} 秒\`);
        await sleep(delay);
    } else {
        $.log(\`会员兑换: 当前 \${String(now.getHours()).padStart(2, "0")}:\${String(now.getMinutes()).padStart(2, "0")}，仅在定时任务 00:00 触发\`);
        return false;
    }
    for (let attempt = 0; attempt < 3; attempt++) {
        await getAsset(ID, true);
        if (!$.asset || !$.asset.data || Number($.asset.data.remainScore || 0) < threshold) break;
        convertSuccess = await Convert(ID);
        if (convertSuccess) break;
        if (attempt < 2) {
            $.log(\`会员兑换: 第\${attempt + 1}次未成功，稍后重试\`);
            await sleep(2000);
        }
    }
    return convertSuccess;
}

`;
  return once(next, 'async function getNickname(ID) {', exchangeHelper + 'async function getNickname(ID) {');
}

function applyResultPatches(text) {
  const steps = [
    [
      `                const d = o.data.description;
                if (d === "成功" || d === "今天已完成任务") {
                    success = true;
                    $.log(\`    > \${name}: \${d}\`);
                }`,
      `                const d = o.data.description;
                const obtained = Number(o.data.obtain || 0);
                if (d === "成功" || d === "今天已完成任务" || obtained > 0) {
                    success = true;
                    $.log(\`    > \${name}: \${d || \`获得\${obtained}金币\`}\`);
                }`,
    ],
    [
      `            if (o.code === 200) {
                success = true;
                notifyMsg.push(\`⏰打卡: \${o.data.description}\`);`,
      `            if (o.code === 200 && (!o.data || Number(o.data.obtain || 0) > 0 || o.data.description === "成功")) {
                success = true;
                notifyMsg.push(\`⏰打卡: \${o.data.description}\`);`,
    ],
    [
      `                if (o.code === 200) {
                    successCount++;
                    $.log(\`    > 听歌(\${t.time}): \${o.data.description}\`);`,
      `                if (o.code === 200 && (!o.data || Number(o.data.obtain || 0) > 0 || o.data.description === "成功")) {
                    successCount++;
                    $.log(\`    > 听歌(\${t.time}): \${o.data.description}\`);`,
    ],
    [
      `                if (o.code === 200 && o.data.obtain !== 0) {`,
      `                if (o.code === 200 && Number(o.data && o.data.obtain || 0) > 0) {`,
    ],
    [
      `            if (o.code === 200) {
                success = true;
                $.log(\`    > 免费抽奖: \${o.data.loterryname || 'OK'}\`);`,
      `            if (o.code === 200 && (!o.data || Number(o.data.obtain || 0) > 0 || o.data.description === "成功")) {
                success = true;
                $.log(\`    > 免费抽奖: \${o.data.loterryname || 'OK'}\`);`,
    ],
    [
      `            if (o.code === 200) {
                success = true;
                $.log(\`    > 视频抽奖: \${o.data.loterryname || 'OK'}\`);`,
      `            if (o.code === 200 && (!o.data || Number(o.data.obtain || 0) > 0 || o.data.description === "成功")) {
                success = true;
                $.log(\`    > 视频抽奖: \${o.data.loterryname || 'OK'}\`);`,
    ],
    [
      `            if (o.code === 200 && o.success) {
                successCount++;
                st.runCount++;`,
      `            if (o.code === 200 && o.success && (!o.data || Number(o.data.obtain || 0) > 0 || o.data.description === "成功")) {
                successCount++;
                st.runCount++;`,
    ],
    [
      `                if (JSON.parse(r.body).code === 200) {
                    successCount++;
                    $.log(\`    > 新宝箱(\${t}): 成功\`);`,
      `                const o = JSON.parse(r.body);
                if (o.code === 200 && (!o.data || Number(o.data.obtain || 0) > 0 || o.data.description === "成功")) {
                    successCount++;
                    $.log(\`    > 新宝箱(\${t}): 成功\`);`,
    ],
    [
      `                if (JSON.parse(r.body).code === 200) {
                    successCount++;
                    $.log(\`    > 补宝箱(\${t}): 成功\`);`,
      `                const o = JSON.parse(r.body);
                if (o.code === 200 && (!o.data || Number(o.data.obtain || 0) > 0 || o.data.description === "成功")) {
                    successCount++;
                    $.log(\`    > 补宝箱(\${t}): 成功\`);`,
    ],
    [
      `                    if (o.code === 200) {
                        success = true;`,
      `                    if (o.code === 200 && Number(o.data && o.data.obtain || d.data.goldNum || 0) > 0) {
                        success = true;`,
    ],
  ];
  let next = text;
  for (const [from, to] of steps) {
    next = once(next, from, to);
    if (!next) return null;
  }
  return next;
}

function convertFunction(query) {
  const weekly = query
    .replace(/([?&])quotaId=[^&]*/, '$1quotaId=161')
    .replace(/([?&])exchangeType=[^&]*/, '$1exchangeType=svip');
  const luxury = query
    .replace(/([?&])quotaId=[^&]*/, '$1quotaId=13')
    .replace(/([?&])exchangeType=[^&]*/, '$1exchangeType=vip');
  return `async function Convert(ID) {
    const [uid, sid] = ID.split('@');
    let success = false;
    if (CONFIG.EXCHANGE !== "1") {
        $.log("会员兑换: 已关闭");
        return success;
    }
    let url = CONFIG.LUXURY === "1"
        ? \`${luxury}\`
        : \`${weekly}\`;
    url = url
        .replace(/\\$\\{loginUid\\}/g, uid)
        .replace(/\\$\\{loginSid\\}/g, sid);
    if (!url.startsWith("http")) url = \`https://integralapi.kuwo.cn/api/v1/online/sign/\${url}\`;
    await $.http.get({ url, headers: kw_headers }).then(resp => {
        try {
            $.log("🟡正在执行会员兑换任务...");
            const o = JSON.parse(resp.body);
            let desc;
            if (o.code === 200 && o.msg === "success" && o.success === true) {
                desc = o.data.description;
                if (desc === "成功") {
                    success = true;
                    desc = \`🎉会员兑换: \${desc}\`;
                } else if (desc === "您的余额不足，继续做任务赚金币吧") {
                    desc = \`🔴会员兑换: \${desc}\`;
                } else if (desc === "用户未登录") {
                    desc = \`🔴会员兑换: \${desc}\`;
                } else {
                    desc = \`⚠️会员兑换: \${desc}\`;
                }
            } else {
                desc = \`❌会员兑换: 错误!\`;
                $.log(resp.body);
            }
            $.log(desc);
            notifyMsg.push(desc);
        } catch (e) {
            const desc = \`❌会员兑换: 解析失败 \${e.message}\`;
            $.log(desc);
            notifyMsg.push(desc);
        }
    }).catch(err => {
        const desc = \`❌会员兑换: 请求失败 \${err.message}\`;
        $.log(desc);
        notifyMsg.push(desc);
    });
    return success;
}
`;
}

function replaceConvert(text, query) {
  const start = text.search(/async function Convert\s*\(/);
  if (start < 0) return null;
  const next = text.slice(start + 1).search(/\n(?:async )?function /);
  if (next < 0) return null;
  const end = start + 1 + next;
  return text.slice(0, start) + convertFunction(query) + text.slice(end);
}

function rewriteScript(upstreamText, query) {
  const rewritten = upstreamText.replace(
    /https:\/\/raw\.githubusercontent\.com\/ios151\/Rewrite\/\S*?\/kuwotask\.js/g,
    TASK_URL
  );
  const withSwitch = enableExchangeSwitch(rewritten);
  if (!withSwitch) return null;
  const withReliability = applyReliabilityPatches(withSwitch);
  if (!withReliability) return null;
  const withResults = applyResultPatches(withReliability);
  if (!withResults) return null;
  return replaceConvert(withResults, query);
}

function argValue(name) {
  const index = process.argv.indexOf(name);
  if (index < 0 || !process.argv[index + 1]) return '';
  return process.argv[index + 1];
}

const mode = process.argv[2];

if (mode === '--accept-task') {
  process.exit(isTaskScript(read(process.argv[3])) ? 0 : 1);
}

if (mode === '--accept-exchange') {
  process.exit(isExchangeSource(read(process.argv[3])) ? 0 : 1);
}

if (mode === '--apply') {
  const upstreamFile = argValue('--upstream');
  const outputFile = argValue('--output');
  const generalFile = argValue('--general');
  const upstreamText = read(upstreamFile);
  if (!isTaskScript(upstreamText)) {
    console.error('Kuwo upstream is not the sign-in script; leaving the local script in place.');
    process.exit(1);
  }

  let query = FALLBACK_QUERY;
  if (generalFile && fs.existsSync(generalFile)) {
    const fromGeneral = exchangeQuery(read(generalFile));
    if (fromGeneral) query = fromGeneral;
  } else if (fs.existsSync(outputFile)) {
    const fromLocal = exchangeQuery(read(outputFile));
    if (fromLocal) query = fromLocal;
  }

  const next = rewriteScript(upstreamText, query);
  if (!next || !next.includes('platform=ios') || !next.includes(TASK_URL) || !next.includes('CONFIG.EXCHANGE') || !next.includes('CONFIG.LUXURY') || !next.includes('MIN_SCORE_FOR_CONVERT: 50000') || !next.includes('MIN_SCORE_FOR_LUXURY: 150000') || !next.includes('quotaId=13') || !next.includes('exchangeType=svip') || !next.includes('Math.random() * 5 * 60 * 1000') || !next.includes('exchangeAfterTasks') || !next.includes('会员兑换: 已关闭')) {
    console.error('Kuwo exchange patch did not apply; leaving the local script in place.');
    process.exit(1);
  }

  const current = fs.existsSync(outputFile) ? read(outputFile) : '';
  if (current !== next) fs.writeFileSync(outputFile, next);
  process.exit(0);
}

console.error('Usage: sync-kuwo.js --accept-task|--accept-exchange|--apply');
process.exit(1);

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

const dynamicTaskSource = `
async function getTaskList(ID) {
    if (taskListCache) return taskListCache;
    const [uid, sid] = ID.split('@');
    try {
        const resp = await $.http.get({ url: \`https://integralapi.kuwo.cn/api/v1/online/sign/v1/earningSignIn/newUserSignList?loginUid=\${uid}&loginSid=\${sid}\`, headers: kw_headers });
        const body = JSON.parse(resp.body);
        taskListCache = body.code === 200 && body.data && Array.isArray(body.data.dataList) ? body.data.dataList : [];
    } catch (e) {
        taskListCache = [];
    }
    return taskListCache;
}

async function getTaskByType(ID, taskType) {
    const tasks = await getTaskList(ID);
    return tasks.find(x => x && x.taskType === taskType) || null;
}

async function novel(ID) {
    const task = await getTaskByType(ID, 'novel');
    return await doTask(ID, 'everydaymusic/doListen', \`from=novel&goldNum=\${task && task.goldNum || 18}&extraGoldNum=\${task && task.extraGoldNum || 0}\`, '每日小说');
}

async function mobile(ID) {
    const task = await getTaskByType(ID, 'mobile');
    return await doTask(ID, 'everydaymusic/doListen', \`from=mobile&goldNum=\${task && task.goldNum || 18}&extraGoldNum=\${task && task.extraGoldNum || 0}\`, '每日听歌');
}

async function collect(ID) {
    const task = await getTaskByType(ID, 'collect');
    return await doTask(ID, 'everydaymusic/doListen', \`from=collect&goldNum=\${task && task.goldNum || 18}&extraGoldNum=\${task && task.extraGoldNum || 0}\`, '每日收藏');
}

async function video(ID) {
    const task = await getTaskByType(ID, 'videoadver');
    return await doTask(ID, 'everydaymusic/doListen', \`from=videoadver&goldNum=\${task && task.goldNum || 58}&extraGoldNum=\${task && task.extraGoldNum || 0}\`, '创意视频');
}

async function sign(ID) {
    const task = await getTaskByType(ID, 'clock');
    return await doTask(ID, 'everydaymusic/doListen', \`from=sign&extraGoldNum=\${task && task.extraGoldNum || 110}\`, '每日签到');
}
`;

function addDynamicTaskList(text) {
  let next = once(
    text,
    'let surpriseState = new Map();',
    'let surpriseState = new Map();\nlet taskListCache = null;'
  );
  if (!next) return null;

  next = once(
    next,
    '// 任务执行函数，返回是否成功\nconst doTask = async (ID, path, q, name) => {',
    `// 任务执行函数，返回是否成功
${dynamicTaskSource}
const doTask = async (ID, path, q, name) => {`
  );
  if (!next) return null;

  next = once(
    next,
    "async function novel(ID) { return await doTask(ID, 'everydaymusic/doListen', 'from=novel&goldNum=18', '每日小说'); }\nasync function mobile(ID) { return await doTask(ID, 'everydaymusic/doListen', 'from=mobile&goldNum=18', '每日听歌'); }\nasync function collect(ID) { return await doTask(ID, 'everydaymusic/doListen', 'from=collect&goldNum=18', '每日收藏'); }\nasync function video(ID) { return await doTask(ID, 'everydaymusic/doListen', 'from=videoadver&goldNum=58', '创意视频'); }\nasync function sign(ID) { return await doTask(ID, 'everydaymusic/doListen', 'from=sign&extraGoldNum=110', '每日签到'); }\n",
    ''
  );
  if (!next) return null;

  next = once(
    next,
    'async function Clockin(ID) {\n    const [uid, sid] = ID.split(\'@\');\n    let success = false;\n    await $.http.get({ url: `https://integralapi.kuwo.cn/api/v1/online/sign/v1/earningSignIn/newDoListen?loginUid=${uid}&loginSid=${sid}&from=clock&goldNum=59`, headers: kw_headers })',
    'async function Clockin(ID) {\n    const [uid, sid] = ID.split(\'@\');\n    let success = false;\n    const task = await getTaskByType(ID, \'clock\');\n    await $.http.get({ url: `https://integralapi.kuwo.cn/api/v1/online/sign/v1/earningSignIn/newDoListen?loginUid=${uid}&loginSid=${sid}&from=clock&goldNum=${task && task.goldNum || 59}`, headers: kw_headers })'
  );
  if (!next) return null;

  next = once(
    next,
    `async function Listen(ID) {
    const [uid, sid] = ID.split('@');
    let list = [];
    let successCount = 0;

    await $.http.get({ url: \`https://integralapi.kuwo.cn/api/v1/online/sign/v1/earningSignIn/newUserSignList?loginUid=\${uid}&loginSid=\${sid}\`, headers: kw_headers }).then(resp => {
        try {
            const o = JSON.parse(resp.body);
            if (o.code === 200) {
                const t = o.data.dataList.find(x => x.taskType === "listen");
                if (t && t.listenList) {
                    list = t.listenList.filter(x => x.timetraStatus != "0").map(x => ({ gold: x.goldNum, time: x.time, unit: x.unit }));
                }
            }
        } catch (e) {
            $.log(\`    > 听歌列表解析失败: \${e.message}\`);
        }
    }).catch(err => {
        $.log(\`    > 听歌列表请求失败: \${err.message}\`);
    });

    for (let t of list) {
        await $.http.get({ url: \`https://integralapi.kuwo.cn/api/v1/online/sign/v1/earningSignIn/newDoListen?loginUid=\${uid}&loginSid=\${sid}&from=listen&goldNum=\${t.gold}&listenTime=\${t.time}&unit=\${t.unit}\`, headers: kw_headers }).then(resp => {`,
    `async function Listen(ID) {
    const [uid, sid] = ID.split('@');
    let list = [];
    let successCount = 0;

    const task = await getTaskByType(ID, 'listen');
    if (task && task.listenList) {
        list = task.listenList
            .filter(x => x.timetraStatus != "0")
            .map(x => ({ gold: x.goldNum, extra: x.extraGoldNum || 0, time: x.time, unit: x.unit }));
    }

    for (let t of list) {
        await $.http.get({ url: \`https://integralapi.kuwo.cn/api/v1/online/sign/v1/earningSignIn/newDoListen?loginUid=\${uid}&loginSid=\${sid}&from=listen&goldNum=\${t.gold}&extraGoldNum=\${t.extra}&listenTime=\${t.time}&unit=\${t.unit}\`, headers: kw_headers }).then(resp => {`
  );
  if (!next) return null;

  next = once(
    next,
    `    for (let i = 0; i < BUSINESS_CONSTANTS.VIDEO_TASK_COUNT; i++) {
        if (await video(ID)) taskSuccessCount++;
        if (i % 2 == 0) await sleep(500);
    }`,
    `    const videoTask = await getTaskByType(ID, "videoadver");
    const videoCount = videoTask
        ? Math.max(0, Number(videoTask.total || 0) - Number(videoTask.finishCount || 0))
        : BUSINESS_CONSTANTS.VIDEO_TASK_COUNT;
    for (let i = 0; i < videoCount; i++) {
        if (await video(ID)) taskSuccessCount++;
        if (i % 2 == 0) await sleep(500);
    }`
  );
  if (!next) return null;

  return once(
    next,
    '    taskSuccessCount += await surprise(ID);',
    '    taskSuccessCount += await surprise(ID);\n    taskListCache = null;'
  );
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
  const converted = text.slice(0, start) + convertFunction(query) + text.slice(end);
  const thresholdFrom = 'if ($.asset && $.asset.data && $.asset.data.remainScore >= BUSINESS_CONSTANTS.MIN_SCORE_FOR_CONVERT) {\n            const convertSuccess = await Convert(ID);';
  const thresholdTo = 'const convertThreshold = CONFIG.LUXURY === "1" ? BUSINESS_CONSTANTS.MIN_SCORE_FOR_LUXURY : BUSINESS_CONSTANTS.MIN_SCORE_FOR_CONVERT;\n        if (CONFIG.EXCHANGE === "1" && $.asset && $.asset.data && $.asset.data.remainScore >= convertThreshold) {\n            if (typeof $request === "undefined") {\n                const delay = Math.floor(Math.random() * BUSINESS_CONSTANTS.EXCHANGE_JITTER_MS);\n                $.log(`会员兑换: 随机等待 ${(delay / 1000).toFixed(1)} 秒`);\n                await sleep(delay);\n            }\n            const convertSuccess = await Convert(ID);';
  return once(converted, thresholdFrom, thresholdTo);
}

function rewriteScript(upstreamText, query) {
  const rewritten = upstreamText.replace(
    /https:\/\/raw\.githubusercontent\.com\/ios151\/Rewrite\/\S*?\/kuwotask\.js/g,
    TASK_URL
  );
  const withSwitch = enableExchangeSwitch(rewritten);
  if (!withSwitch) return null;
  const withTaskList = addDynamicTaskList(withSwitch);
  if (!withTaskList) return null;
  return replaceConvert(withTaskList, query);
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
  if (!next || !next.includes('platform=ios') || !next.includes(TASK_URL) || !next.includes('CONFIG.EXCHANGE') || !next.includes('CONFIG.LUXURY') || !next.includes('MIN_SCORE_FOR_CONVERT: 50000') || !next.includes('MIN_SCORE_FOR_LUXURY: 150000') || !next.includes('quotaId=13') || !next.includes('exchangeType=svip') || !next.includes('getTaskByType') || !next.includes('videoTask.total') || !next.includes('会员兑换: 已关闭')) {
    console.error('Kuwo exchange patch did not apply; leaving the local script in place.');
    process.exit(1);
  }

  const current = fs.existsSync(outputFile) ? read(outputFile) : '';
  if (current !== next) fs.writeFileSync(outputFile, next);
  process.exit(0);
}

console.error('Usage: sync-kuwo.js --accept-task|--accept-exchange|--apply');
process.exit(1);

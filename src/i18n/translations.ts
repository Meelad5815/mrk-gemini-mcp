export type AppLang = 'ur' | 'en';

export interface Translations {
  brand: string;
  nav: {
    overview: string;
    tools: string;
    inspector: string;
    logs: string;
  };
  copyMcpUrl: string;
  copiedMcpUrl: string;
  sidebar: {
    workspace: string;
    language: string;
    telemetry: string;
    endpoint: string;
    transport: string;
    authMode: string;
    githubQuota: string;
    loggedCalls: string;
    unqueried: string;
    connectorKeyActive: string;
    publicReadMode: string;
  };
  overview: {
    kicker: string;
    headline: string;
    subheadline: string;
    testHandshake: string;
    probing: string;
    openInspector: string;
    mcpUrlLabel: string;
    mcpUrlHint: string;
    copyUrl: string;
    copiedUrl: string;
    devUrlLabel: string;
    copyDevUrl: string;
    copiedDevUrl: string;
    deployNoticeTitle: string;
    deployNoticeBody: string;
    probeReady: string;
    probeError: string;
    guideTitle: string;
    step1Title: string;
    step1Desc: string;
    step2Title: string;
    step2Desc: string;
    step3Title: string;
    step3Desc: string;
    step4Title: string;
    step4Desc: string;
    githubCredTitle: string;
    githubCredDesc: string;
    connectedLabel: string;
    publicModeLabel: string;
    disconnect: string;
    oauthConfiguredDesc: string;
    envTokenDesc: string;
    noCredsDesc: string;
    oauthSetupTitle: string;
    oauthSetupDesc: string;
    connectOauthBtn: string;
    manageTokens: string;
    browseTools: string;
    copy: string;
    copied: string;
    bearerTitle: string;
    bearerDesc: string;
    bearerRequiredLabel: string;
    openPublicLabel: string;
    envMcpTokenDesc: string;
    claimedKeyDesc: string;
    unclaimedKeyDesc: string;
    copyOnceNote: string;
    copyBearer: string;
    customKeyPlaceholder: string;
    generateKey: string;
    rotateKey: string;
    revokeKey: string;
    patTip: string;
  };
  tools: {
    title: string;
    subtitle: string;
    all: string;
    read: string;
    search: string;
    write: string;
    filterPlaceholder: string;
    emptyTitle: string;
    emptyDesc: string;
    resetFilters: string;
    colName: string;
    colPurpose: string;
    colRequired: string;
    colAccess: string;
    colAction: string;
    none: string;
    writeTokenReq: string;
    readTokenReq: string;
    publicOrToken: string;
    testBtn: string;
  };
  inspector: {
    title: string;
    subtitle: string;
    methodLabel: string;
    toolLabel: string;
    argsLabel: string;
    resetExample: string;
    patLabel: string;
    patPlaceholder: string;
    runRequest: string;
    running: string;
    payloadTitle: string;
    payloadHint: string;
    copyResponse: string;
    copied: string;
    requestEnvelope: string;
    serverResponse: string;
    responsePlaceholder: string;
  };
  logs: {
    title: string;
    subtitle: string;
    refresh: string;
    clearLog: string;
    emptyTitle: string;
    emptyDesc: string;
    openInspector: string;
    colTime: string;
    colSource: string;
    colMethod: string;
    colAuth: string;
    colOutcome: string;
    colDuration: string;
    colSummary: string;
    ok: string;
    error: string;
  };
  loadingErrorTitle: string;
  retryBtn: string;
}

export const TRANSLATIONS: Record<AppLang, Translations> = {
  ur: {
    brand: 'GitHub MCP',
    nav: {
      overview: 'جائزہ',
      tools: 'ٹولز',
      inspector: 'انسپیکٹر',
      logs: 'لاگز',
    },
    copyMcpUrl: 'MCP لنک کاپی کریں',
    copiedMcpUrl: 'لنک کاپی ہو گیا',
    sidebar: {
      workspace: 'ورک اسپیس',
      language: 'زبان',
      telemetry: 'کنیکٹر تفصیلات',
      endpoint: 'اینڈ پوائنٹ',
      transport: 'ٹرانسپورٹ',
      authMode: 'تصدیق کا طریقہ',
      githubQuota: 'GitHub کوٹہ',
      loggedCalls: 'ریکارڈ شدہ کالز',
      unqueried: 'ابھی چیک نہیں ہوا',
      connectorKeyActive: 'کنیکٹر کلید فعال ہے',
      publicReadMode: 'پبلک ریڈ موڈ',
    },
    overview: {
      kicker: 'Streamable HTTP اینڈ پوائنٹ · MCP 2025-03-26 · 15 GitHub ٹولز',
      headline: 'Gemini کو براہِ راست GitHub سے جوڑیں',
      subheadline:
        'نیچے دیا گیا MCP Server URL کاپی کر کے Gemini کے کسٹم کنیکٹر میں لگائیں تاکہ آپ ریپوزٹریز سرچ کر سکیں، کوڈ فائلیں پڑھ سکیں، اور issues یا pull requests مینج کر سکیں۔',
      testHandshake: 'ہینڈ شیک ٹیسٹ کریں',
      probing: 'ٹیسٹ ہو رہا ہے...',
      openInspector: 'انسپیکٹر کھولیں',
      mcpUrlLabel: 'Gemini کنیکٹرز کے لیے MCP Server URL (پبلک / شیئرڈ لنک)',
      mcpUrlHint: 'Gemini → Connectors → + Custom میں یہی لنک استعمال کریں',
      copyUrl: 'MCP لنک کاپی کریں',
      copiedUrl: 'کاپی ہو گیا',
      devUrlLabel: 'ڈیو کنٹینر لنک (صرف لاگ ان براؤزر کے لیے):',
      copyDevUrl: 'ڈیو لنک کاپی کریں',
      copiedDevUrl: 'کاپی ہو گیا',
      deployNoticeTitle: 'اہم: Gemini میں کنیکٹ کرنے سے پہلے ایپ کو Deploy / Share کریں',
      deployNoticeBody:
        'AI Studio میں جب تک آپ اوپر دائیں جانب موجود Share یا Deploy بٹن سے ایپ کو پبلش نہیں کرتے، تب تک ais-pre-... لنک بیرونی سروسز (Gemini) کے لیے 404 دیتا ہے۔ ایپ کو Deploy/Share کرنے کے بعد اس کا پبلک لنک + /mcp Gemini میں پیسٹ کریں۔',
      probeReady: 'MCP تیار ہے',
      probeError: 'ٹیسٹ میں خرابی',
      guideTitle: 'Gemini میں یہ کنیکٹر شامل کرنے کا طریقہ',
      step1Title: 'Gemini Connectors کھولیں',
      step1Desc: 'gemini.google.com/customize/connectors پر جائیں اور + Custom پر کلک کریں۔',
      step2Title: 'MCP Server URL پیسٹ کریں',
      step2Desc: 'اوپر والا /mcp لنک کاپی کر کے MCP Server URL کے خانے میں درج کریں۔',
      step3Title: 'تصدیق سیٹ کریں (اختیاری)',
      step3Desc:
        'پبلک ریپوزٹریز پڑھنے کے لیے کسی کلید کی ضرورت نہیں۔ پرائیویٹ ریپوزٹریز یا تبدیلیوں کے لیے Additional settings میں Bearer ٹوکن شامل کریں۔',
      step4Title: 'کنفرم کریں اور استعمال کریں',
      step4Desc: 'Gemini میں Next دبائیں، اور پھر GitHub ریپوزٹریز، فائلیں یا issues کے بارے میں پوچھیں۔',
      githubCredTitle: 'GitHub اکاؤنٹ اور رسائی',
      githubCredDesc: 'OAuth، سرور سیکرٹ، یا فی درخواست Bearer ہیڈر کے ذریعے GitHub سے جڑیں۔',
      connectedLabel: 'کنیکٹڈ',
      publicModeLabel: 'پبلک ریڈ موڈ',
      disconnect: 'منقطع کریں',
      oauthConfiguredDesc:
        'پرائیویٹ ریپوزٹریز اور write ٹولز استعمال کرنے کے لیے GitHub OAuth کے ذریعے سائن اِن کریں۔',
      envTokenDesc:
        'سرور پر GITHUB_TOKEN موجود ہے۔ اسے Gemini میں محفوظ طریقے سے استعمال کرنے کے لیے دائیں جانب Connector Bearer Key بنائیں۔',
      noCredsDesc:
        'ابھی GitHub OAuth یا GITHUB_TOKEN سیٹ نہیں ہے۔ پبلک ریپوزٹریز بغیر ٹوکن پڑھی جا سکتی ہیں، یا آپ Gemini سے براہِ راست اپنا GitHub PAT بھیج سکتے ہیں۔',
      oauthSetupTitle: 'ون کلک GitHub OAuth فعال کرنے کے لیے:',
      oauthSetupDesc:
        'GitHub Developer Settings میں OAuth App بنائیں، یہ Callback URLs شامل کریں، اور Secrets میں GITHUB_CLIENT_ID اور GITHUB_CLIENT_SECRET ڈالیں:',
      connectOauthBtn: 'GitHub OAuth سے جوڑیں',
      manageTokens: 'GitHub ٹوکنز مینج کریں',
      browseTools: 'ٹولز دیکھیں',
      copy: 'کاپی',
      copied: 'کاپی ہو گیا',
      bearerTitle: 'Gemini Additional Settings (Bearer تصدیق)',
      bearerDesc: 'سرور کی اسناد کو Connector Key سے محفوظ کریں یا ہر کال کے ساتھ GitHub PAT بھیجیں۔',
      bearerRequiredLabel: 'Bearer کلید لازمی',
      openPublicLabel: 'اوپن پبلک موڈ',
      envMcpTokenDesc:
        'سرور پر MCP_ACCESS_TOKEN فعال ہے۔ Gemini کی Additional settings میں Authorization: Bearer <token> شامل کریں۔',
      claimedKeyDesc:
        'سرور میموری میں Connector Bearer Key فعال ہے۔ صرف یہی کلید رکھنے والی Gemini درخواستیں آپ کے GitHub اکاؤنٹ تک رسائی پا سکیں گی۔',
      unclaimedKeyDesc:
        'اگر آپ چاہتے ہیں کہ Gemini آپ کے لنک شدہ GitHub اکاؤنٹ سے پرائیویٹ ریپوزٹریز تک رسائی حاصل کرے تو Connector Bearer Key بنائیں۔',
      copyOnceNote: 'ابھی کاپی کریں — یہ کلید صرف ایک بار دکھائی جائے گی:',
      copyBearer: 'Bearer کاپی کریں',
      customKeyPlaceholder: 'اختیاری کلید (کم از کم 16 حروف) یا خالی چھوڑ دیں',
      generateKey: 'کلید بنائیں',
      rotateKey: 'کلید تبدیل کریں',
      revokeKey: 'ختم کریں',
      patTip:
        'متبادل طریقہ: آپ Gemini کی Additional settings میں براہِ راست Authorization: Bearer ghp_... یا X-GitHub-Token بھی استعمال کر سکتے ہیں۔',
    },
    tools: {
      title: 'دستیاب MCP ٹولز',
      subtitle: 'tools/list کے تحت رجسٹرڈ تمام GitHub آپریشنز۔',
      all: 'تمام',
      read: 'پڑھیں',
      search: 'سرچ',
      write: 'تبدیلی',
      filterPlaceholder: 'ٹولز تلاش کریں...',
      emptyTitle: 'کوئی ٹول نہیں ملا',
      emptyDesc: 'سرچ الفاظ بدلیں یا کیٹیگری فلٹر ری سیٹ کریں۔',
      resetFilters: 'فلٹر صاف کریں',
      colName: 'ٹول کا نام',
      colPurpose: 'مقصد',
      colRequired: 'لازمی پیرامیٹرز',
      colAccess: 'رسائی',
      colAction: 'عمل',
      none: 'کوئی نہیں',
      writeTokenReq: 'تبدیلی · ٹوکن لازمی',
      readTokenReq: 'پڑھائی · ٹوکن لازمی',
      publicOrToken: 'پبلک / ٹوکن',
      testBtn: 'ٹیسٹ کریں',
    },
    inspector: {
      title: 'لائیو MCP انسپیکٹر',
      subtitle: 'سرور کے ذریعے حقیقی JSON-RPC 2.0 کالز چلائیں اور GitHub کا جواب دیکھیں۔',
      methodLabel: 'JSON-RPC میتھڈ',
      toolLabel: 'GitHub ٹول',
      argsLabel: 'دلائل / Arguments (JSON)',
      resetExample: 'مثال لوڈ کریں',
      patLabel: 'اختیاری GitHub PAT (صرف میموری میں، محفوظ نہیں ہوتا)',
      patPlaceholder: 'ghp_... (پرائیویٹ ریپو یا تبدیلیوں کے لیے اختیاری)',
      runRequest: 'کال چلائیں',
      running: 'چل رہا ہے...',
      payloadTitle: 'JSON-RPC پیلوڈ اور جواب',
      payloadHint: 'GitHub پر لائیو MCP کال چلانے کے لیے "کال چلائیں" پر کلک کریں۔',
      copyResponse: 'جواب کاپی کریں',
      copied: 'کاپی ہو گیا',
      requestEnvelope: 'درخواست (Request)',
      serverResponse: 'سرور کا جواب (Response)',
      responsePlaceholder: '// کال چلانے کے بعد جواب یہاں ظاہر ہوگا۔',
    },
    logs: {
      title: 'MCP ریکوئسٹ لاگ',
      subtitle: '/mcp اور انسپیکٹر پر آنے والی لائیو JSON-RPC کالز کا ریکارڈ۔ کوئی ٹوکن محفوظ نہیں ہوتا۔',
      refresh: 'ریفریش',
      clearLog: 'لاگ صاف کریں',
      emptyTitle: 'ابھی کوئی MCP درخواست ریکارڈ نہیں ہوئی',
      emptyDesc: 'Gemini یا انسپیکٹر کی طرف سے کی گئی کالز یہاں فوری طور پر نظر آئیں گی۔',
      openInspector: 'انسپیکٹر کھولیں',
      colTime: 'وقت',
      colSource: 'ذریعہ',
      colMethod: 'میتھڈ / ٹول',
      colAuth: 'تصدیق',
      colOutcome: 'نتیجہ',
      colDuration: 'دورانیہ',
      colSummary: 'خلاصہ',
      ok: 'کامیاب',
      error: 'خرابی',
    },
    loadingErrorTitle: 'کنیکٹر اسٹیٹس لوڈ نہیں ہو سکا',
    retryBtn: 'دوبارہ کوشش کریں',
  },
  en: {
    brand: 'GitHub MCP',
    nav: {
      overview: 'Overview',
      tools: 'Tools',
      inspector: 'Inspector',
      logs: 'Request Log',
    },
    copyMcpUrl: 'Copy MCP URL',
    copiedMcpUrl: 'Copied MCP URL',
    sidebar: {
      workspace: 'Workspace',
      language: 'Language',
      telemetry: 'Connector Telemetry',
      endpoint: 'Endpoint',
      transport: 'Transport',
      authMode: 'Auth Mode',
      githubQuota: 'GitHub Quota',
      loggedCalls: 'Logged Calls',
      unqueried: 'Unqueried',
      connectorKeyActive: 'Connector Key Active',
      publicReadMode: 'Public Read Mode',
    },
    overview: {
      kicker: 'Streamable HTTP Endpoint · MCP 2025-03-26 · 15 GitHub Tools',
      headline: 'Connect Gemini directly to GitHub',
      subheadline:
        "Paste the MCP Server URL below into Gemini's custom connector dialog to search repositories, read source files, inspect commits, and manage issues or pull requests.",
      testHandshake: 'Test Handshake',
      probing: 'Probing...',
      openInspector: 'Open Inspector',
      mcpUrlLabel: 'MCP Server URL for Gemini Connectors (Shared / Public URL)',
      mcpUrlHint: 'Use this exact URL in Gemini → Connectors → Custom',
      copyUrl: 'Copy MCP URL',
      copiedUrl: 'Copied URL',
      devUrlLabel: 'Dev container URL (browser-authenticated only):',
      copyDevUrl: 'Copy Dev URL',
      copiedDevUrl: 'Copied Dev URL',
      deployNoticeTitle: 'Important: Deploy to Cloud Run for Gemini Connectors',
      deployNoticeBody:
        'AI Studio preview links (ais-dev- and ais-pre-) sit behind an AI Studio cookie-check redirect (302), which blocks Gemini backend discovery. Click Deploy in the top-right corner of AI Studio to deploy to Cloud Run with public access, then paste that deployed Cloud Run URL + /mcp into Gemini.',
      probeReady: 'MCP Ready',
      probeError: 'Probe Error',
      guideTitle: 'How to add this connector in Gemini',
      step1Title: 'Open Gemini Connectors',
      step1Desc: 'Go to gemini.google.com/customize/connectors and click + Custom.',
      step2Title: 'Paste MCP Server URL',
      step2Desc: 'Paste the copied /mcp URL above into the MCP Server URL field.',
      step3Title: 'Set Auth (Optional)',
      step3Desc:
        'Public read tools work immediately. For private repos or writes, open Additional settings and add a Bearer token.',
      step4Title: 'Confirm & Prompt',
      step4Desc: 'Click Next in Gemini, then ask Gemini to inspect repos, read files, or file issues.',
      githubCredTitle: 'GitHub Credentials',
      githubCredDesc: 'Authenticate GitHub via OAuth, server secret, or per-request Bearer header.',
      connectedLabel: 'Connected',
      publicModeLabel: 'Public Read Mode',
      disconnect: 'Disconnect',
      oauthConfiguredDesc:
        'Sign in with GitHub OAuth to authorize private repository access and write actions in the Inspector and Connector.',
      envTokenDesc:
        'A server-side GITHUB_TOKEN environment secret is active. Configure a Connector Bearer Key on the right to expose it safely to Gemini.',
      noCredsDesc:
        'No GitHub OAuth app or GITHUB_TOKEN is configured yet. Public repository reads work without auth, or you can pass a GitHub PAT directly from Gemini.',
      oauthSetupTitle: 'To enable one-click GitHub OAuth sign-in:',
      oauthSetupDesc:
        'Create an OAuth App in GitHub Developer Settings using these callback URLs and add GITHUB_CLIENT_ID & GITHUB_CLIENT_SECRET in Secrets:',
      connectOauthBtn: 'Connect GitHub OAuth',
      manageTokens: 'Manage GitHub Tokens',
      browseTools: 'Browse Tools',
      copy: 'Copy',
      copied: 'Copied',
      bearerTitle: 'Gemini Additional Settings (Bearer Auth)',
      bearerDesc: 'Protect server credentials with a Connector Key, or pass a GitHub PAT per request.',
      bearerRequiredLabel: 'Bearer Required',
      openPublicLabel: 'Open Public Mode',
      envMcpTokenDesc:
        "MCP_ACCESS_TOKEN is enforced from environment secrets. Include Authorization: Bearer <token> in Gemini's Additional settings.",
      claimedKeyDesc:
        'A Connector Bearer Key is active in server memory. Only Gemini requests presenting this key can use your linked GitHub account.',
      unclaimedKeyDesc:
        'Generate a Connector Bearer Key if you want Gemini to access private repositories via your linked GitHub OAuth or GITHUB_TOKEN.',
      copyOnceNote: 'Copy now — shown once for Gemini Additional settings:',
      copyBearer: 'Copy Bearer',
      customKeyPlaceholder: 'Optional custom key (min 16 chars) or leave blank',
      generateKey: 'Generate Key',
      rotateKey: 'Rotate Key',
      revokeKey: 'Revoke',
      patTip:
        "Alternative: In Gemini's Additional settings, you can also pass a GitHub Personal Access Token directly as Authorization: Bearer ghp_... or X-GitHub-Token.",
    },
    tools: {
      title: 'Exposed MCP Tools',
      subtitle: 'All GitHub operations registered under tools/list.',
      all: 'All',
      read: 'Read',
      search: 'Search',
      write: 'Write',
      filterPlaceholder: 'Filter tools...',
      emptyTitle: 'No matching tools found',
      emptyDesc: 'Adjust your search filter or reset the category selection.',
      resetFilters: 'Reset Filters',
      colName: 'Tool Name',
      colPurpose: 'Purpose',
      colRequired: 'Required Params',
      colAccess: 'Access',
      colAction: 'Action',
      none: 'none',
      writeTokenReq: 'Write · Token Required',
      readTokenReq: 'Read · Token Required',
      publicOrToken: 'Public / Token',
      testBtn: 'Test',
    },
    inspector: {
      title: 'Live MCP Inspector',
      subtitle: 'Send real JSON-RPC 2.0 calls through the server and verify GitHub responses.',
      methodLabel: 'JSON-RPC Method',
      toolLabel: 'GitHub Tool',
      argsLabel: 'Arguments (JSON)',
      resetExample: 'Reset Example',
      patLabel: 'Optional GitHub PAT Override (memory only, never saved)',
      patPlaceholder: 'ghp_... (optional for private repos or write tools)',
      runRequest: 'Run Request',
      running: 'Running...',
      payloadTitle: 'JSON-RPC Payload & Response',
      payloadHint: 'Click Run Request to execute the live MCP call against GitHub.',
      copyResponse: 'Copy Response',
      copied: 'Copied',
      requestEnvelope: 'Request Envelope',
      serverResponse: 'Server Response',
      responsePlaceholder: '// Response output will appear here after execution.',
    },
    logs: {
      title: 'MCP Request Log',
      subtitle: 'Live record of incoming JSON-RPC calls to /mcp and the Inspector. Credentials are never logged.',
      refresh: 'Refresh',
      clearLog: 'Clear Log',
      emptyTitle: 'No MCP requests recorded yet',
      emptyDesc: 'Calls made by Gemini via /mcp or tests executed in the Inspector will appear here in real time.',
      openInspector: 'Open Live Inspector',
      colTime: 'Time',
      colSource: 'Source',
      colMethod: 'Method / Tool',
      colAuth: 'Auth Mode',
      colOutcome: 'Outcome',
      colDuration: 'Duration',
      colSummary: 'Summary',
      ok: 'OK',
      error: 'Error',
    },
    loadingErrorTitle: 'Failed to load connector status',
    retryBtn: 'Retry Connection',
  },
};

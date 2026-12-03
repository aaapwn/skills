// screentest.config.js — every option, with what it is for. Delete what you do not need.
module.exports = {
  // The app as the browser reaches it. page.goto('/path') is relative to this.
  baseURL: 'http://localhost:3000',
  viewport: { width: 1366, height: 900 },   // also the video size
  locale: 'th-TH',
  timezoneId: 'Asia/Bangkok',

  slowMs: 400,          // pause before every step/check so the video can be followed (keep >= 200 for the final run)
  captions: true,       // current step shown bottom-left in the video (closed shadow root: locators never see it)
  mp4: true,            // also write .mp4 when ffmpeg is on the PATH
  expectTimeout: 15000, // expect(...) polling; raise for cold dev servers
  actionTimeout: 15000,
  navigationTimeout: 60000,

  // Requests to any other host are aborted and listed in the result. Strings match the hostname exactly; RegExps test it.
  allowHosts: ['localhost', '127.0.0.1'],
  // Answer chosen external requests instead of blocking them (icon fonts, a CDN script the page needs).
  fulfill: [
    // { match: /^https:\/\/cdn\.jsdelivr\.net\/npm\/@mdi\/font@[^/]+\/(.*)$/, path: (m) => require('path').join(__dirname, 'node_modules/@mdi/font', m[1].split('?')[0]) },
    // { match: /^https:\/\/fonts\.googleapis\.com\//, body: '', contentType: 'text/css' },
  ],
  ignoreBlocked: [/fonts\.(googleapis|gstatic)\.com/], // blocked but not worth listing in the report

  // Test users. Never real accounts, never real passwords for another service.
  users: {
    admin: { cookie: 'seeded-admin-session' },
    limited: { cookie: 'seeded-limited-session' },
  },
  defaultUser: 'admin',

  // Called for every new browser context: sign the user in.
  async setupContext(ctx, name, user) {
    // await ctx.addCookies([{ name: 'session', value: user.cookie, url: this.baseURL }])
  },

  // Whatever the cases need besides the page: a DB handle, an API helper, the stub's recorder. Passed to cases as `lib`.
  async lib() {
    // const { MongoClient } = require('mongodb')
    // const client = await MongoClient.connect('mongodb://127.0.0.1:27118/e2e')
    // return { db: client.db(), close: () => client.close() }
    return {}
  },

  async beforeAll(lib) { /* reset the database and seed it */ },
  async beforeCase(id, lib) {},
  async afterCase(id, result, lib) {},

  plan: 'cases.json',
}

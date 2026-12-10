#!/usr/bin/env bun
/**
 * One-time Shopee login.
 *
 * Opens a visible Chromium window bound to the persistent profile, lets you sign
 * in by hand (password, OTP, whatever Shopee asks), then saves the session so the
 * MCP server can reuse it. Run once; re-run only if the session expires.
 *
 *   bun run login   (source)   or   shopee-mcp login   (installed or compiled)
 */
import { getContext, isLoggedIn, closeContext, BASE_URL, PROFILE_DIR } from './browser/session.js';

async function main() {
  console.log('\n🛒 Shopee MCP — login\n');
  console.log(`Profile directory: ${PROFILE_DIR}`);
  console.log('Opening a Chromium window…\n');

  // Force a visible window regardless of SHOPEE_HEADLESS.
  const ctx = await getContext(false);
  const page = ctx.pages().find((p) => !p.isClosed()) ?? (await ctx.newPage());

  await page.goto(`${BASE_URL}/buyer/login`, { waitUntil: 'domcontentloaded', timeout: 60000 });

  if (await isLoggedIn()) {
    console.log('✅ This profile is already logged in. Nothing to do.\n');
    await closeContext();
    return;
  }

  console.log('👉 In the Chromium window: log into your Shopee account.');
  console.log('   Complete any OTP / captcha Shopee shows.');
  // Bun's built-in prompt() blocks until Enter is pressed on stdin.
  prompt('\nWhen you see your account is logged in, press Enter here to save…');

  const ok = await isLoggedIn();
  if (ok) {
    console.log('\n✅ Login detected and saved. You can close this and start the MCP server.\n');
  } else {
    console.log(
      '\n⚠️  Could not detect a logged-in session (no SPC_U/SPC_EC cookie).\n' +
        '   If you did log in, the session is still saved to the profile — try the server anyway.\n' +
        '   Otherwise run `shopee-mcp login` again.\n',
    );
  }

  await closeContext();
}

main().catch(async (err) => {
  // Print the message, not the error object: Bun prints an error object with a
  // frame of its source, which in a compiled binary is pages of minified code.
  console.error(`\n❌ Login failed: ${err instanceof Error ? err.message : String(err)}\n`);
  await closeContext().catch(() => {});
  process.exit(1);
});

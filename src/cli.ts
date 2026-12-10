#!/usr/bin/env bun
/**
 * Entry point of the compiled executable (see scripts/build.ts): one binary
 * that is both the MCP server and the one-time login.
 *
 *   shopee-mcp          start the MCP server over stdio
 *   shopee-mcp login    open the browser and log into Shopee once
 */
if (Bun.argv[2] === 'login') await import('./login.js');
else await import('./index.js');

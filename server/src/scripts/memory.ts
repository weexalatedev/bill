/**
 * Local API with the in-memory fallback store. Works with Clerk when configured,
 * or in dev-auth mode otherwise; authenticated users receive a demo workspace
 * automatically on first use.
 *
 *   cd server && npm run dev:memory
 *
 * Data lives only for the lifetime of the process.
 */
async function main(): Promise<void> {
  const { clerkEnabled, env } = await import('../env.js');
  const { default: app } = await import('../app.js');

  app.listen(env.port, () => {
    console.log(`EnerOS API (in-memory) on http://localhost:${env.port}`);
    console.log(`  auth mode: ${clerkEnabled ? 'Clerk' : 'dev (demo credentials)'}`);
    if (!clerkEnabled) {
      console.log(`  demo login: ${env.demo.email} / ${env.demo.password}`);
    }
  });
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});

export default function Home() {
  return (
    <main className="min-h-screen flex items-center justify-center p-8">
      <div className="max-w-md text-center space-y-4">
        <h1 className="text-2xl font-semibold">Social Agent</h1>
        <p className="text-sm text-neutral-600">
          AI-powered social media automation. Interact via the Telegram bot.
        </p>
        <a
          href="/admin"
          className="inline-block rounded bg-black text-white px-4 py-2 text-sm"
        >
          Admin dashboard
        </a>
      </div>
    </main>
  );
}

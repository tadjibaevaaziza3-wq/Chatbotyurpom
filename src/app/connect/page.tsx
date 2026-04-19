export default function ConnectLanding() {
  return (
    <main className="min-h-screen flex items-center justify-center p-8">
      <div className="max-w-md text-center space-y-3">
        <h1 className="text-xl font-semibold">Connect a social account</h1>
        <p className="text-sm text-neutral-600">
          This page is reached from your Telegram bot with a one-time token.
          Open the bot and tap the Connect link to continue.
        </p>
      </div>
    </main>
  );
}

import { signIn } from "@/lib/auth";

export default function SignIn() {
  return (
    <main className="min-h-screen flex items-center justify-center p-8">
      <div className="w-full max-w-sm space-y-4">
        <h1 className="text-xl font-semibold text-center">Admin sign in</h1>
        <form
          action={async (formData) => {
            "use server";
            await signIn("credentials", {
              email: formData.get("email"),
              password: formData.get("password"),
              redirectTo: "/admin",
            });
          }}
          className="space-y-3"
        >
          <input
            name="email"
            type="email"
            required
            placeholder="you@example.com"
            className="w-full border rounded px-3 py-2 text-sm"
          />
          <input
            name="password"
            type="password"
            placeholder="Password (optional in MVP)"
            className="w-full border rounded px-3 py-2 text-sm"
          />
          <button className="w-full rounded bg-black text-white py-2 text-sm">
            Sign in
          </button>
        </form>
      </div>
    </main>
  );
}

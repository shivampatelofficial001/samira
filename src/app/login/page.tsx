import { SmokeyBackground, LoginForm } from "@/components/ui/login-form";

export default function LoginPage() {
  return (
    <main className="relative min-h-dvh w-full overflow-hidden bg-[#0B1C30]">
      <SmokeyBackground color="#1E40AF" backdropBlurAmount="sm" />
      <div className="relative z-10 flex items-center justify-center min-h-dvh w-full p-4">
        <LoginForm />
      </div>
    </main>
  );
}

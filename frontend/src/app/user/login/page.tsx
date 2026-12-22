import { UserLoginForm } from "@/module/auth/component/UserLoginForm";
import { AFTER_LOGIN } from "@/constant/orderLink";

export default async function UserLoginPage({ searchParams }: PageProps<"/user/login">) {
  const { next } = await searchParams;
  return (
    <main className="flex min-h-screen items-center justify-center p-4">
      <UserLoginForm toOrder={next === AFTER_LOGIN.order} />
    </main>
  );
}

// A sign-out button for the shell: a form posting the signOut action, so a
// link prefetch can never sign a member out.
import { Button } from "@/components/ui/button";
import { signOut } from "./actions";

export function SignOutButton({
  className,
  variant = "ghost",
  children = "Sign out",
}: {
  className?: string;
  variant?: "default" | "ghost" | "outline" | "secondary" | "link";
  children?: React.ReactNode;
}) {
  return (
    <form action={signOut}>
      <Button type="submit" variant={variant} className={className}>
        {children}
      </Button>
    </form>
  );
}

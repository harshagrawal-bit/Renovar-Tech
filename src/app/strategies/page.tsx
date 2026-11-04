import type { Metadata } from "next";
import { MyStrategies } from "@/components/app/my-strategies";
import { RequireUser } from "@/components/app/require-user";

export const metadata: Metadata = { title: "My strategies" };

export default function Page() {
  return (
    <RequireUser>
      <MyStrategies />
    </RequireUser>
  );
}

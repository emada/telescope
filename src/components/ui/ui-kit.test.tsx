// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";

afterEach(cleanup);

describe("ui kit", () => {
  it("renders a button inside a card", () => {
    render(
      <Card>
        <CardTitle>Collection</CardTitle>
        <CardContent>
          <Button>Publish</Button>
        </CardContent>
      </Card>,
    );
    expect(screen.getByRole("button", { name: "Publish" })).toBeDefined();
    expect(screen.getByText("Collection")).toBeDefined();
  });

  it("merges conflicting Tailwind classes", () => {
    expect(cn("px-2", false && "hidden", "px-4")).toBe("px-4");
  });
});

// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import {
  FIXTURE_CONVERSATION_ID,
  FIXTURE_FILMS,
  FIXTURE_REQUEST,
  addToCollectionHref,
  discoverFixtureResponse,
  discoverHref,
  recommendHref,
} from "@/lib/contracts";
import { DiscoveryScreen } from "./discovery-screen";
import type { ThreadTurn } from "./thread-state";

vi.mock("next/navigation", () => ({ usePathname: () => window.location.pathname }));

afterEach(() => {
  cleanup();
  window.history.replaceState(null, "", "/");
});

const filmTitles = () =>
  screen.queryAllByRole("article").map((article) => within(article).getByRole("heading").textContent);

function ask(text: string) {
  fireEvent.change(screen.getByLabelText("Your request"), { target: { value: text } });
  fireEvent.click(screen.getByRole("button", { name: "Discover" }));
}

describe("DiscoveryScreen", () => {
  it("shows films one by one in arrival order, then the address of the saved discovery", async () => {
    window.history.replaceState(null, "", discoverHref());
    let release!: () => void;
    const gate = new Promise<void>((resolve) => (release = resolve));
    // The response starts only when the test releases it, so the loading state is visible first.
    const fetchImpl = vi.fn(async () => {
      await gate;
      return discoverFixtureResponse({ delayMs: 15 });
    });
    render(<DiscoveryScreen fetchImpl={fetchImpl} />);

    ask(FIXTURE_REQUEST);
    expect(screen.getByText("You asked")).toBeDefined();
    expect(screen.getByText(/Reading your request/)).toBeDefined();
    expect(screen.queryAllByRole("article")).toHaveLength(0);
    release();

    // The first film shows before the last one has arrived.
    await waitFor(() => expect(filmTitles()).toEqual(["Vagabond"]));
    expect(screen.getByText(/Finding more/)).toBeDefined();

    await waitFor(() => expect(screen.getByText("4 films from the catalogue")).toBeDefined());
    expect(filmTitles()).toEqual(FIXTURE_FILMS.map((f) => f.film.title));
    expect(screen.getByText(FIXTURE_FILMS[0].explanation)).toBeDefined();
    expect(window.location.pathname).toBe(discoverHref(FIXTURE_CONVERSATION_ID));
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });

  it("shows an error event with the films that arrived, and retries", async () => {
    const fetchImpl = vi
      .fn()
      .mockResolvedValueOnce(discoverFixtureResponse({ errorMessage: "Claude is busy right now.", failAfterFilms: 1 }))
      .mockResolvedValueOnce(discoverFixtureResponse());
    render(<DiscoveryScreen fetchImpl={fetchImpl} />);

    ask("Slow films about the sea");
    const alert = await screen.findByRole("alert");
    expect(alert.textContent).toContain("The discovery stopped.");
    expect(alert.textContent).toContain("Claude is busy right now.");
    expect(filmTitles()).toEqual(["Vagabond"]);

    fireEvent.click(within(alert).getByRole("button", { name: "Try again" }));
    await waitFor(() => expect(screen.getByText("4 films from the catalogue")).toBeDefined());
    expect(screen.queryByRole("alert")).toBeNull();
    // The retry continues the conversation the first attempt created.
    const body = JSON.parse(String(fetchImpl.mock.calls[1][1].body));
    expect(body).toEqual({ message: "Slow films about the sea", conversationId: FIXTURE_CONVERSATION_ID });
  });

  it("refuses an empty request without calling the server", () => {
    const fetchImpl = vi.fn();
    render(<DiscoveryScreen fetchImpl={fetchImpl} />);
    ask("   ");
    expect(screen.getByRole("alert").textContent).toBe("Describe what you would like to watch.");
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it("reopens a stored discovery, selects films for a collection, links Recommend, and continues", async () => {
    const turns: ThreadTurn[] = [
      {
        key: "m1",
        request: FIXTURE_REQUEST,
        status: "done",
        picks: FIXTURE_FILMS.slice(0, 3).map((f) => ({ film: f.film, explanation: f.explanation, position: f.position })),
      },
    ];
    const fetchImpl = vi.fn(async () => discoverFixtureResponse({ conversationId: FIXTURE_CONVERSATION_ID }));
    render(<DiscoveryScreen conversationId={FIXTURE_CONVERSATION_ID} initialTurns={turns} fetchImpl={fetchImpl} />);

    expect(filmTitles()).toEqual(["Vagabond", "The Woman in the Dunes", "Old Joy"]);
    expect(screen.getByRole("link", { name: "Recommend Old Joy" }).getAttribute("href")).toBe(
      recommendHref("film", FIXTURE_FILMS[2].film.id),
    );

    fireEvent.click(screen.getByRole("checkbox", { name: "Select Vagabond" }));
    fireEvent.click(screen.getByRole("checkbox", { name: "Select Old Joy" }));
    const bar = screen.getByRole("region", { name: "Selected films" });
    expect(bar.textContent).toContain("2 films selected");
    expect(within(bar).getByRole("link", { name: "Add to collection" }).getAttribute("href")).toBe(
      addToCollectionHref([FIXTURE_FILMS[0].film.id, FIXTURE_FILMS[2].film.id], FIXTURE_CONVERSATION_ID),
    );

    fireEvent.change(screen.getByLabelText("Refine or follow up"), {
      target: { value: "More introspective, preferably European" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Send" }));
    expect(screen.getByText("You refined")).toBeDefined();
    await waitFor(() => expect(screen.getAllByRole("status").at(-1)?.textContent).toContain("from the catalogue"));
    const [, init] = fetchImpl.mock.calls[0] as unknown as [string, RequestInit];
    expect(JSON.parse(String(init.body))).toEqual({
      message: "More introspective, preferably European",
      conversationId: FIXTURE_CONVERSATION_ID,
    });
  });
});

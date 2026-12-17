import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { PagedList } from "@/components/PagedList";
import { Paginator } from "@/components/Paginator";
import { ScrollPanel } from "@/components/ScrollPanel";
import { usePaged } from "@/components/usePaged";
import { apiError, fakeApi, page, renderWith } from "./helpers/services";

describe("Paginator", () => {
  it("is hidden for one page", () => {
    const { container } = render(<Paginator page={1} totalPages={1} onPage={vi.fn()} />);
    expect(container).toBeEmptyDOMElement();
  });

  it("disables previous on the first page and moves forward", () => {
    const onPage = vi.fn();
    render(<Paginator page={1} totalPages={3} onPage={onPage} />);
    expect(screen.getByRole("button", { name: "Previous" })).toBeDisabled();
    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    expect(onPage).toHaveBeenCalledWith(2);
    expect(screen.getByText("Page 1 of 3")).toBeInTheDocument();
  });

  it("disables next on the last page", () => {
    render(<Paginator page={3} totalPages={3} onPage={vi.fn()} />);
    expect(screen.getByRole("button", { name: "Next" })).toBeDisabled();
  });
});

describe("ScrollPanel", () => {
  it("has a fixed height and scrolls inside", () => {
    render(
      <ScrollPanel title="Things" footer={<span>foot</span>}>
        <p>row</p>
      </ScrollPanel>,
    );
    expect(screen.getByTestId("scroll-body")).toHaveClass("overflow-y-auto");
    expect(screen.getByText("Things").closest("section")).toHaveClass("h-96");
    expect(screen.getByText("foot")).toBeInTheDocument();
  });
});

function Items({ query = "" }: { query?: string }) {
  const paged = usePaged<{ id: number; name: string }>("/things", query);
  return <PagedList title="Things" paged={paged} empty="Nothing" render={(t) => t.name} />;
}

describe("usePaged with PagedList", () => {
  it("loads page 1, then page 2 on Next", async () => {
    const api = fakeApi((path) =>
      path.includes("page=2") ? { ...page([{ id: 2, name: "second" }], 2), page: 2 } : page([{ id: 1, name: "first" }], 2),
    );
    renderWith(<Items query="status=active" />, api);
    expect(await screen.findByText("first")).toBeInTheDocument();
    expect(api.get).toHaveBeenCalledWith("/things?page=1&page_size=10&status=active");
    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    expect(await screen.findByText("second")).toBeInTheDocument();
  });

  it("shows the empty message", async () => {
    renderWith(<Items />, fakeApi(() => page([])));
    expect(await screen.findByText("Nothing")).toBeInTheDocument();
  });

  it("shows the error message for a failed load", async () => {
    renderWith(<Items />, fakeApi(() => apiError("DATABASE_UNAVAILABLE", 503)));
    await waitFor(() => expect(screen.getByText(/having trouble/)).toBeInTheDocument());
  });
});

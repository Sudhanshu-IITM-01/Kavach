import type { ReactNode } from "react";

import { Paginator } from "@/components/Paginator";
import { ScrollPanel } from "@/components/ScrollPanel";
import type { Paged } from "@/components/usePaged";

/** A paginated list inside a ScrollPanel, with loading, empty and error states. */
export function PagedList<T extends { id: number }>({
  title,
  paged,
  empty,
  render,
}: {
  title: string;
  paged: Paged<T>;
  empty: string;
  render: (item: T) => ReactNode;
}) {
  const { data, page, setPage, loading, error } = paged;
  const footer = data && <Paginator page={page} totalPages={data.total_pages} onPage={setPage} />;
  return (
    <ScrollPanel title={title} footer={footer}>
      {error && <p className="p-4 text-sm text-danger-500">{error}</p>}
      {!error && !data && loading && <p className="p-4 text-sm text-text-500">Loading…</p>}
      {data && data.items.length === 0 && <p className="p-4 text-sm text-text-500">{empty}</p>}
      {data && data.items.length > 0 && (
        <ul className="divide-y divide-line-700">
          {data.items.map((item) => (
            <li key={item.id} className="px-4 py-3">
              {render(item)}
            </li>
          ))}
        </ul>
      )}
    </ScrollPanel>
  );
}

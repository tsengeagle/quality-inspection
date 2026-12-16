/** 清單固定的每頁筆數（D-183 第 6 點）：畫面不提供選擇，網址的 size 不採用。 */
export const LIST_PAGE_SIZE = 20;

/**
 * 網址的 page（從 0 起算）。不是 0 以上的整數（abc、-1、1.5、空的）一律當成第一頁（D-183 第 3 點，LISTPAGE-03）。
 */
export function parsePageParam(value: unknown): number {
  if (typeof value !== 'string' || !/^\d+$/.test(value)) {
    return 0;
  }
  const page = Number(value);
  return Number.isSafeInteger(page) ? page : 0;
}

/** 要寫回網址的 page：第一頁不帶這個參數（LISTPAGE-02）。 */
export function pageQueryParam(page: number): number | null {
  return page > 0 ? page : null;
}

/**
 * 後端回「總筆數大於 0、這一頁 0 筆」而且頁碼超過最後一頁時，回傳最後一頁的頁碼；其他情況回傳 null（LISTPAGE-04）。
 */
export function lastPageWhenBeyondEnd(page: number, result: { items: unknown[]; totalElements: number; totalPages: number }): number | null {
  if (result.items.length > 0 || result.totalElements <= 0 || result.totalPages <= 0) {
    return null;
  }
  const lastPage = result.totalPages - 1;
  return page > lastPage ? lastPage : null;
}

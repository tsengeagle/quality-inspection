import { ApiSuccess, HttpContract } from './http-contract.generated';

/**
 * 測試用的假回應要經過這裡（D-099 第 5 點）：型別由端點決定，
 * 多一個欄位、少一個必有的欄位、列舉以外的值，編譯就失敗。只給測試用，正式的程式不要引用。
 */
export type ContractRoute = keyof HttpContract;

type RouteWithVariants = { [R in ContractRoute]: HttpContract[R] extends { variants: unknown } ? R : never }[ContractRoute];
type VariantsOf<R extends RouteWithVariants> = HttpContract[R] extends { variants: infer V } ? V : never;

/** 成功回應的 data（端點只有一種形狀，或不在意是哪一種時）。 */
export function contractData<R extends ContractRoute>(_route: R, data: HttpContract[R]['data']): HttpContract[R]['data'] {
  return data;
}

/** 成功回應的 data，指定是哪一種形狀（有 variants 的端點）。 */
export function contractVariant<R extends RouteWithVariants, V extends keyof VariantsOf<R>>(_route: R, _variant: V, data: VariantsOf<R>[V]): VariantsOf<R>[V] {
  return data;
}

/** 整個成功回應（含外殼）。 */
export function contractResponse<R extends ContractRoute>(route: R, data: HttpContract[R]['data']): ApiSuccess<HttpContract[R]['data']> {
  return { success: true, data: contractData(route, data), meta: null, error: null };
}

/** 整個成功回應（含外殼），指定是哪一種形狀。 */
export function contractVariantResponse<R extends RouteWithVariants, V extends keyof VariantsOf<R>>(route: R, variant: V, data: VariantsOf<R>[V]): ApiSuccess<VariantsOf<R>[V]> {
  return { success: true, data: contractVariant(route, variant, data), meta: null, error: null };
}

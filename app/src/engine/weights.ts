/**
 * Dağılım ekranında seçilebilen ağırlıklar: yalnızca %5'in katları (%30, %45 gibi; %24 olmaz).
 * Dokunulmayan varlıkların ağırlığı fiyatla kayar (ör. %62,2); bunlar ilk dokunuşta en yakın
 * kata atlar.
 */
export const WEIGHT_STEP = 5;

const EPS = 1e-9;

/** Hedef ağırlığı %5'in katına yuvarlar; diğer varlıklara ayrılan paydan sonra kalan alanı aşmaz. */
export function snapWeight(value: number, others: number): number {
  const max = Math.max(0, Math.floor((100 - others + EPS) / WEIGHT_STEP) * WEIGHT_STEP);
  const snapped = Math.round(value / WEIGHT_STEP) * WEIGHT_STEP;
  return Math.max(0, Math.min(max, snapped));
}

/** +/− düğmesi: bir sonraki (dir = 1) veya bir önceki (dir = −1) %5 katı. 62,2 → 65 veya 60. */
export function stepWeight(current: number, dir: 1 | -1): number {
  const k = current / WEIGHT_STEP;
  return dir > 0 ? (Math.floor(k + EPS) + 1) * WEIGHT_STEP : (Math.ceil(k - EPS) - 1) * WEIGHT_STEP;
}

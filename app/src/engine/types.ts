export type AssetClass = "hisse" | "altin" | "tahvil" | "kripto" | "doviz" | "petrol" | "emtia";
export const ASSET_CLASSES: AssetClass[] = ["hisse", "altin", "tahvil", "kripto", "doviz", "petrol", "emtia"];

export interface ScenarioAsset {
  slot: string;
  /** Oyun sırasında görünür: varlık türü. Tam kimlik `reveal` içinde. */
  assetClass: AssetClass;
  label: string;
  hint: string;
  costProfile: string;
  currency: "TRY" | "USD";
  /** Yerel para biriminde, ilk karar gününde 100'e normalize kapanışlar. */
  close: number[];
  /** İleri doldurulmuş (tatil) gün indeksleri. */
  filled: number[];
}

export interface RevealAsset {
  slot: string;
  assetClass: AssetClass;
  name: string;
  symbol: string;
  source: string;
}

export interface Scenario {
  id: string;
  historyDays: number;
  rounds: number;
  roundDays: number;
  assets: ScenarioAsset[];
  fx: { USDTRY: number[] };
  /** Oyun günü k için (k-1 → k) nakit büyüme çarpanı; uzunluk = rounds × roundDays. */
  cashGrowth: number[];
  meta: {
    regime: "kriz" | "karisik" | "sakin";
    stress: number;
    easyToRecognize: boolean;
    famousPeriods: string[];
    flags: string[];
  };
  reveal: {
    startDate: string;
    playStartDate: string;
    endDate: string;
    assets: RevealAsset[];
    fxLevels: { start: number; end: number };
    cashRateAnnual: { start: number; end: number };
    note: string;
    noteReviewed: boolean;
  };
}

export interface ScenarioFile {
  schemaVersion: number;
  dataVersion: string;
  builtAt: string;
  order: string[];
  scenarios: Scenario[];
}

export interface CostProfile {
  commission: number;
  slippage: number;
}

export interface ScoreParams {
  sigmaMin: number;
  kappa: number;
  scale: number;
  base: number;
  min: number;
  max: number;
}

export interface GameConfig {
  initialCash: number;
  /** Portföy değerinin bu oranından küçük işlemler yapılmaz (toz işlemleri önler). */
  minTradeFraction: number;
  costs: Record<string, CostProfile>;
  score: ScoreParams;
  roundSquareThreshold: number;
}

export interface Portfolio {
  cash: number;
  units: number[];
}

export interface Trade {
  asset: number;
  side: "al" | "sat";
  units: number;
  /** İşlemin piyasa fiyatından tutarı (TL). */
  notional: number;
  /** Komisyon + slippage (TL). */
  cost: number;
}

/**
 * Hedef ağırlıklar, yüzde (0–100). `null` = bu varlığa dokunma.
 * Nakit = kalan.
 */
export type Targets = (number | null)[];

export interface RoundRecord {
  round: number;
  targets: Targets;
  trades: Trade[];
  cost: number;
  /** İşlem öncesi portföy değeri (tur başı). */
  valueStart: number;
  valueEnd: number;
  benchStart: number;
  benchEnd: number;
}

export interface GameState {
  scenarioId: string;
  /** Tamamlanan tur sayısı (0..rounds). */
  round: number;
  portfolio: Portfolio;
  /** Oyun günleri boyunca portföy değeri; values[0] = başlangıç nakdi. */
  values: number[];
  rounds: RoundRecord[];
  totalCost: number;
  finished: boolean;
}

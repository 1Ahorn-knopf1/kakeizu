export type Person = {
  id: string
  name: string
  /** 続柄（呼び方）。例：父、いとこ */
  rel: string
  /** 生まれ年。年齢だけで登録した場合は推定値。わからなければ空 */
  y?: number
  m?: number
  d?: number
  /** 年齢から推定した生まれ年（誕生日は不明） */
  approx?: boolean
  /** 性別（長男・長女などの表示に使う） */
  sex?: 'm' | 'f'
  /** きょうだいの中の順番（1=長、2=次、3=三…） */
  order?: number
  /** 世代。数字が小さいほど上の世代 */
  gen: number
  parents: string[]
  spouse: string | null
  memo?: string
  /** 命日（ご逝去の日）。わかる部分だけ */
  death?: { y?: number; m?: number; d?: number }
}

export type House = {
  id: string
  /** 例：山田家 */
  name: string
  members: string[]
}

export type FamilyEvent = {
  id: string
  title: string
  /** YYYY-MM-DD */
  date: string
  kind: 'person' | 'family'
  /** person のときは人の id、family のときは家族グループの id */
  target: string
  yearly: boolean
}

export type FamilyData = {
  version: 1
  updatedAt: string
  people: Person[]
  houses: House[]
  events: FamilyEvent[]
}

export type YMD = { y: number; m: number; d: number }

export type Unit = 'g' | 'ml' | 'cup' | 'tbsp' | 'tsp' | 'piece' | 'bunch' | 'pinch'
export type MealType = 'breakfast' | 'lunch' | 'light' | 'dessert'
export type Difficulty = 1 | 2 | 3

export type RecipeIngredient = {
  id: string
  qty: number
  unit: Unit
  /** how it goes in: chopped, boiled... */
  prep?: string
  /** nice to have; never counted as missing */
  optional?: boolean
  /** substitutes that make no sense in this dish */
  noSub?: true
}

export type Recipe = {
  id: string
  name: string
  blurb: string
  prep: number
  cook: number
  /** minutes of soaking or resting, on top of the two above */
  rest?: { min: number; what: string }
  serves: number
  difficulty: Difficulty
  meal: MealType[]
  ingredients: RecipeIngredient[]
  steps: string[]
  tip?: string
}

export const MEALS: Record<MealType, string> = { breakfast: 'فطار وعشا', lunch: 'غدا', light: 'مقبلات وسلطات', dessert: 'حلو ومشروبات' }
export const DIFFICULTY: Record<Difficulty, string> = { 1: 'سهلة', 2: 'متوسطة', 3: 'محتاجة صبر' }
